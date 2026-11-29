import { z } from 'zod';

/**
 * Typed contracts between the orchestrator and the specialised agents.
 * Every agent output is validated before it can update the learning profile.
 */

export const understandingLevelSchema = z.enum([
  'correct',
  'partially_correct',
  'incorrect',
  'misconception',
  'insufficient_information',
]);

export const reasoningQualitySchema = z.enum(['strong', 'developing', 'weak', 'unclear']);

export const evaluationAgentOutputSchema = z.object({
  score: z.number().min(0).max(100),
  correctness: z.enum(['correct', 'partially_correct', 'incorrect']),
  understandingLevel: understandingLevelSchema,
  reasoningQuality: reasoningQualitySchema,
  confidence: z.number().min(0).max(1),
  conceptsUnderstood: z.array(z.string().max(300)).max(12),
  conceptsMissing: z.array(z.string().max(300)).max(12),
  misconception: z.string().max(600).nullable(),
  explanation: z.string().min(1).max(2000),
  feedback: z.string().min(1).max(600),
  clarificationNeeded: z.boolean(),
  clarifyQuestion: z.string().max(600).nullable(),
  nextQuestion: z.string().max(2000),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  conceptTags: z.array(z.string().max(120)).max(10),
});

export const tutorAgentOutputSchema = z.object({
  answer: z.string().min(1).max(4000),
  usedMaterial: z.boolean(),
  sourceExcerpt: z.string().max(600).nullable(),
});

export const revisionPlanSchema = z.object({
  concepts: z.array(z.string().max(160)).max(5),
  steps: z
    .array(
      z.object({
        kind: z.enum(['explain', 'example', 'question']),
        title: z.string().max(160),
        detail: z.string().max(800),
        concept: z.string().max(160),
      }),
    )
    .max(12),
  estimatedMinutes: z.number().int().min(3).max(60),
});

export type EvaluationAgentOutput = z.infer<typeof evaluationAgentOutputSchema>;
export type TutorAgentOutput = z.infer<typeof tutorAgentOutputSchema>;
export type RevisionPlan = z.infer<typeof revisionPlanSchema>;

export interface AgentOutcome<T> {
  output: T;
  engine: 'gemini' | 'demo';
  demoMode: boolean;
  notice?: string;
}

export interface MaterialContext {
  title?: string;
  content: string;
}

export const materialBlock = (material?: MaterialContext | null): string => {
  if (!material?.content.trim()) return '';
  return `\n\nSTUDY MATERIAL PROVIDED BY THE STUDENT (prefer this source; do not contradict it or invent facts beyond it):\n"""${material.content.slice(0, 6000)}"""`;
};
