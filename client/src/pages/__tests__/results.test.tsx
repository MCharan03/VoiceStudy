// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ResultsPage } from '../Results';
import { STORAGE_KEYS } from '../../constants';
import type { LearningReport, StoredSession } from '../../types';

const sessionId = 'frontend-result-01';

const report: LearningReport = {
  generatedAt: '2026-11-29T10:00:00.000Z',
  engine: 'demo',
  demoMode: true,
  studentName: 'Asha',
  subject: 'Database Management Systems',
  topic: 'Normalization',
  level: 'undergraduate',
  language: 'en-IN',
  overallScore: 78,
  confidence: 'high',
  questionsAnswered: 6,
  breakdown: { correct: 3, partial: 2, incorrect: 1 },
  topicUnderstanding: [{ topic: 'Normalization', score: 78, questionsAnswered: 6 }],
  concepts: [
    { concept: 'Partial dependency', score: 42, attempts: 2 },
    { concept: '1NF', score: 90, attempts: 1 },
  ],
  strongConcepts: ['1NF'],
  weakConcepts: ['Partial dependency'],
  commonMistakes: [],
  recommendations: [
    { title: 'Revise partial dependency', detail: 'Explain it aloud with one example.' },
  ],
  summary: 'You understand 1NF well, but partial dependency needs another pass.',
  encouragement: 'Keep going.',
  disclaimer: 'Learning indicator, not a formal grade.',
  conceptMastery: [
    { concept: 'Partial dependency', score: 42, level: 'weak', attempts: 2, confidence: 0.4 },
    { concept: 'BCNF', score: 0, level: 'not_started', attempts: 0, confidence: 0 },
  ],
};

const stored: StoredSession = {
  id: sessionId,
  config: {
    name: 'Asha',
    subject: 'Database Management Systems',
    topic: 'Normalization',
    level: 'undergraduate',
    language: 'en-IN',
  },
  attempts: [],
  maxQuestions: 6,
  engine: 'demo',
  demoMode: true,
  report,
  createdAt: '2026-11-29T10:00:00.000Z',
  updatedAt: '2026-11-29T10:10:00.000Z',
};

describe('results page', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(STORAGE_KEYS.session(sessionId), JSON.stringify(stored));
  });

  it('renders the learning report, concept levels and targeted revision action', () => {
    render(
      <MemoryRouter initialEntries={[`/results/${sessionId}`]}>
        <Routes>
          <Route path="/results/:sessionId" element={<ResultsPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Normalization' })).toBeInTheDocument();
    expect(screen.getByText(/partial dependency needs another pass/i)).toBeInTheDocument();
    expect(screen.getByText('Strong concepts')).toBeInTheDocument();
    expect(screen.getByText('Weak concepts to revise')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start targeted revision/i })).toBeInTheDocument();
    expect(screen.getByText(/Not assessed yet:/i)).toBeInTheDocument();
    expect(screen.getByText(/Another session will cover them/i)).toBeInTheDocument();
  });
});
