import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { aiEnabled, config } from './config.js';
import { errorHandler } from './middleware/errorHandler.js';
import { sessionRouter } from './routes/session.js';

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(here, '../../dist');

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '256kb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    engine: aiEnabled() ? 'gemini' : 'demo',
    demoMode: !aiEnabled(),
    model: aiEnabled() ? config.geminiModel : null,
    message: aiEnabled()
      ? `Gemini (${config.geminiModel}) is configured for evaluations.`
      : 'DEMO MODE: no GEMINI_API_KEY configured. Sample questions and rule-based evaluations are clearly labelled.',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/session', sessionRouter);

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

app.listen(config.port, '127.0.0.1', () => {
  const mode = aiEnabled() ? `Gemini (${config.geminiModel})` : 'DEMO MODE (no GEMINI_API_KEY)';
  console.log(`[voicestudy] API listening on http://127.0.0.1:${config.port}`);
  console.log(`[voicestudy] Assessment engine: ${mode}`);
  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    console.log(`[voicestudy] Serving built frontend from ${distDir}`);
  }
});
