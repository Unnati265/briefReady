/**
 * Provider abstraction for LLM extraction.
 * One adapter is implemented in P4 (Google Gemini).
 */
export interface LLMProvider {
  readonly name: string;
  extract(maskedText: string, signal: AbortSignal): Promise<unknown>;
}

/**
 * Thrown when a provider receives a response that is not parseable structured
 * output. The pipeline treats this as `invalid_output` and may retry once.
 */
export class InvalidLLMOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidLLMOutputError';
  }
}
