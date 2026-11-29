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
  understandingLevel?:
    | 'correct'
    | 'partially_correct'
    | 'incorrect'
    | 'misconception'
    | 'insufficient_information';
  reasoningQuality?: 'strong' | 'developing' | 'weak' | 'unclear';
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

export interface SessionConfig {
  name?: string;
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  focusConcepts?: string[];
  materialText?: string;
  materialTitle?: string;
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
  assessmentId?: string;
  revisionId?: string;
  conceptMastery?: ConceptMasteryLevel[];
}

export type MasteryLevel = 'not_started' | 'weak' | 'developing' | 'proficient' | 'strong';

export interface ConceptMasteryLevel {
  concept: string;
  score: number;
  level: MasteryLevel;
  attempts: number;
  confidence: number;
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
  studentId: string;
  sessionId: string;
  materialId: string | null;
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
  database?: string;
  timestamp: string;
}

export interface SessionSummary {
  id: string;
  topic_id: number;
  subject: string;
  topic: string;
  level: string;
  language: string;
  status: string;
  started_at: string;
  ended_at: string | null;
  overall_score: number | null;
  questions_answered: number;
}

export interface DashboardData {
  student: { id: string; name: string | null };
  stats: {
    sessions: number;
    topicsStudied: number;
    assessments: number;
    averageUnderstanding: number;
    streakDays: number;
  };
  recentSessions: SessionSummary[];
  strongConcepts: {
    name: string;
    score: number;
    level: string;
    attempts: number;
    topic_id: number;
    topic: string;
    subject: string;
  }[];
  weakConcepts: {
    name: string;
    score: number;
    level: string;
    attempts: number;
    topic_id: number;
    topic: string;
    subject: string;
  }[];
  revisions: {
    id: string;
    topic_id: number;
    subject: string;
    topic: string;
    concepts: string[];
    created_at: string;
    status: string;
  }[];
}

export interface TopicDetailResponse {
  topic: { id: number; subject: string; topic: string };
  mastery: {
    concept_id: number;
    name: string;
    score: number;
    level: MasteryLevel;
    attempts: number;
    correct_count: number;
    partial_count: number;
    incorrect_count: number;
    misconceptions: number;
    confidence: number;
    last_score: number | null;
    updated_at: string | null;
  }[];
  sessions: SessionSummary[];
}

export interface SessionDetailResponse {
  session: {
    id: string;
    subject: string;
    topic: string;
    level: string;
    language: string;
    status: string;
    started_at: string;
    ended_at: string | null;
  };
  report: LearningReport | null;
  attempts: {
    question: Question;
    transcript: string;
    evaluation: Evaluation | null;
  }[];
}

export interface TutorResponse {
  answer: string;
  usedMaterial: boolean;
  sourceExcerpt: string | null;
  engine: Engine;
  demoMode: boolean;
  notice?: string;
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
