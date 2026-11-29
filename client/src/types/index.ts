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

export interface Evaluation {
  score: number;
  correctness: Correctness;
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

export interface SessionConfig {
  name?: string;
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  focusConcepts?: string[];
}

export interface Attempt {
  id: string;
  question: Question;
  transcript: string;
  evaluation: Evaluation;
  createdAt: string;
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
}

export interface StartResponse {
  question: Question;
  questionNumber: number;
  maxQuestions: number;
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  engine: Engine;
  demoMode: boolean;
  notice?: string;
}

export interface EvaluateResponse {
  evaluation: Evaluation;
  nextQuestion: Question;
  engine: Engine;
  demoMode: boolean;
  notice?: string;
}

export interface NextQuestionResponse {
  question: Question;
  engine: Engine;
  demoMode: boolean;
  notice?: string;
}

export interface HintResponse {
  hint: string;
  engine: Engine;
  demoMode: boolean;
  notice?: string;
}

export interface ReportResponse {
  report: LearningReport;
}

export interface HealthResponse {
  status: string;
  engine: Engine;
  demoMode: boolean;
  model: string | null;
  message: string;
  timestamp: string;
}

export interface StoredSession {
  id: string;
  config: SessionConfig;
  attempts: Attempt[];
  maxQuestions: number;
  engine: Engine;
  demoMode: boolean;
  notice?: string;
  report?: LearningReport;
  createdAt: string;
  updatedAt: string;
}
