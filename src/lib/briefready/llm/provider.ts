/**
 * Provider abstraction for LLM extraction.
 * One adapter is implemented in P4 (Google Gemini).
 */
export interface LLMProvider {
  readonly name: string;
  extract(maskedText: string, signal: AbortSignal): Promise<unknown>;
}
