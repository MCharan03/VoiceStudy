import { config } from '../config.js';
import { GeminiError } from '../utils/errors.js';

interface GeminiJsonOptions {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  temperature?: number;
  maxOutputTokens?: number;
}

interface GeminiCandidatePart {
  text?: string;
}

interface GeminiApiResponse {
  candidates?: { content?: { parts?: GeminiCandidatePart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string; status?: string; code?: number };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Models that accept `thinkingConfig` without erroring. */
const supportsThinkingConfig = (model: string): boolean => /2\.5|3[-.]/i.test(model);

function extractJson(raw: string): unknown {
  const cleaned = raw
    .replace(/^\uFEFF/, '')
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  try {
    return JSON.parse(candidate);
  } catch {
    throw new GeminiError('Gemini returned a response that was not valid JSON.');
  }
}

/**
 * Calls Gemini with a structured JSON response schema and returns the parsed object.
 * The API key never leaves the server.
 */
export async function geminiJson<T>({
  system,
  prompt,
  schema,
  temperature = 0.35,
  maxOutputTokens = 2048,
}: GeminiJsonOptions): Promise<T> {
  if (!config.geminiApiKey) {
    throw new GeminiError('GEMINI_API_KEY is not configured.');
  }

  const url = `${config.geminiApiBase}/models/${encodeURIComponent(
    config.geminiModel,
  )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

  const generationConfig: Record<string, unknown> = {
    temperature,
    maxOutputTokens,
    responseMimeType: 'application/json',
    responseSchema: schema,
  };

  if (supportsThinkingConfig(config.geminiModel)) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig,
  });

  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(60_000),
      });

      const text = await response.text();

      if (!response.ok) {
        let message = `Gemini request failed with HTTP ${response.status}.`;
        try {
          const parsed = JSON.parse(text) as GeminiApiResponse;
          if (parsed.error?.message) message = parsed.error.message;
        } catch {
          /* keep the generic message */
        }
        throw new GeminiError(message, response.status);
      }

      let payload: GeminiApiResponse;
      try {
        payload = JSON.parse(text) as GeminiApiResponse;
      } catch {
        throw new GeminiError('Gemini returned an unreadable response.');
      }

      if (payload.promptFeedback?.blockReason) {
        throw new GeminiError(
          `Gemini blocked this request (${payload.promptFeedback.blockReason}). Try rephrasing the topic.`,
        );
      }

      const raw = (payload.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text ?? '')
        .join('')
        .trim();

      if (!raw) {
        throw new GeminiError('Gemini returned an empty response.');
      }

      return extractJson(raw) as T;
    } catch (error) {
      lastError = error;
      const retryable =
        error instanceof GeminiError
          ? error.retryable
          : error instanceof Error && error.name === 'TimeoutError';

      if (retryable && attempt === 0) {
        await sleep(900);
        continue;
      }

      throw error instanceof GeminiError
        ? error
        : new GeminiError(
            error instanceof Error ? error.message : 'Gemini request failed unexpectedly.',
          );
    }
  }

  throw lastError instanceof Error ? lastError : new GeminiError('Gemini request failed.');
}
