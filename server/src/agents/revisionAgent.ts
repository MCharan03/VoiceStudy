import { createRevisionSession } from '../db/repository.js';
import type { LearningReport } from '../types.js';
import { revisionPlanSchema, type RevisionPlan } from './contracts.js';

/**
 * Builds a short, ordered revision plan: explain the weak concept, work an
 * example, then answer one adaptive question on it. The plan is persisted and
 * the first step is available immediately after a report.
 */
export function buildRevisionPlan(topic: string, concepts: string[]): RevisionPlan {
  const focus = concepts.length > 0 ? concepts.slice(0, 3) : [topic];
  const steps: RevisionPlan['steps'] = [];

  for (const concept of focus) {
    steps.push({
      kind: 'explain',
      title: `Re-explain ${concept}`,
      detail: `Close your notes and explain ${concept} aloud in 60 seconds, then reopen only the part you could not say.`,
      concept,
    });
    steps.push({
      kind: 'example',
      title: `Work one ${concept} example`,
      detail: `Write or say one small ${topic} example that depends on ${concept}, and point to the exact line where it matters.`,
      concept,
    });
    steps.push({
      kind: 'question',
      title: `Answer one question on ${concept}`,
      detail: `Start the targeted assessment: the first question targets ${concept}.`,
      concept,
    });
  }

  return revisionPlanSchema.parse({
    concepts: focus,
    steps: steps.slice(0, 9),
    estimatedMinutes: Math.max(5, focus.length * 4),
  });
}

export function persistRevision(input: {
  studentId: string;
  topicId: number;
  assessmentId: string | null;
  report: LearningReport;
}): { revisionId: string; plan: RevisionPlan } {
  const concepts =
    input.report.weakConcepts.length > 0
      ? input.report.weakConcepts
      : input.report.concepts.filter((concept) => concept.score < 70).map((concept) => concept.concept);

  const plan = buildRevisionPlan(input.report.topic, concepts);
  const revisionId = createRevisionSession({
    studentId: input.studentId,
    topicId: input.topicId,
    assessmentId: input.assessmentId,
    concepts: plan.concepts,
  });

  return { revisionId, plan };
}
