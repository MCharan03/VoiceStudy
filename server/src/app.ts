import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { aiEnabled, config } from './config.js';
import { errorHandler } from './middleware/errorHandler.js';
import { learningRouter } from './routes/learning.js';
import { sessionRouter } from './routes/session.js';
import { tutorRouter } from './routes/tutor.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(here, '../../dist');

/** Small in-memory limiter: enough to blunt accidental request storms in the MVP. */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const rateLimit = (req: Request, res: Response, next: NextFunction): void => {
  if (config.rateLimitPerMinute <= 0) {
    next();
    return;
  }
  const key = req.ip ?? 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  bucket.count += 1;
  if (bucket.count > config.rateLimitPerMinute) {
    res.status(429).json({
      error: {
        message: 'Too many requests. Please wait a minute and try again.',
        code: 'RATE_LIMITED',
      },
    });
    return;
  }
  next();
};

export function createApp(): express.Express {
  const app = express();

  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'microphone=(self)');
    next();
  });
  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((item) => item.trim()),
      allowedHeaders: ['Content-Type', 'x-student-id'],
    }),
  );
  app.use(express.json({ limit: '256kb' }));
  app.use('/api', rateLimit);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      engine: aiEnabled() ? 'gemini' : 'demo',
      demoMode: !aiEnabled(),
      model: aiEnabled() ? config.geminiModel : null,
      message: aiEnabled()
        ? `Gemini (${config.geminiModel}) is configured for evaluations.`
        : 'DEMO MODE: no GEMINI_API_KEY configured. Sample questions and rule-based evaluations are clearly labelled.',
      database: config.databasePath === ':memory:' ? 'memory' : 'sqlite',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/session', sessionRouter);
  app.use('/api/learning', learningRouter);
  app.use('/api/tutor', tutorRouter);

  app.use('/api', (req, res) => {
    res.status(404).json({
      error: { message: `Unknown API route: ${req.method} ${req.originalUrl}`, code: 'NOT_FOUND' },
    });
  });

  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
