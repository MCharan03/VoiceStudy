import { randomUUID } from 'node:crypto';
import { aiEnabled } from '../config.js';
import {
  geminiQuestionResponseSchema,
  geminiQuestionSchema,
  type HintInput,
  type NextQuestionInput,
  type StartSessionInput,
} from '../schemas.js';
import { demoFirstQuestion, demoHint, demoQuestion } from '../services/demoEngine.js';
import { demoNotice } from '../services/demoBank.js';
import { geminiJson } from '../services/gemini.js';
import {
  BASE_SYSTEM,
  firstQuestionPrompt,
  hintPrompt,
  nextQuestionPrompt,
} from '../services/prompts.js';
import type { Difficulty, HistoryItem, Question } from '../types.js';
import { GeminiError } from '../utils/errors.js';
import { materialBlock, type AgentOutcome, type MaterialContext } from './contracts.js';

type SessionContext = Pick<StartSessionInput, 'subject' | 'topic' | 'level' | 'language'> & {
  focusConcepts?: string[];
  material?: MaterialContext | null;
};

const fallbackNotice = (error: unknown, task: string): string => {
  const reason =
    error instanceof GeminiError ? error.message : error instanceof Error ? error.message : 'Unknown error';
  return `Gemini could not be used for ${task} (${reason.slice(
    0,
    150,
  )}). This question comes from DEMO MODE: deterministic sample content, not an AI-generated question.`;
};

const questionId = (ordinal: number): string => `ai-q${ordinal}-${randomUUID().slice(0, 8)}`;

const fromGemini = (
  raw: unknown,
  ordinal: number,
  fallbackTags: string[],
): Question => {
  const parsed = geminiQuestionResponseSchema.parse(raw);
  return {
    id: questionId(ordinal),
    text: parsed.question.trim(),
    difficulty: parsed.difficulty,
    conceptTags: parsed.concept_tags.length ? parsed.concept_tags.slice(0, 6) : fallbackTags,
    hint: parsed.hint?.trim() || undefined,
  };
};

export async function firstQuestion(
  context: SessionContext,
  askedQuestionIds: string[],
): Promise<AgentOutcome<Question>> {
  if (!aiEnabled()) {
    return {
      output: demoFirstQuestion(context, askedQuestionIds),
      engine: 'demo',
      demoMode: true,
      notice: demoNotice(context.language),
    };
  }

  try {
    const raw = await geminiJson<unknown>({
      system: BASE_SYSTEM,
      prompt: `${firstQuestionPrompt(context, askedQuestionIds)}${materialBlock(context.material)}`,
      schema: geminiQuestionSchema,
      temperature: 0.5,
    });
    return {
      output: fromGemini(raw, 1, [context.topic]),
      engine: 'gemini',
      demoMode: false,
    };
  } catch (error) {
    console.error('[voicestudy] assessment agent first-question fallback:', error);
    return {
      output: demoFirstQuestion(context, askedQuestionIds),
      engine: 'demo',
      demoMode: true,
      notice: fallbackNotice(error, 'the first question'),
    };
  }
}

export interface NextQuestionAgentInput extends Omit<NextQuestionInput, 'history'> {
  history: HistoryItem[];
  material?: MaterialContext | null;
  targetConcept?: string;
}

export async function nextQuestion(
  context: NextQuestionAgentInput,
  ordinal: number,
): Promise<AgentOutcome<Question>> {
  if (!aiEnabled()) {
    const focus = context.targetConcept
      ? [context.targetConcept]
      : context.focusConcepts;
    return {
      output: demoQuestion(
        { ...context, focusConcepts: focus },
        context.mode,
        context.currentDifficulty,
        context.history,
        context.askedQuestionIds ?? [],
      ),
      engine: 'demo',
      demoMode: true,
      notice: demoNotice(context.language),
    };
  }

  const targetLine = context.targetConcept
    ? `\nThe learning profile says this concept is weakest: ${context.targetConcept}. Target it directly.`
    : '';

  try {
    const raw = await geminiJson<unknown>({
      system: BASE_SYSTEM,
      prompt: `${nextQuestionPrompt(
        context,
        context.mode,
        context.currentDifficulty,
        context.history,
        context.askedQuestionIds ?? [],
      )}${targetLine}${materialBlock(context.material)}`,
      schema: geminiQuestionSchema,
      temperature: 0.55,
    });
    return {
      output: fromGemini(raw, ordinal, [context.topic]),
      engine: 'gemini',
      demoMode: false,
    };
  } catch (error) {
    console.error('[voicestudy] assessment agent next-question fallback:', error);
    return {
      output: demoQuestion(
        { ...context, focusConcepts: context.targetConcept ? [context.targetConcept] : context.focusConcepts },
        context.mode,
        context.currentDifficulty as Difficulty,
        context.history,
        context.askedQuestionIds ?? [],
      ),
      engine: 'demo',
      demoMode: true,
      notice: fallbackNotice(error, 'the next question'),
    };
  }
}

export async function generateHint(input: HintInput): Promise<AgentOutcome<string>> {
  if (!aiEnabled()) {
    return {
      output: demoHint(input.subject, input.topic, input.question),
      engine: 'demo',
      demoMode: true,
      notice: demoNotice(input.language),
    };
  }

  try {
    const raw = await geminiJson<unknown>({
      system: BASE_SYSTEM,
      prompt: hintPrompt(input, input.question),
      schema: {
        type: 'OBJECT',
        properties: { hint: { type: 'STRING' } },
        required: ['hint'],
      },
      temperature: 0.6,
      maxOutputTokens: 512,
    });
    const hint =
      typeof (raw as { hint?: unknown }).hint === 'string'
        ? String((raw as { hint: string }).hint).trim().slice(0, 800)
        : '';
    if (!hint) throw new GeminiError('Gemini returned an empty hint.');
    return { output: hint, engine: 'gemini', demoMode: false };
  } catch (error) {
    console.error('[voicestudy] hint agent fallback:', error);
    return {
      output: demoHint(input.subject, input.topic, input.question),
      engine: 'demo',
      demoMode: true,
      notice: fallbackNotice(error, 'this hint'),
    };
  }
}
