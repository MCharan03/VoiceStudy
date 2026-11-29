import { z } from 'zod';

export const languageSchema = z.enum(['en-IN', 'hi-IN', 'kn-IN']);
export const levelSchema = z.enum(['school', 'undergraduate', 'postgraduate', 'competitive']);
export const difficultySchema = z.enum(['easy', 'medium', 'hard']);
export const correctnessSchema = z.enum(['correct', 'partially_correct', 'incorrect']);

const shortString = z.string().trim().min(1).max(300);

/** Anonymous device profile id. Not authentication — it only scopes local history. */
export const studentIdSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{8,64}$/, 'Invalid student id.');

export const sessionIdSchema = z.string().trim().min(8).max(80);

export const materialTextSchema = z.string().trim().max(20_000);

export const historyItemSchema = z.object({
  questionText: z.string().trim().min(1).max(2000),
  transcript: z.string().trim().min(1).max(4000),
  score: z.number().min(0).max(100),
  correctness: correctnessSchema,
  conceptsUnderstood: z.array(shortString).max(12).default([]),
  conceptsMissing: z.array(shortString).max(12).default([]),
  misconception: z.string().trim().max(500).nullable().default(null),
  conceptTags: z.array(shortString).max(10).default([]),
  difficulty: difficultySchema.default('medium'),
});

export const questionSchema = z.object({
  id: z.string().trim().min(1).max(120),
  text: z.string().trim().min(1).max(2000),
  difficulty: difficultySchema.default('medium'),
  conceptTags: z.array(shortString).max(10).default([]),
});

export const startSessionSchema = z.object({
  name: z.string().trim().max(80).optional(),
  subject: z.string().trim().min(2).max(80),
  topic: z.string().trim().min(2).max(120),
  level: levelSchema,
  language: languageSchema,
  focusConcepts: z.array(shortString).max(8).optional(),
  askedQuestionIds: z.array(z.string().trim().max(120)).max(40).optional(),
  studentId: studentIdSchema.optional(),
  sessionId: sessionIdSchema.optional(),
  materialText: materialTextSchema.optional(),
  materialTitle: z.string().trim().max(120).optional(),
});

export const evaluateSchema = z.object({
  studentId: studentIdSchema.optional(),
  sessionId: sessionIdSchema.optional(),
  subject: z.string().trim().min(2).max(80),
  topic: z.string().trim().min(2).max(120),
  level: levelSchema,
  language: languageSchema,
  question: questionSchema,
  transcript: z.string().trim().min(1, 'An answer is required.').max(6000),
  questionNumber: z.number().int().min(1).max(50),
  focusConcepts: z.array(shortString).max(8).optional(),
  askedQuestionIds: z.array(z.string().trim().max(120)).max(40).optional(),
  history: z.array(historyItemSchema).max(30).default([]),
});

export const nextQuestionSchema = z.object({
  studentId: studentIdSchema.optional(),
  sessionId: sessionIdSchema.optional(),
  subject: z.string().trim().min(2).max(80),
  topic: z.string().trim().min(2).max(120),
  level: levelSchema,
  language: languageSchema,
  mode: z.enum(['next', 'skip', 'easier']).default('next'),
  currentDifficulty: difficultySchema.default('medium'),
  focusConcepts: z.array(shortString).max(8).optional(),
  askedQuestionIds: z.array(z.string().trim().max(120)).max(40).optional(),
  history: z.array(historyItemSchema).max(30).default([]),
});

export const hintSchema = z.object({
  studentId: studentIdSchema.optional(),
  sessionId: sessionIdSchema.optional(),
  subject: z.string().trim().min(2).max(80),
  topic: z.string().trim().min(2).max(120),
  level: levelSchema,
  language: languageSchema,
  question: z.string().trim().min(1).max(2000),
});

export const reportSchema = z.object({
  studentId: studentIdSchema.optional(),
  sessionId: sessionIdSchema.optional(),
  name: z.string().trim().max(80).optional(),
  subject: z.string().trim().min(2).max(80),
  topic: z.string().trim().min(2).max(120),
  level: levelSchema,
  language: languageSchema,
  history: z.array(historyItemSchema).min(1, 'A report needs at least one evaluated answer.').max(30),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
});

export const tutorSchema = z.object({
  studentId: studentIdSchema.optional(),
  subject: z.string().trim().min(2).max(80),
  topic: z.string().trim().min(2).max(120),
  level: levelSchema,
  language: languageSchema,
  question: z.string().trim().min(3, 'Ask a question first.').max(1000),
  materialText: materialTextSchema.optional(),
});

export type TutorInputBody = z.infer<typeof tutorSchema>;
export type StartSessionInput = z.infer<typeof startSessionSchema>;
export type EvaluateInput = z.infer<typeof evaluateSchema>;
export type NextQuestionInput = z.infer<typeof nextQuestionSchema>;
export type HintInput = z.infer<typeof hintSchema>;
export type ReportInput = z.infer<typeof reportSchema>;

/* --------------------------------------------------------------------------
 * Gemini structured-output schemas (uppercase types are required by the API)
 * -------------------------------------------------------------------------- */

const stringArray = {
  type: 'ARRAY',
  items: { type: 'STRING' },
} as const;

export const geminiQuestionSchema = {
  type: 'OBJECT',
  properties: {
    question: { type: 'STRING' },
    difficulty: { type: 'STRING', enum: ['easy', 'medium', 'hard'] },
    concept_tags: stringArray,
    hint: { type: 'STRING' },
  },
  required: ['question', 'difficulty', 'concept_tags', 'hint'],
} as const;

export const geminiEvaluationSchema = {
  type: 'OBJECT',
  properties: {
    score: { type: 'NUMBER' },
    correctness: { type: 'STRING', enum: ['correct', 'partially_correct', 'incorrect'] },
    concepts_understood: stringArray,
    concepts_missing: stringArray,
    misconception: { type: 'STRING' },
    explanation: { type: 'STRING' },
    next_question: { type: 'STRING' },
    short_encouraging_feedback: { type: 'STRING' },
    clarification_needed: { type: 'BOOLEAN' },
    clarify_question: { type: 'STRING' },
    difficulty: { type: 'STRING', enum: ['easy', 'medium', 'hard'] },
    concept_tags: stringArray,
  },
  required: [
    'score',
    'correctness',
    'concepts_understood',
    'concepts_missing',
    'misconception',
    'explanation',
    'next_question',
    'short_encouraging_feedback',
    'clarification_needed',
    'clarify_question',
    'difficulty',
    'concept_tags',
  ],
} as const;

export const geminiHintSchema = {
  type: 'OBJECT',
  properties: {
    hint: { type: 'STRING' },
  },
  required: ['hint'],
} as const;

export const geminiReportSchema = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    strong_concepts: { type: 'ARRAY', items: { type: 'STRING' } },
    weak_concepts: { type: 'ARRAY', items: { type: 'STRING' } },
    common_mistakes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          concept: { type: 'STRING' },
          mistake: { type: 'STRING' },
          frequency: { type: 'NUMBER' },
        },
        required: ['concept', 'mistake', 'frequency'],
      },
    },
    recommendations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          detail: { type: 'STRING' },
          focus_concept: { type: 'STRING' },
        },
        required: ['title', 'detail', 'focus_concept'],
      },
    },
    encouragement: { type: 'STRING' },
  },
  required: [
    'summary',
    'strong_concepts',
    'weak_concepts',
    'common_mistakes',
    'recommendations',
    'encouragement',
  ],
} as const;

/* --------------------------- Gemini response guards --------------------------- */

export const geminiEvaluationResponseSchema = z.object({
  score: z.number().min(0).max(100),
  correctness: correctnessSchema,
  concepts_understood: z.array(z.string().max(200)).max(12),
  concepts_missing: z.array(z.string().max(200)).max(12),
  misconception: z.string().max(600).nullable().optional(),
  explanation: z.string().max(2000),
  next_question: z.string().max(2000),
  short_encouraging_feedback: z.string().max(600),
  clarification_needed: z.boolean().optional(),
  clarify_question: z.string().max(600).nullable().optional(),
  difficulty: difficultySchema,
  concept_tags: z.array(z.string().max(120)).max(10),
});

export const geminiQuestionResponseSchema = z.object({
  question: z.string().min(3).max(2000),
  difficulty: difficultySchema,
  concept_tags: z.array(z.string().max(120)).max(10),
  hint: z.string().max(600).optional().default(''),
});

export const geminiHintResponseSchema = z.object({
  hint: z.string().min(1).max(800),
});

export const geminiReportResponseSchema = z.object({
  summary: z.string().min(1).max(2000),
  strong_concepts: z.array(z.string().max(160)).max(10),
  weak_concepts: z.array(z.string().max(160)).max(10),
  common_mistakes: z
    .array(
      z.object({
        concept: z.string().max(160),
        mistake: z.string().max(600),
        frequency: z.number().min(0).max(30),
      }),
    )
    .max(10),
  recommendations: z
    .array(
      z.object({
        title: z.string().max(160),
        detail: z.string().max(800),
        focus_concept: z.string().max(160).optional().default(''),
      }),
    )
    .max(8),
  encouragement: z.string().max(600),
});
