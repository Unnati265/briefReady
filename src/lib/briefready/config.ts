/**
 * Central configuration constants for BriefReady backend.
 */

export const MAX_INPUT_CHARS = 5000;
export const MAX_QUESTIONS = 7;
export const MAX_LLM_ITEMS = 40;
export const LLM_TIMEOUT_MS = 15_000;
export const LLM_MAX_OUTPUT_TOKENS = 2048;
export const LLM_TEMPERATURE = 0.1;
export const DEFAULT_LLM_MODEL = 'gemini-3.5-flash-lite';

export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_REQUESTS = 30;

export function getServerGeminiConfig(): {
  apiKey: string | undefined;
  model: string;
} {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || undefined;
  const model = process.env.LLM_MODEL?.trim() || DEFAULT_LLM_MODEL;
  return { apiKey, model };
}
