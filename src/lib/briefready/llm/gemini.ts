import type { LLMProvider } from './provider';

/**
 * P1 scaffold placeholder for Google Gemini adapter.
 * Implemented in P4 using `@google/genai`.
 */
export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini';

  async extract(_maskedText: string, _signal: AbortSignal): Promise<unknown> {
    throw new Error('GeminiProvider is not implemented until P4.');
  }
}
