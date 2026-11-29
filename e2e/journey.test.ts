import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestServer, type TestServer } from '../server/src/test/server.js';
import type { HistoryItem, Question } from '../server/src/types.js';

let testServer: TestServer;
let api!: TestServer['api'];

beforeAll(async () => {
  testServer = await startTestServer();
  api = testServer.api;
});

afterAll(async () => {
  await new Promise<void>((resolve) => testServer.server.close(() => resolve()));
});

const studentId = 'e2e-student-0001';
const sessionId = 'e2e-session-0001';

const answerFor = (topic: string, index: number): string => {
  const variants = [
    `${topic} means the core idea we studied. It matters because it explains how the topic behaves, and for example a small case shows the effect clearly.`,
    `Think of ${topic} like a simple everyday process: first one step happens, then the next step follows because each depends on the previous one.`,
    `First we identify the key idea, then we apply it to a small case. For example, suppose a student changes one value; because of this, the result changes in a predictable way.`,
    `A common mistake is memorising the definition of ${topic} without understanding why it works. That is wrong because a new problem then looks unfamiliar. Instead, practise applying the rule to a new example.`,
    `${topic} is often confused with a related idea. The key difference is that the related idea covers a different case, whereas this topic applies when the full condition holds.`,
    `A limitation is that the usual answer assumes ideal conditions. In reality, an edge case changes the result because another factor interferes, so check that assumption first.`,
  ];
  return variants[index % variants.length];
};

describe('simulated student journey (end to end)', () => {
  it('assesses, evaluates, updates mastery, reports and starts targeted revision', async () => {
    const start = await api
      .post('/api/session/start')
      .send({
        name: 'E2E Student',
        subject: 'Physics',
        topic: 'Projectile motion',
        level: 'undergraduate',
        language: 'en-IN',
        studentId,
        sessionId,
      })
      .expect(200);

    expect(start.body.demoMode).toBe(true);
    expect(start.body.question).toBeTruthy();

    let question = start.body.question as Question;
    const askedIds = [question.id];
    const history: HistoryItem[] = [];

    for (let index = 0; index < 6; index += 1) {
      const transcript = answerFor('Projectile motion', index);
      const result = await api
        .post('/api/session/evaluate')
        .send({
          subject: 'Physics',
          topic: 'Projectile motion',
          level: 'undergraduate',
          language: 'en-IN',
          studentId,
          sessionId,
          question,
          transcript,
          questionNumber: index + 1,
          askedQuestionIds: askedIds,
          history,
        })
        .expect(200);

      const evaluation = result.body.evaluation;
      expect(evaluation.score).toBeGreaterThanOrEqual(0);
      expect(evaluation.score).toBeLessThanOrEqual(100);
      expect(['correct', 'partially_correct', 'incorrect']).toContain(evaluation.correctness);
      expect(['correct', 'partially_correct', 'incorrect', 'misconception', 'insufficient_information']).toContain(
        evaluation.understandingLevel,
      );

      history.push({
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

      question = result.body.nextQuestion as Question;
      if (!askedIds.includes(question.id)) askedIds.push(question.id);
    }

    const reportResponse = await api
      .post('/api/session/report')
      .send({
        name: 'E2E Student',
        subject: 'Physics',
        topic: 'Projectile motion',
        level: 'undergraduate',
        language: 'en-IN',
        studentId,
        sessionId,
        history,
      })
      .expect(200);

    const report = reportResponse.body.report;
    expect(report.questionsAnswered).toBe(6);
    expect(report.overallScore).toBeGreaterThanOrEqual(0);
    expect(report.assessmentId).toBeTruthy();
    expect(report.revisionId).toBeTruthy();
    expect(report.weakConcepts.length + report.strongConcepts.length).toBeGreaterThan(0);

    const dashboard = await api
      .get('/api/learning/dashboard')
      .set('x-student-id', studentId)
      .expect(200);
    expect(dashboard.body.stats.sessions).toBe(1);
    expect(dashboard.body.stats.assessments).toBe(1);
    expect(dashboard.body.revisions.length).toBe(1);

    const focus =
      report.weakConcepts.length > 0 ? report.weakConcepts.slice(0, 3) : ['Definition'];

    const revision = await api
      .post('/api/session/start')
      .send({
        name: 'E2E Student',
        subject: 'Physics',
        topic: 'Projectile motion',
        level: 'undergraduate',
        language: 'en-IN',
        studentId,
        sessionId: 'e2e-revision-0001',
        focusConcepts: focus,
      })
      .expect(200);

    expect(revision.body.sessionId).toBe('e2e-revision-0001');
    expect(revision.body.question.text).toContain('Projectile motion');

    const afterRevision = await api
      .get('/api/learning/history')
      .set('x-student-id', studentId)
      .expect(200);
    expect(afterRevision.body.sessions.length).toBe(2);
  });
});
