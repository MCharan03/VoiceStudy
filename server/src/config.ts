import 'dotenv/config';

const trimOrEmpty = (value: string | undefined): string => (value ?? '').trim();

const parsePort = (value: string | undefined): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed < 65536 ? parsed : 3001;
};

export const config = {
  port: parsePort(process.env.PORT),
  geminiApiKey: trimOrEmpty(process.env.GEMINI_API_KEY),
  geminiModel: trimOrEmpty(process.env.GEMINI_MODEL) || 'gemini-2.5-flash',
  geminiApiBase:
    trimOrEmpty(process.env.GEMINI_API_BASE) ||
    'https://generativelanguage.googleapis.com/v1beta',
};

/** Number of questions a full assessment aims for before the report is generated. */
export const MAX_QUESTIONS = 6;

export const aiEnabled = (): boolean => config.geminiApiKey.length > 0;
