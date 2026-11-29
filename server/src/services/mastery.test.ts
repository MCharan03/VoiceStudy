import { describe, expect, it } from 'vitest';
import { emptyMastery, masteryLevelFor, nextDifficultyForScore, nextMastery } from './mastery.js';

describe('concept mastery', () => {
  it('starts at not_started with no evidence', () => {
    const state = emptyMastery();
    expect(state.level).toBe('not_started');
    expect(state.attempts).toBe(0);
  });

  it('does not jump to strong after one perfect answer', () => {
    const state = nextMastery(null, { score: 100, correctness: 'correct', hasMisconception: false });
    expect(state.score).toBe(100);
    expect(state.attempts).toBe(1);
    expect(state.level).toBe('proficient');
    expect(state.confidence).toBeCloseTo(0.2);
  });

  it('becomes strong only after repeated correct evidence', () => {
    let state = nextMastery(null, { score: 95, correctness: 'correct', hasMisconception: false });
    state = nextMastery(state, { score: 95, correctness: 'correct', hasMisconception: false });
    state = nextMastery(state, { score: 95, correctness: 'correct', hasMisconception: false });
    expect(state.attempts).toBe(3);
    expect(state.level).toBe('strong');
    expect(state.confidence).toBeCloseTo(0.6);
  });

  it('pulls mastery down and marks weak after repeated misconceptions', () => {
    let state = nextMastery(null, {
      score: 55,
      correctness: 'partially_correct',
      hasMisconception: true,
    });
    state = nextMastery(state, {
      score: 50,
      correctness: 'partially_correct',
      hasMisconception: true,
    });
    expect(state.misconceptions).toBe(2);
    expect(state.score).toBeLessThan(55);
    expect(state.level).toBe('weak');
  });

  it('uses an exponential moving average rather than the latest score alone', () => {
    let state = nextMastery(null, { score: 90, correctness: 'correct', hasMisconception: false });
    state = nextMastery(state, { score: 30, correctness: 'incorrect', hasMisconception: false });
    // 90*0.6 + 30*0.4 = 66, not 30.
    expect(state.score).toBe(66);
    expect(state.correct).toBe(1);
    expect(state.incorrect).toBe(1);
  });

  it('maps score bands only when there is evidence', () => {
    expect(masteryLevelFor(90, 0)).toBe('not_started');
    expect(masteryLevelFor(90, 3)).toBe('strong');
    expect(masteryLevelFor(75, 1)).toBe('proficient');
    expect(masteryLevelFor(55, 2)).toBe('developing');
    expect(masteryLevelFor(20, 2)).toBe('weak');
  });
});

describe('adaptive difficulty', () => {
  it('raises difficulty after a strong answer', () => {
    expect(nextDifficultyForScore('easy', 90)).toBe('medium');
    expect(nextDifficultyForScore('medium', 90)).toBe('hard');
    expect(nextDifficultyForScore('hard', 95)).toBe('hard');
  });

  it('lowers difficulty after a weak answer', () => {
    expect(nextDifficultyForScore('hard', 20)).toBe('medium');
    expect(nextDifficultyForScore('medium', 30)).toBe('easy');
    expect(nextDifficultyForScore('easy', 10)).toBe('easy');
  });

  it('keeps difficulty for partial understanding', () => {
    expect(nextDifficultyForScore('medium', 60)).toBe('medium');
  });
});
