import type {
  Difficulty,
  Evaluation,
  HistoryItem,
  Level,
  Question,
  SessionConfigInput,
} from '../types.js';
import {
  asQuestion,
  demoBankFor,
  findDemoQuestion,
  pickDemoQuestion,
  type DemoQuestion,
} from './demoBank.js';

const normalise = (value: string): string =>
  ` ${value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;

const wordCount = (value: string): number =>
  value.trim().split(/\s+/).filter((word) => word.length > 0).length;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const DIFFICULTY_ORDER: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

const step = (difficulty: Difficulty, direction: 1 | -1): Difficulty =>
  DIFFICULTIES[clamp(DIFFICULTY_ORDER[difficulty] + direction, 0, 2)];

export const correctnessForScore = (score: number): Evaluation['correctness'] =>
  score >= 75 ? 'correct' : score >= 45 ? 'partially_correct' : 'incorrect';

const UNKNOWN_PATTERNS = [
  "i don't know",
  'i do not know',
  'no idea',
  'not sure',
  "don't remember",
  'did not study',
  "didn't study",
  'nahi pata',
  'yaad nahi',
  'gottilla',
  'no answer',
];

const EXAMPLE_PATTERN = /example|for instance|suppose|consider|e\.g|roll|student|dept|table/i;

interface DemoEvaluateOptions {
  subject: string;
  topic: string;
  level: Level;
  language: string;
  question: Question;
  transcript: string;
  history: HistoryItem[];
  askedQuestionIds: string[];
  focusConcepts?: string[];
  questionNumber: number;
}

interface DemoEvaluationResult {
  evaluation: Evaluation;
  nextQuestion: Question;
}

function buildFollowUp(
  topic: string,
  concept: string,
  difficulty: Difficulty,
  questionNumber: number,
): Question {
  const text = concept
    ? `You mentioned "${concept}" — can you take one concrete example of ${topic} and walk me through it step by step?`
    : `Can you give one concrete example of ${topic} and explain why it behaves that way?`;

  return {
    id: `demo-followup-${questionNumber + 1}-${clamp(wordCount(concept), 0, 20)}`,
    text,
    difficulty,
    conceptTags: concept ? [concept] : [topic],
    hint: 'Ground your explanation in a small table, diagram or day-to-day situation.',
  };
}

export function demoFirstQuestion(input: SessionConfigInput, askedIds: string[] = []): Question {
  const bank = demoBankFor(input.subject, input.topic);
  const picked = pickDemoQuestion({
    bank,
    askedIds,
    focusConcepts: input.focusConcepts,
    // A targeted revision session leads with a fresh question on the weak concept.
    desiredDifficulty: input.focusConcepts?.length ? 'medium' : 'easy',
  });

  if (picked) return asQuestion(picked);

  return buildFollowUp(input.topic, input.focusConcepts?.[0] ?? '', 'easy', 0);
}

export function demoQuestion(
  input: {
    subject: string;
    topic: string;
    level: Level;
    language: string;
    focusConcepts?: string[];
  },
  mode: 'next' | 'skip' | 'easier',
  currentDifficulty: Difficulty,
  history: HistoryItem[],
  askedIds: string[],
): Question {
  const bank = demoBankFor(input.subject, input.topic);
  const desired =
    mode === 'easier' ? step(currentDifficulty, -1) : mode === 'next' ? currentDifficulty : currentDifficulty;

  const weakestConcept = history
    .flatMap((item) => item.conceptsMissing)
    .find((concept) => concept.trim().length > 0);

  const picked = pickDemoQuestion({
    bank,
    askedIds,
    focusConcepts: input.focusConcepts,
    targetConcept: weakestConcept,
    desiredDifficulty: desired,
    maxDifficulty: mode === 'easier' ? desired : undefined,
  });

  return picked
    ? asQuestion(picked)
    : buildFollowUp(input.topic, weakestConcept ?? '', desired, history.length);
}

export function demoEvaluate(options: DemoEvaluateOptions): DemoEvaluationResult {
  const { subject, topic, question, transcript, askedQuestionIds } = options;
  const bank = demoBankFor(subject, topic);
  const bankQuestion =
    findDemoQuestion(subject, topic, question.text) ??
    bank.find((item) => item.id === question.id);

  const keyConcepts =
    bankQuestion?.keyConcepts ??
    [
      { label: 'a clear definition', keywords: ['is', 'means', 'defined', 'refers'] },
      { label: 'reasoning or explanation', keywords: ['because', 'so that', 'first', 'then', 'reason'] },
      { label: 'an example', keywords: ['example', 'suppose', 'consider', 'table'] },
    ];

  const text = normalise(transcript);
  const words = wordCount(transcript);
  const isUnknown = UNKNOWN_PATTERNS.some((pattern) => text.includes(pattern));

  const matched = keyConcepts.filter((concept) =>
    concept.keywords.some((keyword) => text.includes(normalise(keyword).trim())),
  );

  const misconception =
    bankQuestion?.misconceptions?.find((item) =>
      item.keywords.some((keyword) => text.includes(normalise(keyword).trim())),
    )?.message ?? null;

  const coverage = keyConcepts.length > 0 ? matched.length / keyConcepts.length : 0;
  let score = coverage * 100;

  if (words < 4) score *= 0.35;
  else if (words < 9) score *= 0.6;
  else if (words < 15) score *= 0.85;

  if (EXAMPLE_PATTERN.test(transcript) && coverage >= 0.5) score += 6;
  if (words >= 30) score += 3;
  if (misconception) score -= 25;
  if (isUnknown) score = 5;

  score = Math.round(clamp(score, 0, 100));

  const clarificationNeeded =
    !isUnknown && words > 0 && words <= 3 && matched.length === 0 && coverage === 0;

  if (clarificationNeeded) score = 0;

  const conceptsUnderstood = matched.map((concept) => concept.label).slice(0, 5);
  const conceptsMissing = keyConcepts
    .filter((concept) => !matched.includes(concept))
    .map((concept) => concept.label)
    .slice(0, 5);

  const difficulty: Difficulty = clarificationNeeded
    ? question.difficulty
    : score >= 80
      ? step(question.difficulty, 1)
      : score < 45
        ? step(question.difficulty, -1)
        : question.difficulty;

  const evaluation: Evaluation = {
    score,
    correctness: correctnessForScore(score),
    conceptsUnderstood: isUnknown ? [] : conceptsUnderstood,
    conceptsMissing,
    misconception,
    explanation:
      bankQuestion?.explanation ??
      `A strong answer to this question should define the core idea, explain why it works, and support it with a small concrete example from ${topic}.`,
    nextQuestion: '',
    feedback: isUnknown
      ? "That's okay — not knowing yet is exactly where practice starts. Let's build it up slowly."
      : score >= 75
        ? 'Nicely reasoned — you linked the idea to its purpose.'
        : score >= 45
          ? 'You have the main idea; one key detail is still missing.'
          : 'Good start — let’s tighten the core idea with one concrete example.',
    clarificationNeeded,
    clarifyQuestion: clarificationNeeded
      ? 'I could not capture enough of that answer. Could you repeat it in one or two sentences?'
      : null,
    difficulty,
    conceptTags: question.conceptTags,
  };

  let nextQuestion: Question;

  if (clarificationNeeded) {
    nextQuestion = {
      ...question,
      id: `demo-clarify-${options.questionNumber}`,
      difficulty: question.difficulty,
    };
  } else {
    const targetConcept = conceptsMissing[0];
    const picked = pickDemoQuestion({
      bank,
      askedIds: [...askedQuestionIds, question.id],
      focusConcepts: options.focusConcepts,
      targetConcept,
      desiredDifficulty: difficulty,
    });

    nextQuestion = picked
      ? asQuestion(picked)
      : buildFollowUp(topic, targetConcept ?? '', difficulty, options.questionNumber);
  }

  evaluation.nextQuestion = nextQuestion.text;

  return { evaluation, nextQuestion };
}

export function demoHint(subject: string, topic: string, questionText: string): string {
  const found = findDemoQuestion(subject, topic, questionText);
  if (found) return found.hints[0];

  return `Break ${topic} into its smallest step and name what goes in and what comes out of that step.`;
}

/** Kept for symmetry with the Gemini path; demo questions are already fully formed. */
export const demoQuestionBank = (subject: string, topic: string): DemoQuestion[] =>
  demoBankFor(subject, topic);
