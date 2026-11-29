import type { Correctness } from '../types.js';

export type MasteryLevel = 'not_started' | 'weak' | 'developing' | 'proficient' | 'strong';
export type UnderstandingLevel =
  | 'correct'
  | 'partially_correct'
  | 'incorrect'
  | 'misconception'
  | 'insufficient_information';
export type ReasoningQuality = 'strong' | 'developing' | 'weak' | 'unclear';

export interface MasteryState {
  score: number;
  level: MasteryLevel;
  attempts: number;
  correct: number;
  partial: number;
  incorrect: number;
  misconceptions: number;
  confidence: number;
}

export interface MasteryEvidence {
  score: number;
  correctness: Correctness;
  hasMisconception: boolean;
}

export const emptyMastery = (): MasteryState => ({
  score: 0,
  level: 'not_started',
  attempts: 0,
  correct: 0,
  partial: 0,
  incorrect: 0,
  misconceptions: 0,
  confidence: 0,
});

export const masteryLevelFor = (score: number, attempts: number): MasteryLevel => {
  if (attempts <= 0) return 'not_started';
  // A single successful answer is never enough to claim strong mastery.
  if (score >= 85 && attempts >= 3) return 'strong';
  if (score >= 70) return 'proficient';
  if (score >= 50) return 'developing';
  return 'weak';
};

/**
 * Exponential moving average with early-weighting: repeated evidence matters,
 * and a single answer cannot jump straight to the top band. Misconceptions also
 * pull the score down so revision is triggered rather than hidden by one good
 * answer.
 */
export function nextMastery(previous: MasteryState | null, evidence: MasteryEvidence): MasteryState {
  const prev = previous ?? emptyMastery();
  const attempts = prev.attempts + 1;
  const bounded = Math.max(0, Math.min(100, Math.round(evidence.score)));
  const blended = prev.attempts === 0 ? bounded : Math.round(prev.score * 0.6 + bounded * 0.4);
  const score = Math.max(0, Math.min(100, blended - (evidence.hasMisconception ? 8 : 0)));

  const correct = prev.correct + (evidence.correctness === 'correct' ? 1 : 0);
  const partial = prev.partial + (evidence.correctness === 'partially_correct' ? 1 : 0);
  const incorrect = prev.incorrect + (evidence.correctness === 'incorrect' ? 1 : 0);
  const misconceptions = prev.misconceptions + (evidence.hasMisconception ? 1 : 0);

  let level = masteryLevelFor(score, attempts);
  if (misconceptions >= 2 && score < 60) level = 'weak';

  return {
    score,
    level,
    attempts,
    correct,
    partial,
    incorrect,
    misconceptions,
    confidence: Math.round(Math.min(1, attempts / 5) * 100) / 100,
  };
}

/** Reasonable difficulty for the next question, based on the latest evidence. */
export function nextDifficultyForScore(
  current: 'easy' | 'medium' | 'hard',
  score: number,
): 'easy' | 'medium' | 'hard' {
  const order = { easy: 0, medium: 1, hard: 2 } as const;
  const index = order[current];
  if (score >= 80) return (['easy', 'medium', 'hard'] as const)[Math.min(2, index + 1)];
  if (score < 45) return (['easy', 'medium', 'hard'] as const)[Math.max(0, index - 1)];
  return current;
}
