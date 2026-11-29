import { describe, expect, it } from 'vitest';
import type { MasteryRow } from '../db/repository.js';
import type { Evaluation, Question } from '../types.js';
import { selectNextQuestion } from './adaptiveAgent.js';
import { evaluateAnswer } from './evaluationAgent.js';

const base = {
  subject: 'Database Management Systems',
  topic: 'Normalization',
  level: 'undergraduate' as const,
  language: 'en-IN' as const,
  questionNumber: 1,
  focusConcepts: [],
  askedQuestionIds: [],
  history: [],
};

const marksQuestion: Question = {
  id: 'dbms-norm-3',
  text: 'A marks table has columns (StudentID, CourseID, StudentName, Marks), with the key (StudentID, CourseID). Which normal form does it violate, and why?',
  difficulty: 'medium',
  conceptTags: ['Partial dependency', '2NF'],
};

const fdQuestion: Question = {
  id: 'dbms-norm-2',
  text: 'What is a functional dependency? Explain it with a small example.',
  difficulty: 'easy',
  conceptTags: ['Functional dependency', 'Keys'],
};

describe('evaluation agent (demo provider)', () => {
  it('classifies a correct answer as correct, not by keyword alone', async () => {
    const result = await evaluateAnswer({
      ...base,
      question: marksQuestion,
      transcript:
        'It violates 2NF because StudentName depends only on StudentID, which is part of the key. That is a partial dependency. Split it into a student table and a marks table.',
    });

    expect(result.output.correctness).toBe('correct');
    expect(result.output.understandingLevel).toBe('correct');
    expect(result.output.score).toBeGreaterThanOrEqual(75);
    expect(result.output.conceptsMissing).not.toContain('2NF / partial dependency');
    expect(result.output.reasoningQuality).toBe('strong');
  });

  it('classifies an incomplete explanation as partially correct', async () => {
    const result = await evaluateAnswer({
      ...base,
      question: fdQuestion,
      transcript:
        'A functional dependency means that if I know one attribute, another is fixed. For example, StudentID determines StudentName.',
    });

    expect(result.output.correctness).toBe('partially_correct');
    expect(result.output.conceptsMissing.length).toBeGreaterThan(0);
    expect(result.output.score).toBeGreaterThanOrEqual(45);
    expect(result.output.score).toBeLessThan(75);
  });

  it('detects a specific misconception and lowers the score', async () => {
    const result = await evaluateAnswer({
      ...base,
      question: marksQuestion,
      transcript: 'This table is already in 2NF because the key is composite.',
    });

    expect(result.output.understandingLevel).toBe('misconception');
    expect(result.output.misconception).toContain('partial dependency');
    expect(result.output.score).toBeLessThan(45);
  });

  it('classifies an irrelevant answer as incorrect', async () => {
    const result = await evaluateAnswer({
      ...base,
      question: marksQuestion,
      transcript: 'The weather is pleasant today in Chennai.',
    });

    expect(result.output.correctness).toBe('incorrect');
    expect(result.output.understandingLevel).toBe('incorrect');
    expect(result.output.score).toBeLessThan(45);
  });

  it('asks for clarification instead of punishing an empty-of-content answer', async () => {
    const result = await evaluateAnswer({ ...base, question: marksQuestion, transcript: 'yes' });

    expect(result.output.clarificationNeeded).toBe(true);
    expect(result.output.understandingLevel).toBe('insufficient_information');
    expect(result.output.clarifyQuestion).toBeTruthy();
  });

  it('validates every demo evaluation against the agent contract', async () => {
    const result = await evaluateAnswer({ ...base, question: marksQuestion, transcript: 'no idea' });
    expect(result.engine).toBe('demo');
    expect(result.demoMode).toBe(true);
    expect(result.notice).toContain('DEMO MODE');
    expect(result.output.confidence).toBeGreaterThanOrEqual(0);
    expect(result.output.confidence).toBeLessThanOrEqual(1);
  });
});

const masteryRow = (
  name: string,
  score: number,
  level: MasteryRow['level'],
  attempts = 3,
): MasteryRow => ({
  concept_id: Math.round(score) + attempts,
  name,
  score,
  level,
  attempts,
  correct_count: 1,
  partial_count: 1,
  incorrect_count: 1,
  misconceptions: 0,
  confidence: 0.6,
  last_score: score,
  updated_at: new Date().toISOString(),
});

const weakEvaluation: Evaluation = {
  score: 40,
  correctness: 'incorrect',
  understandingLevel: 'incorrect',
  conceptsUnderstood: [],
  conceptsMissing: ['2NF / partial dependency'],
  misconception: null,
  explanation: 'Partial dependency needs the whole key.',
  nextQuestion: '',
  feedback: 'Let us target partial dependency.',
  clarificationNeeded: false,
  clarifyQuestion: null,
  difficulty: 'easy',
  conceptTags: ['Partial dependency'],
};

describe('adaptive agent', () => {
  it('targets the concept the student just missed', async () => {
    const outcome = await selectNextQuestion({
      subject: 'Database Management Systems',
      topic: 'Normalization',
      level: 'undergraduate',
      language: 'en-IN',
      currentQuestion: { ...marksQuestion, id: 'dbms-norm-1', text: 'What is normalization?', difficulty: 'easy' },
      evaluation: weakEvaluation,
      questionNumber: 2,
      askedQuestionIds: ['dbms-norm-1'],
      history: [],
      mastery: [
        masteryRow('Partial dependency', 30, 'weak'),
        masteryRow('2NF', 78, 'proficient'),
      ],
    });

    expect(outcome.output.id).toBe('dbms-norm-3');
    expect(outcome.output.conceptTags.join(' ').toLowerCase()).toContain('partial');
  });

  it('raises difficulty after consistently strong evidence', async () => {
    const outcome = await selectNextQuestion({
      subject: 'Physics',
      topic: 'Projectile motion',
      level: 'undergraduate',
      language: 'en-IN',
      currentQuestion: {
        id: 'universal-3-projectile-motion',
        text: 'Walk me through how Projectile motion works, step by step.',
        difficulty: 'medium',
        conceptTags: ['Process', 'Reasoning'],
      },
      evaluation: {
        ...weakEvaluation,
        score: 95,
        correctness: 'correct',
        understandingLevel: 'correct',
        conceptsMissing: [],
        difficulty: 'hard',
      },
      questionNumber: 3,
      askedQuestionIds: ['universal-1-projectile-motion', 'universal-3-projectile-motion'],
      history: [],
      mastery: [masteryRow('Reasoning', 92, 'strong', 5)],
    });

    expect(outcome.output.difficulty).toBe('hard');
  });

  it('does not repeat an already-asked question', async () => {
    const outcome = await selectNextQuestion({
      subject: 'Physics',
      topic: 'Projectile motion',
      level: 'school',
      language: 'en-IN',
      currentQuestion: {
        id: 'universal-1-projectile-motion',
        text: 'Definition question',
        difficulty: 'easy',
        conceptTags: ['Definition'],
      },
      evaluation: { ...weakEvaluation, score: 30 },
      questionNumber: 1,
      askedQuestionIds: ['universal-1-projectile-motion'],
      history: [],
      mastery: [],
    });

    expect(outcome.output.id).not.toBe('universal-1-projectile-motion');
  });
});
