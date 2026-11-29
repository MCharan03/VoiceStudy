import type {
  DashboardData,
  EvaluateResponse,
  HealthResponse,
  HintResponse,
  HistoryItem,
  Language,
  Level,
  NextQuestionResponse,
  Question,
  ReportResponse,
  SessionDetailResponse,
  SessionSummary,
  StartResponse,
  TopicDetailResponse,
  TutorResponse,
} from '../types';
import { getStudentId } from '../utils/student';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError(
      'Could not reach the VoiceStudy server. Make sure the backend is running (npm run dev) and try again.',
      0,
      'NETWORK_ERROR',
    );
  }

  const raw = await response.text();
  let payload: unknown = null;
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const error = (payload as { error?: { message?: string; code?: string; details?: unknown } } | null)
      ?.error;
    throw new ApiError(
      error?.message ?? `Request failed with status ${response.status}.`,
      response.status,
      error?.code ?? 'HTTP_ERROR',
      error?.details,
    );
  }

  if (payload === null) {
    throw new ApiError('The server returned an empty response.', response.status, 'EMPTY_RESPONSE');
  }

  return payload as T;
}

const post = <T>(path: string, body: unknown): Promise<T> =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) });

const studentHeaders = (): Record<string, string> => ({ 'x-student-id': getStudentId() });

const studentRequest = <T>(path: string): Promise<T> =>
  request<T>(path, { headers: studentHeaders() });

const studentPost = <T>(path: string, body: unknown): Promise<T> =>
  request<T>(path, { method: 'POST', headers: studentHeaders(), body: JSON.stringify(body) });

export interface StartRequest {
  name?: string;
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  focusConcepts?: string[];
  askedQuestionIds?: string[];
  studentId?: string;
  sessionId?: string;
  materialText?: string;
  materialTitle?: string;
}

export interface EvaluateRequest {
  name?: string;
  studentId?: string;
  sessionId?: string;
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  question: Question;
  transcript: string;
  questionNumber: number;
  focusConcepts?: string[];
  askedQuestionIds?: string[];
  history: HistoryItem[];
}

export interface NextQuestionRequest {
  studentId?: string;
  sessionId?: string;
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  mode: 'next' | 'skip' | 'easier';
  currentDifficulty: Question['difficulty'];
  focusConcepts?: string[];
  askedQuestionIds?: string[];
  history: HistoryItem[];
}

export interface HintRequest {
  studentId?: string;
  sessionId?: string;
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  question: string;
}

export interface ReportRequest {
  name?: string;
  studentId?: string;
  sessionId?: string;
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  history: HistoryItem[];
}

export interface TutorRequest {
  subject: string;
  topic: string;
  level: Level;
  language: Language;
  question: string;
  materialText?: string;
}

export const api = {
  health: () => request<HealthResponse>('/api/health'),

  dashboard: () => studentRequest<DashboardData>('/api/learning/dashboard'),

  history: (limit = 20) =>
    studentRequest<{ sessions: SessionSummary[] }>(`/api/learning/history?limit=${limit}`),

  topicDetail: (topicId: number) =>
    studentRequest<TopicDetailResponse>(`/api/learning/topics/${topicId}`),

  sessionDetail: (sessionId: string) =>
    studentRequest<SessionDetailResponse>(`/api/learning/sessions/${encodeURIComponent(sessionId)}`),

  updateProfile: (name: string) =>
    studentPost<{ student: { id: string; name: string | null } }>('/api/learning/profile', { name }),

  tutor: (body: TutorRequest) => post<TutorResponse>('/api/tutor/explain', body),

  start: (body: StartRequest) => post<StartResponse>('/api/session/start', body),

  evaluate: (body: EvaluateRequest) => post<EvaluateResponse>('/api/session/evaluate', body),

  nextQuestion: (body: NextQuestionRequest) =>
    post<NextQuestionResponse>('/api/session/question', body),

  hint: (body: HintRequest) => post<HintResponse>('/api/session/hint', body),

  report: (body: ReportRequest) => post<ReportResponse>('/api/session/report', body),
};

export const toHistoryItem = (attempt: {
  question: Question;
  transcript: string;
  evaluation: {
    score: number;
    correctness: HistoryItem['correctness'];
    conceptsUnderstood: string[];
    conceptsMissing: string[];
    misconception: string | null;
    conceptTags: string[];
  };
}): HistoryItem => ({
  questionText: attempt.question.text,
  transcript: attempt.transcript,
  score: attempt.evaluation.score,
  correctness: attempt.evaluation.correctness,
  conceptsUnderstood: attempt.evaluation.conceptsUnderstood,
  conceptsMissing: attempt.evaluation.conceptsMissing,
  misconception: attempt.evaluation.misconception,
  conceptTags: attempt.evaluation.conceptTags,
  difficulty: attempt.question.difficulty,
});
