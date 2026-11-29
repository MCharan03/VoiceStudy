import { randomUUID } from 'node:crypto';
import { aiEnabled } from '../config.js';
import {
  geminiEvaluationResponseSchema,
  geminiEvaluationSchema,
  type EvaluateInput,
} from '../schemas.js';
import { demoEvaluate } from '../services/demoEngine.js';
import { demoNotice } from '../services/demoBank.js';
import { geminiJson } from '../services/gemini.js';
import { BASE_SYSTEM, evaluatePrompt } from '../services/prompts.js';
import type { Evaluation, Question } from '../types.js';
import { GeminiError } from '../utils/errors.js';
import {
  evaluationAgentOutputSchema,
  materialBlock,
  type AgentOutcome,
  type MaterialContext,
} from './contracts.js';

export interface EvaluationAgentInput extends EvaluateInput {
  material?: MaterialContext | null;
}

export interface EvaluationAgentResult extends AgentOutcome<Evaluation> {
  suggestedNextQuestion: Question;
}

const fallbackNotice = (error: unknown): string => {
  const reason =
    error instanceof GeminiError ? error.message : error instanceof Error ? error.message : 'Unknown error';
  return `Gemini could not be used for this evaluation (${reason.slice(
    0,
    150,
  )}). This feedback comes from DEMO MODE: deterministic rule-based content, not an AI assessment.`;
};

const wordCount = (value: string): number => value.trim().split(/\s+/).filter(Boolean).length;

const reasoningFor = (score: number, transcript: string, conceptsMissing: number): Evaluation['reasoningQuality'] => {
  const words = wordCount(transcript);
  if (words < 5) return 'unclear';
  if (score >= 80 && conceptsMissing <= 1 && words >= 12) return 'strong';
  if (score >= 50) return 'developing';
  return 'weak';
};

const confidenceFor = (score: number, transcript: string, clarification: boolean): number => {
  if (clarification) return 0.15;
  const words = Math.min(1, wordCount(transcript) / 35);
  return Math.round(Math.min(0.95, 0.25 + words * 0.4 + (score / 100) * 0.35) * 100) / 100;
};

const enrich = (
  evaluation: Evaluation,
  transcript: string,
): Evaluation => {
  const understandingLevel = evaluation.clarificationNeeded
    ? 'insufficient_information'
    : evaluation.misconception
      ? 'misconception'
      : evaluation.correctness;

  return {
    ...evaluation,
    understandingLevel,
    reasoningQuality: reasoningFor(evaluation.score, transcript, evaluation.conceptsMissing.length),
    confidence: evaluation.confidence ?? confidenceFor(evaluation.score, transcript, evaluation.clarificationNeeded),
  };
};

/**
 * Evaluates a spoken answer semantically. With Gemini this is a model judgement
 * over the transcript; without a key it uses the deterministic demo engine,
 * whose output is validated by the same contract and clearly labelled.
 */
export async function evaluateAnswer(input: EvaluationAgentInput): Promise<EvaluationAgentResult> {
  if (!aiEnabled()) {
    const { evaluation, nextQuestion } = demoEvaluate({ ...input, askedQuestionIds: input.askedQuestionIds ?? [] });
    const validated = evaluationAgentOutputSchema.parse(enrich(evaluation, input.transcript));
    return {
      output: validated,
      suggestedNextQuestion: nextQuestion,
      engine: 'demo',
      demoMode: true,
      notice: demoNotice(input.language),
    };
  }

  try {
    const raw = await geminiJson<unknown>({
      system: BASE_SYSTEM,
      prompt: `${evaluatePrompt(
        input,
        input.question,
        input.transcript,
        input.history,
        input.questionNumber,
        input.askedQuestionIds ?? [],
      )}${materialBlock(input.material)}`,
      schema: geminiEvaluationSchema,
      temperature: 0.3,
      maxOutputTokens: 2600,
    });

    const parsed = geminiEvaluationResponseSchema.parse(raw);
    const score = Math.round(Math.min(100, Math.max(0, parsed.score)));
    const correctness: Evaluation['correctness'] =
      score >= 75 ? 'correct' : score >= 45 ? 'partially_correct' : 'incorrect';

    const evaluation = enrich(
      {
        score,
        correctness,
        conceptsUnderstood: parsed.concepts_understood.map((item) => item.trim()).filter(Boolean).slice(0, 5),
        conceptsMissing: parsed.concepts_missing.map((item) => item.trim()).filter(Boolean).slice(0, 5),
        misconception: parsed.misconception?.trim() || null,
        explanation: parsed.explanation.trim(),
        nextQuestion: parsed.next_question.trim(),
        feedback: parsed.short_encouraging_feedback.trim(),
        clarificationNeeded: Boolean(parsed.clarification_needed),
        clarifyQuestion: parsed.clarify_question?.trim() || null,
        difficulty: parsed.difficulty,
        conceptTags: parsed.concept_tags.length ? parsed.concept_tags.slice(0, 6) : input.question.conceptTags,
      },
      input.transcript,
    );

    const suggestedNextQuestion: Question = {
      id: `ai-q${input.questionNumber + 1}-${randomUUID().slice(0, 8)}`,
      text:
        evaluation.nextQuestion ||
        `Can you explain another part of ${input.topic} that connects to this answer?`,
      difficulty: evaluation.difficulty,
      conceptTags: evaluation.conceptTags,
    };

    const validated = evaluationAgentOutputSchema.parse(evaluation);

    return {
      output: validated,
      suggestedNextQuestion,
      engine: 'gemini',
      demoMode: false,
    };
  } catch (error) {
    console.error('[voicestudy] evaluation agent fallback:', error);
    const { evaluation, nextQuestion } = demoEvaluate({ ...input, askedQuestionIds: input.askedQuestionIds ?? [] });
    return {
      output: evaluationAgentOutputSchema.parse(enrich(evaluation, input.transcript)),
      suggestedNextQuestion: nextQuestion,
      engine: 'demo',
      demoMode: true,
      notice: fallbackNotice(error),
    };
  }
}
