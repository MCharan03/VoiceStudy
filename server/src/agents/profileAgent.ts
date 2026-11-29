import { logAgentEvent, updateMasteryForQuestion, type MasteryRow } from '../db/repository.js';
import type { Evaluation, Question } from '../types.js';

export interface ProfileUpdateInput {
  studentId: string;
  topicId: number;
  sessionId: string;
  question: Question;
  evaluation: Evaluation;
}

export interface ProfileUpdateResult {
  mastery: MasteryRow[];
  targetConcepts: string[];
}

/**
 * The only place concept mastery is written. Evidence comes from the
 * validated evaluation; a clarification request is not treated as a failure.
 */
export function applyEvaluationToProfile(input: ProfileUpdateInput): ProfileUpdateResult {
  if (input.evaluation.clarificationNeeded) {
    return { mastery: [], targetConcepts: [] };
  }

  const concepts = input.question.conceptTags.length
    ? input.question.conceptTags
    : input.evaluation.conceptTags;

  const mastery = updateMasteryForQuestion({
    studentId: input.studentId,
    topicId: input.topicId,
    conceptNames: concepts,
    evaluation: input.evaluation,
  });

  logAgentEvent(
    'profile-agent',
    'mastery_updated',
    {
      sessionId: input.sessionId,
      concepts: mastery.map((row) => ({
        concept: row.name,
        score: row.score,
        level: row.level,
        attempts: row.attempts,
      })),
      score: input.evaluation.score,
    },
    input.sessionId,
  );

  const targetConcepts = mastery
    .filter((row) => row.level === 'weak' || row.level === 'developing')
    .sort((a, b) => a.score - b.score)
    .map((row) => row.name);

  return { mastery, targetConcepts };
}
