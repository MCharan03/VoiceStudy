import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestServer, type TestServer } from '../test/server.js';
import type { HistoryItem, Question } from '../types.js';

let testServer: TestServer;
let api!: TestServer['api'];

beforeAll(async () => {
  testServer = await startTestServer();
  api = testServer.api;
});

afterAll(async () => {
  await new Promise<void>((resolve) => testServer.server.close(() => resolve()));
});

const studentId = 'api-student-0001';
const sessionId = 'api-session-0001';

const toHistory = (
  question: Question,
  transcript: string,
  evaluation: {
    score: number;
    correctness: HistoryItem['correctness'];
    conceptsUnderstood: string[];
    conceptsMissing: string[];
    misconception: string | null;
    conceptTags: string[];
  },
): HistoryItem => ({
  questionText: question.text,
  transcript,
  score: evaluation.score,
  correctness: evaluation.correctness,
  conceptsUnderstood: evaluation.conceptsUnderstood,
  conceptsMissing: evaluation.conceptsMissing,
  misconception: evaluation.misconception,
  conceptTags: evaluation.conceptTags.length ? evaluation.conceptTags : question.conceptTags,
  difficulty: question.difficulty,
});

describe('VoiceStudy API', () => {
  it('serves health with the demo engine and database mode', async () => {
    const response = await api.get('/api/health').expect(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.demoMode).toBe(true);
    expect(response.body.database).toBe('memory');
  });

  it('rejects malformed requests with field-level errors', async () => {
    const response = await api.post('/api/session/start').send({ subject: 'x' }).expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(response.body.error.details.issues)).toBe(true);
  });

  it('requires a valid profile header for dashboard access', async () => {
    const response = await api.get('/api/learning/dashboard').expect(401);
    expect(response.body.error.code).toBe('STUDENT_ID_REQUIRED');
  });

  it('runs a persisted start → evaluate → mastery → report → dashboard journey', async () => {
    const config = {
      subject: 'Physics',
      topic: 'Projectile motion',
      level: 'undergraduate',
      language: 'en-IN',
      studentId,
      sessionId,
      name: 'Test Student',
    };

    const start = await api.post('/api/session/start').send(config).expect(200);
    const question = start.body.question as Question;
    expect(start.body.sessionId).toBe(sessionId);
    expect(start.body.studentId).toBe(studentId);
    expect(question.text).toContain('Projectile motion');

    const transcript =
      'Projectile motion means the motion of an object thrown into the air when gravity is the only force. It matters because it predicts where a ball lands. For example, a cricket ball follows a curved path.';
    const evaluationResponse = await api
      .post('/api/session/evaluate')
      .send({
        ...config,
        question,
        transcript,
        questionNumber: 1,
        askedQuestionIds: [question.id],
        history: [],
      })
      .expect(200);

    const evaluation = evaluationResponse.body.evaluation;
    expect(evaluation.score).toBeGreaterThan(0);
    expect(evaluation.understandingLevel).toBeTruthy();
    expect(evaluation.reasoningQuality).toBeTruthy();
    expect(evaluation.confidence).toBeGreaterThan(0);
    expect(evaluationResponse.body.nextQuestion.id).not.toBe(question.id);
    expect(Array.isArray(evaluationResponse.body.mastery)).toBe(true);
    expect(evaluationResponse.body.mastery.length).toBeGreaterThan(0);
    expect(['weak', 'developing', 'proficient', 'strong']).toContain(
      evaluationResponse.body.mastery[0].level,
    );

    const history = [toHistory(question, transcript, evaluation)];

    const reportResponse = await api
      .post('/api/session/report')
      .send({ ...config, history })
      .expect(200);

    const report = reportResponse.body.report;
    expect(report.assessmentId).toBeTruthy();
    expect(report.revisionId).toBeTruthy();
    expect(Array.isArray(report.conceptMastery)).toBe(true);
    expect(report.conceptMastery.length).toBeGreaterThan(0);
    expect(report.questionsAnswered).toBe(1);

    const dashboard = await api
      .get('/api/learning/dashboard')
      .set('x-student-id', studentId)
      .expect(200);
    expect(dashboard.body.stats.sessions).toBe(1);
    expect(dashboard.body.stats.assessments).toBe(1);
    expect(dashboard.body.recentSessions[0].overall_score).toBe(report.overallScore);
    expect(dashboard.body.revisions.length).toBeGreaterThan(0);

    const topicId = dashboard.body.recentSessions[0].topic_id;
    const topic = await api
      .get(`/api/learning/topics/${topicId}`)
      .set('x-student-id', studentId)
      .expect(200);
    expect(topic.body.topic.topic).toBe('Projectile motion');
    expect(topic.body.mastery.some((concept: { attempts: number }) => concept.attempts > 0)).toBe(true);

    const detail = await api
      .get(`/api/learning/sessions/${sessionId}`)
      .set('x-student-id', studentId)
      .expect(200);
    expect(detail.body.report.overallScore).toBe(report.overallScore);
    expect(detail.body.attempts[0].transcript).toContain('Projectile motion means');

    const historyResponse = await api
      .get('/api/learning/history')
      .set('x-student-id', studentId)
      .expect(200);
    expect(historyResponse.body.sessions[0].id).toBe(sessionId);
  });

  it('does not leak a session to another student profile', async () => {
    const foreign = await api
      .get(`/api/learning/sessions/${sessionId}`)
      .set('x-student-id', 'other-student-0001');
    expect(foreign.status).toBe(404);
    expect(foreign.body.error.code).toBe('SESSION_NOT_FOUND');

    const evaluate = await api
      .post('/api/session/evaluate')
      .send({
        subject: 'Physics',
        topic: 'Projectile motion',
        level: 'undergraduate',
        language: 'en-IN',
        studentId: 'other-student-0001',
        sessionId,
        question: {
          id: 'foreign-q',
          text: 'What is projectile motion?',
          difficulty: 'easy',
          conceptTags: ['Definition'],
        },
        transcript: 'Projectile motion is the motion of a thrown object.',
        questionNumber: 1,
        history: [],
      });
    expect(evaluate.status).toBe(403);
    expect(evaluate.body.error.code).toBe('FORBIDDEN');
  });

  it('explains with the tutor and grounds the answer in pasted material', async () => {
    const response = await api
      .post('/api/tutor/explain')
      .send({
        subject: 'Biology',
        topic: 'Photosynthesis',
        level: 'school',
        language: 'en-IN',
        question: 'What does photosynthesis convert?',
        materialText:
          'Photosynthesis converts light energy into chemical energy in the chloroplasts of plant cells. It produces glucose and releases oxygen.',
      })
      .expect(200);

    expect(response.body.demoMode).toBe(true);
    expect(response.body.usedMaterial).toBe(true);
    expect(response.body.sourceExcerpt.toLowerCase()).toContain('photosynthesis');
    expect(response.body.answer).toContain('study material');
  });
});
