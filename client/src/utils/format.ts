import type { Correctness } from '../types';

export const correctnessLabel = (value: Correctness): string =>
  value === 'correct' ? 'Correct' : value === 'partially_correct' ? 'Partially correct' : 'Needs work';

export const correctnessTone = (value: Correctness): 'success' | 'warn' | 'danger' =>
  value === 'correct' ? 'success' : value === 'partially_correct' ? 'warn' : 'danger';

export const scoreBand = (score: number): string => {
  if (score >= 85) return 'Strong understanding';
  if (score >= 70) return 'Good understanding';
  if (score >= 50) return 'Developing understanding';
  if (score >= 25) return 'Early understanding';
  return 'Needs a fresh start';
};

export const confidenceLabel = (confidence: 'low' | 'medium' | 'high'): string =>
  confidence === 'high'
    ? 'Higher confidence (5+ answers)'
    : confidence === 'medium'
      ? 'Moderate confidence (3–4 answers)'
      : 'Low confidence (fewer than 3 answers)';

export const formatDateTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};
