import { aiEnabled } from '../config.js';
import { demoQuestion } from '../services/demoEngine.js';
import { demoNotice } from '../services/demoBank.js';
import { nextDifficultyForScore } from '../services/mastery.js';
import type { MasteryRow } from '../db/repository.js';
import type { Evaluation, HistoryItem, Level, Question } from '../types.js';
import { nextQuestion as generateNextQuestion } from './assessmentAgent.js';
import type { AgentOutcome, MaterialContext } from './contracts.js';

export interface AdaptiveInput {
  subject: string;
  topic: string;
  level: Level;
  language: 'en-IN' | 'hi-IN' | 'kn-IN';
  material?: MaterialContext | null;
  currentQuestion: Question;
  evaluation: Evaluation;
  questionNumber: number;
  askedQuestionIds: string[];
  history: HistoryItem[];
  mastery: MasteryRow[];
  suggestedNextQuestion?: Question;
}

/**
 * Chooses the next question from concept-level evidence.
 *
 * Priority: an explicitly missing concept from the latest answer, then the
 * lowest-mastery concept with real evidence. Difficulty moves with the latest
 * score rather than cycling questions randomly. A duplicated suggestion is
 * discarded and replaced with a fresh question.
 */
export async function selectNextQuestion(input: AdaptiveInput): Promise<AgentOutcome<Question>> {
  const evidenced = input.mastery
    .filter((row) => row.attempts > 0 && row.level !== 'strong')
    .sort((a, b) => a.score - b.score || b.attempts - a.attempts);
  const missing = input.evaluation.conceptsMissing.find((concept) => concept.trim().length > 0);
  const targetConcept = missing ?? evidenced[0]?.name;
  const difficulty = nextDifficultyForScore(input.currentQuestion.difficulty, input.evaluation.score);

  if (aiEnabled()) {
    const suggestion = input.suggestedNextQuestion;
    if (
      suggestion &&
      !input.askedQuestionIds.includes(suggestion.id) &&
      input.evaluation.score >= 45
    ) {
      return {
        output: { ...suggestion, difficulty },
        engine: 'gemini',
        demoMode: false,
      };
    }

    return generateNextQuestion(
      {
        subject: input.subject,
        topic: input.topic,
        level: input.level,
        language: input.language,
        mode: 'next',
        currentDifficulty: difficulty,
        focusConcepts: targetConcept ? [targetConcept] : undefined,
        askedQuestionIds: input.askedQuestionIds,
        history: input.history,
        material: input.material,
        targetConcept,
      },
      input.questionNumber + 1,
    );
  }

  const question = demoQuestion(
    {
      subject: input.subject,
      topic: input.topic,
      level: input.level,
      language: input.language,
      focusConcepts: targetConcept ? [targetConcept] : undefined,
    },
    'next',
    difficulty,
    input.history,
    [...input.askedQuestionIds, input.currentQuestion.id],
  );

  return {
    output: question,
    engine: 'demo',
    demoMode: true,
    notice: demoNotice(input.language),
  };
}
