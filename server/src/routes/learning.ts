import { Router } from 'express';
import {
  ensureStudent,
  getDashboardData,
  getSessionDetail,
  getTopicDetail,
  listSessions,
} from '../db/repository.js';
import { parseBody } from '../middleware/errorHandler.js';
import { profileUpdateSchema, studentIdSchema } from '../schemas.js';
import { AppError } from '../utils/errors.js';

export const learningRouter = Router();

function studentIdFrom(req: { header(name: string): string | undefined }): string {
  const raw = req.header('x-student-id');
  const parsed = studentIdSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(
      'A valid x-student-id header is required for this profile endpoint.',
      401,
      'STUDENT_ID_REQUIRED',
    );
  }
  ensureStudent(parsed.data);
  return parsed.data;
}

learningRouter.get('/dashboard', (req, res, next) => {
  try {
    const studentId = studentIdFrom(req);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(getDashboardData(studentId));
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/history', (req, res, next) => {
  try {
    const studentId = studentIdFrom(req);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ sessions: listSessions(studentId, limit) });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/topics/:topicId', (req, res, next) => {
  try {
    const studentId = studentIdFrom(req);
    const topicId = Number(req.params.topicId);
    if (!Number.isInteger(topicId) || topicId <= 0) {
      throw new AppError('Invalid topic id.', 400, 'INVALID_TOPIC');
    }
    const detail = getTopicDetail(studentId, topicId);
    if (!detail) throw new AppError('Topic not found for this profile.', 404, 'TOPIC_NOT_FOUND');
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(detail);
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/sessions/:sessionId', (req, res, next) => {
  try {
    const studentId = studentIdFrom(req);
    const detail = getSessionDetail(studentId, req.params.sessionId);
    if (!detail) throw new AppError('Session not found for this profile.', 404, 'SESSION_NOT_FOUND');
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(detail);
  } catch (error) {
    next(error);
  }
});

learningRouter.post('/profile', (req, res, next) => {
  try {
    const studentId = studentIdFrom(req);
    const body = parseBody(profileUpdateSchema, req.body);
    res.json({ student: ensureStudent(studentId, body.name) });
  } catch (error) {
    next(error);
  }
});
