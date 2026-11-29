import type {
  CommonMistake,
  ConceptMastery,
  HistoryItem,
  LearningReport,
  Recommendation,
} from '../types.js';
import { correctnessForScore } from './demoEngine.js';

export interface HistoryStats {
  questionsAnswered: number;
  overallScore: number;
  correct: number;
  partial: number;
  incorrect: number;
  confidence: 'low' | 'medium' | 'high';
}

export function computeHistoryStats(history: HistoryItem[]): HistoryStats {
  const questionsAnswered = history.length;
  const correct = history.filter((item) => item.correctness === 'correct').length;
  const partial = history.filter((item) => item.correctness === 'partially_correct').length;
  const incorrect = history.filter((item) => item.correctness === 'incorrect').length;
  const overallScore =
    questionsAnswered === 0
      ? 0
      : Math.round(history.reduce((sum, item) => sum + item.score, 0) / questionsAnswered);

  const confidence: HistoryStats['confidence'] =
    questionsAnswered >= 5 ? 'high' : questionsAnswered >= 3 ? 'medium' : 'low';

  return { questionsAnswered, overallScore, correct, partial, incorrect, confidence };
}

/** Builds concept-level mastery from the concept tags each question tested. */
export function computeConceptMastery(history: HistoryItem[]): ConceptMastery[] {
  const map = new Map<string, { sum: number; count: number }>();

  for (const item of history) {
    const tags =
      item.conceptTags.length > 0
        ? item.conceptTags
        : [...item.conceptsUnderstood, ...item.conceptsMissing].slice(0, 3);

    for (const rawTag of new Set(tags)) {
      const tag = rawTag.trim();
      if (!tag) continue;
      const entry = map.get(tag) ?? { sum: 0, count: 0 };
      entry.sum += item.score;
      entry.count += 1;
      map.set(tag, entry);
    }
  }

  return [...map.entries()]
    .map(([concept, value]) => ({
      concept,
      score: Math.round(value.sum / value.count),
      attempts: value.count,
    }))
    .sort((a, b) => b.attempts - a.attempts || a.concept.localeCompare(b.concept));
}

export function computeCommonMistakes(history: HistoryItem[]): CommonMistake[] {
  const map = new Map<string, CommonMistake>();

  for (const item of history) {
    const mistake = item.misconception?.trim();
    if (!mistake) continue;
    const concept = item.conceptTags[0]?.trim() || 'Concept clarity';
    const key = `${concept}::${mistake}`;
    const entry = map.get(key) ?? { concept, mistake, frequency: 0 };
    entry.frequency += 1;
    map.set(key, entry);
  }

  return [...map.values()].sort((a, b) => b.frequency - a.frequency).slice(0, 5);
}

const round = (value: number): number => Math.round(value);

/** Concepts the tutor explicitly said were missing, most frequent first. */
export function computeMissingConcepts(history: HistoryItem[]): { concept: string; count: number }[] {
  const map = new Map<string, { concept: string; count: number }>();

  for (const item of history) {
    for (const raw of item.conceptsMissing) {
      const label = raw.trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const entry = map.get(key) ?? { concept: label, count: 0 };
      entry.count += 1;
      map.set(key, entry);
    }
  }

  return [...map.values()].sort((a, b) => b.count - a.count || a.concept.localeCompare(b.concept));
}

/** Weak concepts combine low-scoring question tags with explicitly missing concepts. */
export function weakConceptsFromHistory(history: HistoryItem[], mastery: ConceptMastery[]): string[] {
  const fromMastery = mastery
    .filter((concept) => concept.score < 70)
    .sort((a, b) => a.score - b.score)
    .map((concept) => concept.concept);
  const fromMissing = computeMissingConcepts(history).map((entry) => entry.concept);

  return [...new Set([...fromMastery, ...fromMissing])].slice(0, 4);
}

export function strongConceptsFromMastery(mastery: ConceptMastery[]): string[] {
  return mastery
    .filter((concept) => concept.score >= 85)
    .sort((a, b) => b.score - a.score)
    .map((concept) => concept.concept)
    .slice(0, 4);
}

export function topicUnderstanding(topic: string, stats: HistoryStats) {
  return [{ topic, score: stats.overallScore, questionsAnswered: stats.questionsAnswered }];
}

const band = (score: number): string =>
  score >= 75
    ? 'a strong grasp'
    : score >= 60
      ? 'solid understanding with a few gaps'
      : score >= 40
        ? 'a developing understanding'
        : 'an early starting point';

export interface ReportContext {
  studentName?: string;
  subject: string;
  topic: string;
  level: string;
  language: string;
  history: HistoryItem[];
  stats: HistoryStats;
  mastery: ConceptMastery[];
}

/** Deterministic DEMO MODE report used when no Gemini key is configured. */
export function buildDemoReport(context: ReportContext & { notice: string }): LearningReport {
  const { topic, studentName, stats, mastery, history } = context;
  const strongConcepts = strongConceptsFromMastery(mastery);
  const weakConcepts = weakConceptsFromHistory(history, mastery);
  // Only report misconceptions the evaluation actually identified — never infer one.
  const mistakes = computeCommonMistakes(history);

  const recommendations: Recommendation[] = weakConcepts.slice(0, 3).map((concept) => ({
    title: `Re-teach ${concept.toLowerCase()} aloud`,
    detail: `Close your notes and explain ${concept.toLowerCase()} for 60 seconds using one small ${topic} example. If you get stuck, re-read only that section and try again.`,
    focusConcept: concept,
  }));

  if (recommendations.length === 0) {
    recommendations.push({
      title: `Explain ${topic} end to end`,
      detail: `Run a two-minute spoken walkthrough of ${topic} without notes, then compare it with the syllabus and fill the gaps you notice.`,
      focusConcept: topic,
    });
  }

  recommendations.push({
    title: 'Practise the spoken test again',
    detail: 'Start another VoiceStudy session on the same topic and try to answer with a definition, a reason and an example every time.',
    focusConcept: weakConcepts[0] ?? topic,
  });

  const summaryParts = [
    `${studentName ? `${studentName}, you` : 'You'} answered ${stats.questionsAnswered} ${
      stats.questionsAnswered === 1 ? 'question' : 'questions'
    } on ${topic}. This sample-based estimate is ${stats.overallScore}/100, which looks like ${band(
      stats.overallScore,
    )}.`,
    strongConcepts.length > 0
      ? `You explained ${strongConcepts.slice(0, 2).join(' and ')} clearly.`
      : 'Your answers touched the topic, but the core definition still needs work.',
    weakConcepts.length > 0
      ? `The main gaps were ${weakConcepts.slice(0, 2).join(' and ')} — revisit these with one worked example each.`
      : 'No major conceptual gaps showed up in these answers.',
    'This is a rule-based demo report, so use it as revision guidance rather than a measurement.',
  ];

  return {
    generatedAt: new Date().toISOString(),
    engine: 'demo',
    demoMode: true,
    notice: context.notice,
    studentName,
    subject: context.subject,
    topic,
    level: context.level,
    language: context.language,
    overallScore: stats.overallScore,
    confidence: stats.confidence,
    questionsAnswered: stats.questionsAnswered,
    breakdown: { correct: stats.correct, partial: stats.partial, incorrect: stats.incorrect },
    topicUnderstanding: topicUnderstanding(topic, stats),
    concepts: mastery,
    strongConcepts,
    weakConcepts,
    commonMistakes: mistakes.slice(0, 4),
    recommendations: recommendations.slice(0, 4),
    summary: summaryParts.join(' '),
    encouragement:
      stats.overallScore >= 70
        ? 'Keep going — your explanations are becoming precise.'
        : 'Every spoken attempt makes the idea clearer. One more round will show the difference.',
    disclaimer:
      'Understanding scores are AI-estimated learning indicators based on spoken answers, not formal examination grades. Speech recognition can mishear words, so treat scores as guidance for what to revise.',
  };
}

export const DISCIPLINE_DISCLAIMER =
  'Understanding scores are AI-estimated learning indicators based on spoken answers, not formal examination grades. Speech recognition can mishear words, so treat scores as guidance for what to revise.';

export function normalizeBreakdown(history: HistoryItem[]): LearningReport['breakdown'] {
  const correct = history.filter((item) => correctnessForScore(item.score) === 'correct').length;
  const partial = history.filter((item) => correctnessForScore(item.score) === 'partially_correct').length;
  return { correct, partial, incorrect: history.length - correct - partial };
}

export { round };
