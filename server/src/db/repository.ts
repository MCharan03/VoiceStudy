import { randomUUID } from 'node:crypto';
import { getDb } from './index.js';
import { nextMastery, type MasteryState } from '../services/mastery.js';
import type { Engine, Evaluation, LearningReport, Question } from '../types.js';
import { MAX_MATERIAL_CHARS } from '../config.js';

const now = (): string => new Date().toISOString();

type Row = Record<string, unknown>;

const all = <T>(sql: string, ...params: unknown[]): T[] =>
  getDb()
    .prepare(sql)
    .all(...(params as never[])) as unknown as T[];

const one = <T>(sql: string, ...params: unknown[]): T | null =>
  (getDb()
    .prepare(sql)
    .get(...(params as never[])) as unknown as T | undefined) ?? null;

const run = (sql: string, ...params: unknown[]): void => {
  getDb()
    .prepare(sql)
    .run(...(params as never[]));
};

export interface StudentRow {
  id: string;
  name: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionRow {
  id: string;
  student_id: string;
  topic_id: number;
  subject_id: number;
  subject: string;
  topic: string;
  material_id: string | null;
  material_content: string | null;
  level: string;
  language: string;
  status: string;
  started_at: string;
  ended_at: string | null;
}

export interface MasteryRow {
  concept_id: number;
  name: string;
  score: number;
  level: string;
  attempts: number;
  correct_count: number;
  partial_count: number;
  incorrect_count: number;
  misconceptions: number;
  confidence: number;
  last_score: number | null;
  updated_at: string | null;
}

export interface SessionSummaryRow {
  id: string;
  topic_id: number;
  subject: string;
  topic: string;
  level: string;
  language: string;
  status: string;
  started_at: string;
  ended_at: string | null;
  overall_score: number | null;
  questions_answered: number;
}

export function ensureStudent(id: string, name?: string): StudentRow {
  const existing = one<StudentRow>('SELECT * FROM students WHERE id = ?', id);
  if (existing) {
    if (name && name.trim() && name.trim() !== existing.name) {
      run('UPDATE students SET name = ?, updated_at = ? WHERE id = ?', name.trim(), now(), id);
      return { ...existing, name: name.trim() };
    }
    return existing;
  }
  const timestamp = now();
  run(
    'INSERT INTO students (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)',
    id,
    name?.trim() || null,
    timestamp,
    timestamp,
  );
  return { id, name: name?.trim() || null, created_at: timestamp, updated_at: timestamp };
}

export function getStudent(id: string): StudentRow | null {
  return one<StudentRow>('SELECT * FROM students WHERE id = ?', id);
}

export function ensureTopic(subjectName: string, topicName: string): {
  subjectId: number;
  topicId: number;
} {
  const cleanSubject = subjectName.trim().replace(/\s+/g, ' ');
  const cleanTopic = topicName.trim().replace(/\s+/g, ' ');

  let subject = one<{ id: number }>('SELECT id FROM subjects WHERE name = ? COLLATE NOCASE', cleanSubject);
  if (!subject) {
    run('INSERT INTO subjects (name) VALUES (?)', cleanSubject);
    subject = one<{ id: number }>('SELECT id FROM subjects WHERE name = ? COLLATE NOCASE', cleanSubject);
  }
  if (!subject) throw new Error('Could not create the subject.');

  let topic = one<{ id: number }>(
    'SELECT id FROM topics WHERE subject_id = ? AND name = ? COLLATE NOCASE',
    subject.id,
    cleanTopic,
  );
  if (!topic) {
    run('INSERT INTO topics (subject_id, name, created_at) VALUES (?, ?, ?)', subject.id, cleanTopic, now());
    topic = one<{ id: number }>(
      'SELECT id FROM topics WHERE subject_id = ? AND name = ? COLLATE NOCASE',
      subject.id,
      cleanTopic,
    );
  }
  if (!topic) throw new Error('Could not create the topic.');

  return { subjectId: subject.id, topicId: topic.id };
}

export function createMaterial(input: {
  studentId: string;
  topicId: number;
  title?: string;
  content: string;
  sourceType?: string;
}): string {
  const id = randomUUID();
  const content = input.content.slice(0, MAX_MATERIAL_CHARS);
  run(
    'INSERT INTO materials (id, student_id, topic_id, title, content, source_type, char_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    input.studentId,
    input.topicId,
    input.title?.trim() || 'Pasted study notes',
    content,
    input.sourceType ?? 'text',
    content.length,
    now(),
  );
  return id;
}

export function createSession(input: {
  id: string;
  studentId: string;
  topicId: number;
  materialId?: string | null;
  level: string;
  language: string;
}): void {
  run(
    'INSERT INTO sessions (id, student_id, topic_id, material_id, level, language, status, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    input.id,
    input.studentId,
    input.topicId,
    input.materialId ?? null,
    input.level,
    input.language,
    'active',
    now(),
  );
}

export function getSession(id: string): SessionRow | null {
  return one<SessionRow>(
    `SELECT s.id, s.student_id, s.topic_id, t.subject_id, sub.name AS subject, t.name AS topic,
            s.material_id, m.content AS material_content, s.level, s.language, s.status,
            s.started_at, s.ended_at
       FROM sessions s
       JOIN topics t ON t.id = s.topic_id
       JOIN subjects sub ON sub.id = t.subject_id
       LEFT JOIN materials m ON m.id = s.material_id
      WHERE s.id = ?`,
    id,
  );
}

export function addQuestion(sessionId: string, question: Question, engine: Engine, ordinal: number): void {
  run(
    `INSERT INTO questions (id, session_id, text, difficulty, concept_tags, hint, engine, ordinal, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(session_id, id) DO UPDATE SET
       text = excluded.text, difficulty = excluded.difficulty,
       concept_tags = excluded.concept_tags, hint = excluded.hint`,
    question.id,
    sessionId,
    question.text,
    question.difficulty,
    JSON.stringify(question.conceptTags),
    question.hint ?? null,
    engine,
    ordinal,
    now(),
  );
}

export function getQuestionRow(
  sessionId: string,
  questionId: string,
): { text: string; difficulty: string; concept_tags: string } | null {
  return one(
    'SELECT text, difficulty, concept_tags FROM questions WHERE session_id = ? AND id = ?',
    sessionId,
    questionId,
  );
}

export function ensureConcepts(topicId: number, names: string[]): void {
  const timestamp = now();
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    run(
      'INSERT OR IGNORE INTO concepts (topic_id, name, created_at) VALUES (?, ?, ?)',
      topicId,
      name,
      timestamp,
    );
  }
}

export function recordAnswerAndEvaluation(input: {
  sessionId: string;
  question: Question;
  transcript: string;
  evaluation: Evaluation;
  engine: Engine;
}): { answerId: string; evaluationId: string } {
  const answerId = randomUUID();
  const evaluationId = randomUUID();
  const timestamp = now();

  run(
    `INSERT INTO answers (id, session_id, question_id, transcript, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(session_id, question_id) DO UPDATE SET transcript = excluded.transcript`,
    answerId,
    input.sessionId,
    input.question.id,
    input.transcript,
    timestamp,
  );

  const answer =
    one<{ id: string }>(
      'SELECT id FROM answers WHERE session_id = ? AND question_id = ?',
      input.sessionId,
      input.question.id,
    ) ?? { id: answerId };

  run(
    `INSERT INTO evaluations
       (id, answer_id, score, correctness, understanding_level, reasoning_quality,
        concepts_understood, concepts_missing, misconceptions, feedback, explanation,
        followup, confidence, engine, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(answer_id) DO UPDATE SET
       score = excluded.score, correctness = excluded.correctness,
       understanding_level = excluded.understanding_level,
       reasoning_quality = excluded.reasoning_quality,
       concepts_understood = excluded.concepts_understood,
       concepts_missing = excluded.concepts_missing,
       misconceptions = excluded.misconceptions,
       feedback = excluded.feedback, explanation = excluded.explanation,
       followup = excluded.followup, confidence = excluded.confidence`,
    evaluationId,
    answer.id,
    input.evaluation.score,
    input.evaluation.correctness,
    input.evaluation.understandingLevel ?? input.evaluation.correctness,
    input.evaluation.reasoningQuality ?? 'developing',
    JSON.stringify(input.evaluation.conceptsUnderstood),
    JSON.stringify(input.evaluation.conceptsMissing),
    JSON.stringify(input.evaluation.misconception ? [input.evaluation.misconception] : []),
    input.evaluation.feedback,
    input.evaluation.explanation,
    input.evaluation.nextQuestion,
    input.evaluation.confidence ?? 0.5,
    input.engine,
    timestamp,
  );

  const storedEvaluation = one<{ id: string }>(
    'SELECT id FROM evaluations WHERE answer_id = ?',
    answer.id,
  );

  return { answerId: answer.id, evaluationId: storedEvaluation?.id ?? evaluationId };
}

export function updateMasteryForQuestion(input: {
  studentId: string;
  topicId: number;
  conceptNames: string[];
  evaluation: Evaluation;
}): MasteryRow[] {
  ensureConcepts(input.topicId, input.conceptNames);
  const updated: MasteryRow[] = [];

  for (const rawName of input.conceptNames) {
    const name = rawName.trim();
    if (!name) continue;
    const concept = one<{ id: number }>(
      'SELECT id FROM concepts WHERE topic_id = ? AND name = ?',
      input.topicId,
      name,
    );
    if (!concept) continue;

    const existing = one<{
      score: number;
      level: string;
      attempts: number;
      correct_count: number;
      partial_count: number;
      incorrect_count: number;
      misconceptions: number;
      confidence: number;
    }>('SELECT * FROM concept_mastery WHERE student_id = ? AND concept_id = ?', input.studentId, concept.id);

    const previous: MasteryState | null = existing
      ? {
          score: existing.score,
          level: existing.level as MasteryState['level'],
          attempts: existing.attempts,
          correct: existing.correct_count,
          partial: existing.partial_count,
          incorrect: existing.incorrect_count,
          misconceptions: existing.misconceptions,
          confidence: existing.confidence,
        }
      : null;

    const next = nextMastery(previous, {
      score: input.evaluation.score,
      correctness: input.evaluation.correctness,
      hasMisconception: Boolean(input.evaluation.misconception),
    });

    run(
      `INSERT INTO concept_mastery
         (student_id, concept_id, score, level, attempts, correct_count, partial_count,
          incorrect_count, misconceptions, confidence, last_score, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(student_id, concept_id) DO UPDATE SET
         score = excluded.score, level = excluded.level, attempts = excluded.attempts,
         correct_count = excluded.correct_count, partial_count = excluded.partial_count,
         incorrect_count = excluded.incorrect_count, misconceptions = excluded.misconceptions,
         confidence = excluded.confidence, last_score = excluded.last_score,
         updated_at = excluded.updated_at`,
      input.studentId,
      concept.id,
      next.score,
      next.level,
      next.attempts,
      next.correct,
      next.partial,
      next.incorrect,
      next.misconceptions,
      next.confidence,
      input.evaluation.score,
      now(),
    );

    if (next.misconceptions > (previous?.misconceptions ?? 0)) {
      logAgentEvent('profile-agent', 'misconception_recorded', { concept: name }, null);
    }

    updated.push({
      concept_id: concept.id,
      name,
      score: next.score,
      level: next.level,
      attempts: next.attempts,
      correct_count: next.correct,
      partial_count: next.partial,
      incorrect_count: next.incorrect,
      misconceptions: next.misconceptions,
      confidence: next.confidence,
      last_score: input.evaluation.score,
      updated_at: now(),
    });
  }

  return updated;
}

export function getTopicMastery(studentId: string, topicId: number): MasteryRow[] {
  return all<MasteryRow>(
    `SELECT c.id AS concept_id, c.name,
            COALESCE(m.score, 0) AS score, COALESCE(m.level, 'not_started') AS level,
            COALESCE(m.attempts, 0) AS attempts, COALESCE(m.correct_count, 0) AS correct_count,
            COALESCE(m.partial_count, 0) AS partial_count,
            COALESCE(m.incorrect_count, 0) AS incorrect_count,
            COALESCE(m.misconceptions, 0) AS misconceptions,
            COALESCE(m.confidence, 0) AS confidence, m.last_score, m.updated_at
       FROM concepts c
       LEFT JOIN concept_mastery m ON m.concept_id = c.id AND m.student_id = ?
      WHERE c.topic_id = ?
      ORDER BY c.name COLLATE NOCASE`,
    studentId,
    topicId,
  );
}

export function saveAssessment(input: {
  id: string;
  sessionId: string;
  overallScore: number;
  accuracy: number;
  report: LearningReport;
}): void {
  run(
    `INSERT INTO assessments (id, session_id, overall_score, accuracy, report_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(session_id) DO UPDATE SET
       overall_score = excluded.overall_score, accuracy = excluded.accuracy,
       report_json = excluded.report_json, created_at = excluded.created_at`,
    input.id,
    input.sessionId,
    input.overallScore,
    input.accuracy,
    JSON.stringify(input.report),
    now(),
  );
  run("UPDATE sessions SET status = 'completed', ended_at = ? WHERE id = ?", now(), input.sessionId);
}

export function getAssessmentBySession(sessionId: string): { id: string; report_json: string } | null {
  return one('SELECT id, report_json FROM assessments WHERE session_id = ?', sessionId);
}

export function createRevisionSession(input: {
  studentId: string;
  topicId: number;
  assessmentId: string | null;
  concepts: string[];
}): string {
  const id = randomUUID();
  run(
    `INSERT INTO revision_sessions (id, student_id, topic_id, source_assessment_id, concepts_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?)`,
    id,
    input.studentId,
    input.topicId,
    input.assessmentId,
    JSON.stringify(input.concepts),
    now(),
  );
  return id;
}

export function listSessions(studentId: string, limit = 20): SessionSummaryRow[] {
  return all<SessionSummaryRow>(
    `SELECT s.id, s.topic_id, sub.name AS subject, t.name AS topic, s.level, s.language, s.status,
            s.started_at, s.ended_at, a.overall_score,
            (SELECT COUNT(*) FROM answers an WHERE an.session_id = s.id) AS questions_answered
       FROM sessions s
       JOIN topics t ON t.id = s.topic_id
       JOIN subjects sub ON sub.id = t.subject_id
       LEFT JOIN assessments a ON a.session_id = s.id
      WHERE s.student_id = ?
      ORDER BY s.started_at DESC
      LIMIT ?`,
    studentId,
    limit,
  );
}

export function getSessionDetail(
  studentId: string,
  sessionId: string,
): {
  session: SessionRow;
  report: LearningReport | null;
  attempts: unknown[];
} | null {
  const session = getSession(sessionId);
  if (!session || session.student_id !== studentId) return null;

  const assessment = getAssessmentBySession(sessionId);
  const attempts = all<Row>(
    `SELECT q.id AS question_id, q.text AS question_text, q.difficulty, q.concept_tags,
            an.transcript, e.score, e.correctness, e.understanding_level, e.reasoning_quality,
            e.concepts_understood, e.concepts_missing, e.misconceptions, e.feedback,
            e.explanation, e.followup, e.confidence
       FROM questions q
       LEFT JOIN answers an ON an.session_id = q.session_id AND an.question_id = q.id
       LEFT JOIN evaluations e ON e.answer_id = an.id
      WHERE q.session_id = ?
      ORDER BY q.ordinal ASC, q.created_at ASC`,
    sessionId,
  ).map((row) => ({
    question: {
      id: String(row.question_id),
      text: String(row.question_text),
      difficulty: row.difficulty,
      conceptTags: JSON.parse(String(row.concept_tags ?? '[]')) as string[],
    },
    transcript: row.transcript ? String(row.transcript) : '',
    evaluation: row.score === null
      ? null
      : {
          score: Number(row.score),
          correctness: row.correctness,
          understandingLevel: row.understanding_level,
          reasoningQuality: row.reasoning_quality,
          conceptsUnderstood: JSON.parse(String(row.concepts_understood ?? '[]')),
          conceptsMissing: JSON.parse(String(row.concepts_missing ?? '[]')),
          misconceptions: JSON.parse(String(row.misconceptions ?? '[]')),
          feedback: row.feedback,
          explanation: row.explanation,
          confidence: row.confidence,
        },
  }));

  return {
    session,
    report: assessment ? (JSON.parse(assessment.report_json) as LearningReport) : null,
    attempts,
  };
}

export function logAgentEvent(
  agent: string,
  event: string,
  detail: unknown,
  sessionId: string | null,
): void {
  try {
    run(
      'INSERT INTO agent_events (session_id, agent, event, detail, created_at) VALUES (?, ?, ?, ?, ?)',
      sessionId,
      agent,
      event,
      detail === null || detail === undefined ? null : JSON.stringify(detail).slice(0, 2000),
      now(),
    );
  } catch (error) {
    // Observability must never break a learning request.
    console.warn('[voicestudy] could not record agent event:', error);
  }
}

export interface DashboardData {
  student: { id: string; name: string | null };
  stats: {
    sessions: number;
    topicsStudied: number;
    assessments: number;
    averageUnderstanding: number;
    streakDays: number;
  };
  recentSessions: SessionSummaryRow[];
  strongConcepts: (MasteryRow & { topic_id: number; topic: string; subject: string })[];
  weakConcepts: (MasteryRow & { topic_id: number; topic: string; subject: string })[];
  revisions: {
    id: string;
    topic_id: number;
    subject: string;
    topic: string;
    concepts: string[];
    created_at: string;
    status: string;
  }[];
}

export function getDashboardData(studentId: string): DashboardData {
  const student = getStudent(studentId);
  if (!student) throw new Error('Student not found.');

  const sessions = listSessions(studentId, 50);
  const assessmentRows = all<{ overall_score: number; created_at: string }>(
    `SELECT a.overall_score, a.created_at
       FROM assessments a JOIN sessions s ON s.id = a.session_id
      WHERE s.student_id = ? ORDER BY a.created_at DESC`,
    studentId,
  );
  const sessionDays = [...new Set(sessions.map((session) => session.started_at.slice(0, 10)))];

  let streakDays = 0;
  if (sessionDays.length > 0) {
    const today = new Date();
    const todayKey = today.toISOString().slice(0, 10);
    const yesterday = new Date(today);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayKey = yesterday.toISOString().slice(0, 10);
    if (sessionDays[0] === todayKey || sessionDays[0] === yesterdayKey) {
      let cursor = sessionDays[0];
      for (const candidate of sessionDays) {
        if (candidate === cursor) {
          streakDays += 1;
          const next = new Date(`${cursor}T00:00:00.000Z`);
          next.setUTCDate(next.getUTCDate() - 1);
          cursor = next.toISOString().slice(0, 10);
        }
      }
    }
  }

  const mastery = all<MasteryRow & { topic_id: number; topic: string; subject: string }>(
    `SELECT c.id AS concept_id, c.name, c.topic_id, t.name AS topic, sub.name AS subject,
            m.score, m.level, m.attempts, m.correct_count,
            m.partial_count, m.incorrect_count, m.misconceptions, m.confidence,
            m.last_score, m.updated_at
       FROM concept_mastery m
       JOIN concepts c ON c.id = m.concept_id
       JOIN topics t ON t.id = c.topic_id
       JOIN subjects sub ON sub.id = t.subject_id
      WHERE m.student_id = ? AND m.attempts > 0
      ORDER BY m.score ASC`,
    studentId,
  );

  const revisions = all<{
    id: string;
    topic_id: number;
    subject: string;
    topic: string;
    concepts_json: string;
    created_at: string;
    status: string;
  }>(
    `SELECT r.id, r.topic_id, sub.name AS subject, t.name AS topic, r.concepts_json, r.created_at, r.status
       FROM revision_sessions r
       JOIN topics t ON t.id = r.topic_id
       JOIN subjects sub ON sub.id = t.subject_id
      WHERE r.student_id = ? ORDER BY r.created_at DESC LIMIT 5`,
    studentId,
  ).map((row) => ({
    id: row.id,
    topic_id: row.topic_id,
    subject: row.subject,
    topic: row.topic,
    concepts: JSON.parse(row.concepts_json) as string[],
    created_at: row.created_at,
    status: row.status,
  }));

  const averageUnderstanding =
    assessmentRows.length === 0
      ? 0
      : Math.round(
          assessmentRows.reduce((sum, row) => sum + Number(row.overall_score), 0) / assessmentRows.length,
        );

  return {
    student: { id: student.id, name: student.name },
    stats: {
      sessions: sessions.length,
      topicsStudied: new Set(sessions.map((session) => session.topic_id)).size,
      assessments: assessmentRows.length,
      averageUnderstanding,
      streakDays,
    },
    recentSessions: sessions.slice(0, 8),
    strongConcepts: mastery.filter((row) => row.score >= 75).slice(-4).reverse(),
    weakConcepts: mastery
      .filter((row) => row.score < 70)
      .sort((a, b) => a.score - b.score)
      .slice(0, 5),
    revisions,
  };
}

export function getTopicDetail(studentId: string, topicId: number): {
  topic: { id: number; subject: string; topic: string };
  mastery: MasteryRow[];
  sessions: SessionSummaryRow[];
} | null {
  const topic = one<{ id: number; subject: string; topic: string }>(
    `SELECT t.id, sub.name AS subject, t.name AS topic
       FROM topics t JOIN subjects sub ON sub.id = t.subject_id WHERE t.id = ?`,
    topicId,
  );
  if (!topic) return null;

  const sessions = listSessions(studentId, 50).filter((session) => session.topic_id === topicId);
  if (sessions.length === 0) return null;

  return { topic, mastery: getTopicMastery(studentId, topicId), sessions };
}
