import path from 'node:path';
import 'dotenv/config';

const trimOrEmpty = (value: string | undefined): string => (value ?? '').trim();

const parsePort = (value: string | undefined): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed < 65536 ? parsed : 3001;
};

const databasePath = (): string => {
  const raw = trimOrEmpty(process.env.DATABASE_PATH) || 'server/data/voicestudy.db';
  if (raw === ':memory:') return raw;
  return path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
};

export const config = {
  port: parsePort(process.env.PORT),
  databasePath: databasePath(),
  corsOrigin: trimOrEmpty(process.env.CORS_ORIGIN) || '*',
  /** Requests per minute per IP. Set to 0 to disable (tests). */
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE ?? 240) || 0,
  /** Anonymous device profile header is not authentication; see README. */
  trustProxy: trimOrEmpty(process.env.TRUST_PROXY) === '1',
  geminiApiKey: trimOrEmpty(process.env.GEMINI_API_KEY),
  geminiModel: trimOrEmpty(process.env.GEMINI_MODEL) || 'gemini-2.5-flash',
  geminiApiBase:
    trimOrEmpty(process.env.GEMINI_API_BASE) ||
    'https://generativelanguage.googleapis.com/v1beta',
};

/** Number of questions a full assessment aims for before the report is generated. */
export const MAX_QUESTIONS = 6;
export const MAX_MATERIAL_CHARS = 20_000;

export const aiEnabled = (): boolean => config.geminiApiKey.length > 0;
