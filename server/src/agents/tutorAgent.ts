import { aiEnabled } from '../config.js';
import { demoBankFor } from '../services/demoBank.js';
import { geminiJson } from '../services/gemini.js';
import { BASE_SYSTEM, levelName } from '../services/prompts.js';
import type { Language, Level } from '../types.js';
import { GeminiError } from '../utils/errors.js';
import {
  tutorAgentOutputSchema,
  type AgentOutcome,
  type MaterialContext,
  type TutorAgentOutput,
} from './contracts.js';

export interface TutorInput {
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  question: string;
  material?: MaterialContext | null;
}

const TUTOR_SCHEMA = {
  type: 'OBJECT',
  properties: {
    answer: { type: 'STRING' },
    used_material: { type: 'BOOLEAN' },
    source_excerpt: { type: 'STRING' },
  },
  required: ['answer', 'used_material', 'source_excerpt'],
} as const;

const sentences = (text: string): string[] =>
  text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 20);

const materialExcerpt = (material: MaterialContext, question: string): string | null => {
  const terms = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((term) => term.length > 3);

  const ranked = sentences(material.content)
    .map((sentence) => ({
      sentence,
      hits: terms.filter((term) => sentence.toLowerCase().includes(term)).length,
    }))
    .sort((a, b) => b.hits - a.hits);

  const best = ranked.filter((item) => item.hits > 0).slice(0, 4);
  const chosen = best.length > 0 ? best : ranked.slice(0, 3);
  if (chosen.length === 0) return null;
  return chosen.map((item) => item.sentence).join(' ').slice(0, 900);
};

/**
 * Explains a doubt. With Gemini this uses the student's level and material.
 * In demo mode it never pretends to be a model: it either quotes the supplied
 * material or falls back to a clearly labelled deterministic study hint.
 */
export async function explain(input: TutorInput): Promise<AgentOutcome<TutorAgentOutput>> {
  if (!aiEnabled()) {
    const excerpt = input.material ? materialExcerpt(input.material, input.question) : null;

    if (excerpt) {
      return {
        output: tutorAgentOutputSchema.parse({
          answer: `From the study material you provided: "${excerpt}" Read that part aloud, then say it back in your own words without looking.`,
          usedMaterial: true,
          sourceExcerpt: excerpt,
        }),
        engine: 'demo',
        demoMode: true,
        notice:
          'DEMO MODE: this answer quotes your study material directly. It is not an AI explanation. Add a Gemini API key for conversational tutoring.',
      };
    }

    const bank = demoBankFor(input.subject, input.topic);
    const curated = bank.find((item) =>
      input.question
        .toLowerCase()
        .split(/\s+/)
        .some((term) => term.length > 5 && item.text.toLowerCase().includes(term)),
    );

    return {
      output: tutorAgentOutputSchema.parse({
        answer: curated
          ? `${curated.explanation} Try saying that back in your own words with one example.`
          : `A useful way to study ${input.topic}: define it in one sentence, explain why it matters in ${input.subject}, then give one small example. If you paste your notes into the study material box, I can quote the relevant part directly.`,
        usedMaterial: false,
        sourceExcerpt: null,
      }),
      engine: 'demo',
      demoMode: true,
      notice:
        'DEMO MODE: this is deterministic study guidance, not an AI-generated explanation. Add a Gemini API key for conversational tutoring.',
    };
  }

  try {
    const material = input.material?.content.trim()
      ? `\n\nSTUDY MATERIAL (prefer it; do not contradict it):\n"""${input.material.content.slice(0, 8000)}"""`
      : '\n\nNo study material was supplied. Say when a claim is general knowledge and avoid invented specifics.';

    const raw = await geminiJson<unknown>({
      system: BASE_SYSTEM,
      prompt: `Subject: ${input.subject}
Topic: ${input.topic}
Student level: ${levelName(input.level)}

The student asks: "${input.question}"${material}

Task: Explain conversationally in under 130 words, appropriate to the level. Use one concrete example. If material is supplied, ground the explanation in it and set used_material true with the exact supporting sentence in source_excerpt. Never invent facts that are not in the material. End with one short check-understanding sentence, not a question list.`,
      schema: TUTOR_SCHEMA,
      temperature: 0.4,
      maxOutputTokens: 1200,
    });

    const parsed = raw as { answer?: string; used_material?: boolean; source_excerpt?: string };
    const answer = String(parsed.answer ?? '').trim();
    if (!answer) throw new GeminiError('Gemini returned an empty explanation.');

    return {
      output: tutorAgentOutputSchema.parse({
        answer: answer.slice(0, 4000),
        usedMaterial: Boolean(parsed.used_material),
        sourceExcerpt: parsed.source_excerpt?.trim().slice(0, 600) || null,
      }),
      engine: 'gemini',
      demoMode: false,
    };
  } catch (error) {
    console.error('[voicestudy] tutor agent fallback:', error);
    const curated = demoBankFor(input.subject, input.topic)[0];
    return {
      output: tutorAgentOutputSchema.parse({
        answer: curated
          ? `${curated.explanation} Try saying that back in your own words with one example.`
          : `Let's break ${input.topic} into a definition, a purpose and one example. Start by saying what it is in one sentence, then add why it matters in ${input.subject}.`,
        usedMaterial: false,
        sourceExcerpt: null,
      }),
      engine: 'demo',
      demoMode: true,
      notice:
        'Gemini could not be reached, so this is deterministic DEMO MODE guidance, not an AI explanation.',
    };
  }
}
