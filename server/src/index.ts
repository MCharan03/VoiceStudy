import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aiEnabled, config } from './config.js';
import { getDb } from './db/index.js';
import { createApp } from './app.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(here, '../../dist');

// Open (and migrate) the database before accepting traffic so failures are loud.
getDb();

const app = createApp();

app.listen(config.port, '127.0.0.1', () => {
  const mode = aiEnabled() ? `Gemini (${config.geminiModel})` : 'DEMO MODE (no GEMINI_API_KEY)';
  console.log(`[voicestudy] API listening on http://127.0.0.1:${config.port}`);
  console.log(`[voicestudy] Assessment engine: ${mode}`);
  console.log(`[voicestudy] Database: ${config.databasePath}`);
  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    console.log(`[voicestudy] Serving built frontend from ${distDir}`);
  }
});
