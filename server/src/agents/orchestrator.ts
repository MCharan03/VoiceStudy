import { randomUUID } from 'node:crypto';
import { MAX_QUESTIONS } from '../config.js';
import {
  addQuestion,
  createMaterial,
  createSession,
  ensureConcepts,
  ensureStudent,
  ensureTopic,
  getSession,
  getTopicMastery,
  logAgentEvent,
  recordAnswerAndEvaluation,
  saveAssessment,
  getAssessmentBySession,
  type MasteryRow,
  type SessionRow,
} from '../db/repository.js';
import type { EvaluateInput, NextQuestionInput, StartSessionInput } from '../schemas.js';
import type { Evaluation, HistoryItem, LearningReport, Question } from '../types.js';
import { AppError } from '../utils/errors.js';
import { selectNextQuestion } from './adaptiveAgent.js';
import { firstQuestion, generateHint, nextQuestion } from './assessmentAgent.js';
import type { AgentOutcome, MaterialContext } from './contracts.js';
import { evaluateAnswer } from './evaluationAgent.js';
import { applyEvaluationToProfile } from './profileAgent.js';
import { persistRevision } from './revisionAgent.js';
import { explain, type TutorInput } from './tutorAgent.js';

export interface StartSessionResult {
  studentId: string;
  sessionId: string;
  materialId: string | null;
  question: Question;
  engine: 'gemini' | 'demo';
  demoMode: boolean;
  notice?: string;
  maxQuestions: number;
}

const materialFor = (session: SessionRow | null): MaterialContext | null =>
  session?.material_content ? { content: session.material_content } : null;

const ownership = (session: SessionRow, studentId?: string): void => {
  if (studentId && session.student_id !== studentId) {
    throw new AppError('This study session belongs to a different student profile.', 403, 'FORBIDDEN');
  }
};

export function beginSession(input: StartSessionInput): Promise<StartSessionResult> {
  return startSession(input);
}

async function startSession(input: StartSessionInput): Promise<StartSessionResult> {
  const existing = input.sessionId ? getSession(input.sessionId) : null;
  // A client-generated session id that is not stored yet simply starts a new session.
  if (existing) ownership(existing, input.studentId);

  const studentId =
    existing?.student_id ?? input.studentId ?? `anon-${randomUUID().replace(/-/g, '').slice(0, 24)}`;
  ensureStudent(studentId, input.name);
  const { topicId } = ensureTopic(input.subject, input.topic);

  const sessionId = existing?.id ?? input.sessionId ?? randomUUID();
  let materialId = existing?.material_id ?? null;

  if (!existing && input.materialText?.trim()) {
    materialId = createMaterial({
      studentId,
      topicId,
      title: input.materialTitle,
      content: input.materialText,
      sourceType: 'text',
    });
  }

  if (!existing) {
    createSession({
      id: sessionId,
      studentId,
      topicId,
      materialId,
      level: input.level,
      language: input.language,
    });
  }

  const session = getSession(sessionId);
  if (!session) throw new AppError('Could not create the study session.', 500, 'SESSION_CREATE_FAILED');

  ensureConcepts(topicId, [...(input.focusConcepts ?? []), input.topic]);
  const material = materialFor(session);

  const outcome = await firstQuestion(
    { ...input, focusConcepts: input.focusConcepts, material },
    input.askedQuestionIds ?? [],
  );

  addQuestion(sessionId, outcome.output, outcome.engine, 1);
  ensureConcepts(topicId, outcome.output.conceptTags);

  logAgentEvent(
    'orchestrator',
    'session_started',
    {
      sessionId,
      topicId,
      engine: outcome.engine,
      questionId: outcome.output.id,
      hasMaterial: Boolean(material),
      focusConcepts: input.focusConcepts ?? [],
    },
    sessionId,
  );
  logAgentEvent('assessment-agent', 'question_selected', { questionId: outcome.output.id }, sessionId);

  return {
    studentId,
    sessionId,
    materialId,
    question: outcome.output,
    engine: outcome.engine,
    demoMode: outcome.demoMode,
    notice: outcome.notice,
    maxQuestions: MAX_QUESTIONS,
  };
}

export interface EvaluateSessionResult {
  evaluation: Evaluation;
  nextQuestion: Question;
  engine: 'gemini' | 'demo';
  demoMode: boolean;
  notice?: string;
  mastery?: Pick<MasteryRow, 'name' | 'score' | 'level' | 'attempts'>[];
}

const asHistoryItem = (question: Question, transcript: string, evaluation: Evaluation): HistoryItem => ({
  questionText: question.text,
  transcript,
  score: evaluation.score,
  correctness: evaluation.correctness,
  conceptsUnderstood: evaluation.conceptsUnderstood,
  conceptsMissing: evaluation.conceptsMissing,
  misconception: evaluation.misconception,
  conceptTags: evaluation.conceptTags.length ? evaluation.conceptTags : question.conceptTags,
  difficulty: question.difficulty,
});

export async function submitAnswer(input: EvaluateInput): Promise<EvaluateSessionResult> {
  const session = input.sessionId ? getSession(input.sessionId) : null;
  if (input.sessionId && !session) {
    throw new AppError('That study session no longer exists. Start a new one.', 404, 'SESSION_NOT_FOUND');
  }
  if (session) ownership(session, input.studentId);

  const material = materialFor(session);
  const outcome = await evaluateAnswer({ ...input, material });
  const evaluation = outcome.output;

  if (!session) {
    return {
      evaluation,
      nextQuestion: outcome.suggestedNextQuestion,
      engine: outcome.engine,
      demoMode: outcome.demoMode,
      notice: outcome.notice,
    };
  }

  addQuestion(session.id, input.question, outcome.engine, input.questionNumber);
  recordAnswerAndEvaluation({
    sessionId: session.id,
    question: input.question,
    transcript: input.transcript,
    evaluation,
    engine: outcome.engine,
  });

  if (evaluation.clarificationNeeded) {
    logAgentEvent('orchestrator', 'answer_needs_clarification', { questionId: input.question.id }, session.id);
    return {
      evaluation,
      nextQuestion: input.question,
      engine: outcome.engine,
      demoMode: outcome.demoMode,
      notice: outcome.notice,
    };
  }

  const profile = applyEvaluationToProfile({
    studentId: session.student_id,
    topicId: session.topic_id,
    sessionId: session.id,
    question: input.question,
    evaluation,
  });

  const historyWithCurrent = [...input.history, asHistoryItem(input.question, input.transcript, evaluation)];
  const mastery =
    profile.mastery.length > 0 ? profile.mastery : getTopicMastery(session.student_id, session.topic_id);

  const adaptive = await selectNextQuestion({
    subject: input.subject,
    topic: input.topic,
    level: input.level,
    language: input.language,
    material,
    currentQuestion: input.question,
    evaluation,
    questionNumber: input.questionNumber,
    askedQuestionIds: input.askedQuestionIds ?? [input.question.id],
    history: historyWithCurrent,
    mastery,
    suggestedNextQuestion: outcome.suggestedNextQuestion,
  });

  addQuestion(session.id, adaptive.output, adaptive.engine, input.questionNumber + 1);
  ensureConcepts(session.topic_id, adaptive.output.conceptTags);

  logAgentEvent(
    'adaptive-agent',
    'next_question_selected',
    {
      questionId: adaptive.output.id,
      difficulty: adaptive.output.difficulty,
      targetConcepts: profile.targetConcepts,
      engine: adaptive.engine,
    },
    session.id,
  );

  return {
    evaluation,
    nextQuestion: adaptive.output,
    engine: adaptive.engine,
    demoMode: adaptive.demoMode,
    notice: adaptive.notice,
    mastery: profile.mastery.map((row) => ({
      name: row.name,
      score: row.score,
      level: row.level,
      attempts: row.attempts,
    })),
  };
}

export interface QuestionRouteResult extends AgentOutcome<Question> {
  question: Question;
}

export async function requestNextQuestion(input: NextQuestionInput): Promise<QuestionRouteResult> {
  const session = input.sessionId ? getSession(input.sessionId) : null;
  if (input.sessionId && !session) {
    throw new AppError('That study session no longer exists. Start a new one.', 404, 'SESSION_NOT_FOUND');
  }
  if (session) ownership(session, input.studentId);

  const mastery = session ? getTopicMastery(session.student_id, session.topic_id) : [];
  const target = [...mastery]
    .filter((row) => row.attempts > 0 && row.level !== 'strong')
    .sort((a, b) => a.score - b.score)[0]?.name;

  const outcome = await nextQuestion(
    {
      ...input,
      focusConcepts: input.focusConcepts,
      targetConcept: input.mode === 'skip' ? undefined : target,
      material: materialFor(session),
    },
    input.history.length + 1,
  );

  if (session) {
    addQuestion(session.id, outcome.output, outcome.engine, input.history.length + 1);
    ensureConcepts(session.topic_id, outcome.output.conceptTags);
    logAgentEvent('assessment-agent', 'manual_question_selected', { mode: input.mode }, session.id);
  }

  return { ...outcome, question: outcome.output };
}

export async function requestHint(input: Parameters<typeof generateHint>[0]): Promise<AgentOutcome<string>> {
  if (input.sessionId) {
    const session = getSession(input.sessionId);
    if (!session) throw new AppError('That study session no longer exists.', 404, 'SESSION_NOT_FOUND');
    ownership(session, input.studentId);
  }
  return generateHint(input);
}

export async function finalizeReport(input: {
  studentId?: string;
  sessionId?: string;
  subject: string;
  topic: string;
  report: LearningReport;
}): Promise<LearningReport> {
  const report = input.report;
  if (!input.sessionId) return report;

  const session = getSession(input.sessionId);
  if (!session) throw new AppError('That study session no longer exists.', 404, 'SESSION_NOT_FOUND');
  ownership(session, input.studentId);

  const masteryRows = getTopicMastery(session.student_id, session.topic_id);
  const evidenced = masteryRows.filter((row) => row.attempts > 0);

  report.conceptMastery = masteryRows.map((row) => ({
    concept: row.name,
    score: row.score,
    level: row.level as NonNullable<LearningReport['conceptMastery']>[number]['level'],
    attempts: row.attempts,
    confidence: row.confidence,
  }));

  const dbWeak = evidenced
    .filter((row) => row.score < 70)
    .sort((a, b) => a.score - b.score)
    .map((row) => row.name);
  const dbStrong = evidenced
    .filter((row) => row.score >= 75)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.name);

  report.weakConcepts = [...new Set([...report.weakConcepts, ...dbWeak])].slice(0, 5);
  report.strongConcepts = [...new Set([...report.strongConcepts, ...dbStrong])].slice(0, 5);

  const existing = getAssessmentBySession(session.id);
  const assessmentId = existing?.id ?? randomUUID();
  report.assessmentId = assessmentId;

  saveAssessment({
    id: assessmentId,
    sessionId: session.id,
    overallScore: report.overallScore,
    accuracy: Math.round((report.breakdown.correct / Math.max(1, report.questionsAnswered)) * 100),
    report,
  });

  const revision = persistRevision({
    studentId: session.student_id,
    topicId: session.topic_id,
    assessmentId,
    report,
  });
  report.revisionId = revision.revisionId;

  // Persist the enriched report (mastery levels + revision id) as the final copy.
  saveAssessment({
    id: assessmentId,
    sessionId: session.id,
    overallScore: report.overallScore,
    accuracy: Math.round((report.breakdown.correct / Math.max(1, report.questionsAnswered)) * 100),
    report,
  });

  logAgentEvent(
    'revision-agent',
    'revision_plan_created',
    { revisionId: revision.revisionId, concepts: revision.plan.concepts },
    session.id,
  );
  logAgentEvent('orchestrator', 'assessment_completed', { assessmentId }, session.id);

  return report;
}

export async function askTutor(input: TutorInput): Promise<AgentOutcome<Awaited<ReturnType<typeof explain>>['output']>> {
  const outcome = await explain(input);
  logAgentEvent(
    'tutor-agent',
    'explanation_generated',
    { topic: input.topic, engine: outcome.engine, usedMaterial: outcome.output.usedMaterial },
    null,
  );
  return outcome;
}
