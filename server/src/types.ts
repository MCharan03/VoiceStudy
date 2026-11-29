export type Language = 'en-IN' | 'hi-IN' | 'kn-IN';
export type Level = 'school' | 'undergraduate' | 'postgraduate' | 'competitive';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Correctness = 'correct' | 'partially_correct' | 'incorrect';
export type Engine = 'gemini' | 'demo';

export interface Question {
  id: string;
  text: string;
  difficulty: Difficulty;
  conceptTags: string[];
  hint?: string;
}

export interface HistoryItem {
  questionText: string;
  transcript: string;
  score: number;
  correctness: Correctness;
  conceptsUnderstood: string[];
  conceptsMissing: string[];
  misconception: string | null;
  conceptTags: string[];
  difficulty: Difficulty;
}

export type UnderstandingLevel =
  | 'correct'
  | 'partially_correct'
  | 'incorrect'
  | 'misconception'
  | 'insufficient_information';
export type ReasoningQuality = 'strong' | 'developing' | 'weak' | 'unclear';

export interface Evaluation {
  score: number;
  correctness: Correctness;
  understandingLevel?: UnderstandingLevel;
  reasoningQuality?: ReasoningQuality;
  confidence?: number;
  conceptsUnderstood: string[];
  conceptsMissing: string[];
  misconception: string | null;
  explanation: string;
  nextQuestion: string;
  feedback: string;
  clarificationNeeded: boolean;
  clarifyQuestion: string | null;
  difficulty: Difficulty;
  conceptTags: string[];
}

export interface ConceptMastery {
  concept: string;
  score: number;
  attempts: number;
}

export interface CommonMistake {
  concept: string;
  mistake: string;
  frequency: number;
}

export interface Recommendation {
  title: string;
  detail: string;
  focusConcept?: string;
}

export interface LearningReport {
  generatedAt: string;
  engine: Engine;
  demoMode: boolean;
  notice?: string;
  studentName?: string;
  subject: string;
  topic: string;
  level: string;
  language: string;
  overallScore: number;
  confidence: 'low' | 'medium' | 'high';
  questionsAnswered: number;
  breakdown: { correct: number; partial: number; incorrect: number };
  topicUnderstanding: { topic: string; score: number; questionsAnswered: number }[];
  concepts: ConceptMastery[];
  strongConcepts: string[];
  weakConcepts: string[];
  commonMistakes: CommonMistake[];
  recommendations: Recommendation[];
  summary: string;
  encouragement: string;
  disclaimer: string;
  /** Present when the report was persisted for an identified student. */
  assessmentId?: string;
  revisionId?: string;
  conceptMastery?: {
    concept: string;
    score: number;
    level: 'not_started' | 'weak' | 'developing' | 'proficient' | 'strong';
    attempts: number;
    confidence: number;
  }[];
}

export interface SessionConfigInput {
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  name?: string;
  focusConcepts?: string[];
}
