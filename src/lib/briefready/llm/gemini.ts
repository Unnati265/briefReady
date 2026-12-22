import { GoogleGenAI } from '@google/genai';
import {
  LLM_MAX_OUTPUT_TOKENS,
  LLM_TEMPERATURE,
} from '../config';
import { InvalidLLMOutputError, type LLMProvider } from './provider';
import { SYSTEM_PROMPT, buildUntrustedUserPrompt } from './prompt';

export interface GeminiProviderOptions {
  apiKey: string;
  model: string;
  temperature?: number;
  maxOutputTokens?: number;
}

/**
 * JSON Schema subset supported by Gemini structured output.
 * Kept in sync with `LLMExtractionResponseSchema` (which still validates every
 * response defensively in the pipeline).
 */
const GEMINI_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      maxItems: 40,
      items: {
        type: 'object',
        properties: {
          quote: {
            type: 'string',
            description:
              'Exact character-for-character substring copied from the client message.',
          },
          occurrence: {
            type: 'integer',
            minimum: 1,
            description: '1-based index among exact occurrences of the quote.',
          },
          category: {
            type: 'string',
            enum: [
              'deliverable',
              'feature',
              'design',
              'content',
              'timeline',
              'budget',
              'audience',
              'platform',
              'constraint',
              'other',
            ],
          },
          status: {
            type: 'string',
            enum: ['confirmed', 'unclear'],
          },
        },
        required: ['quote', 'occurrence', 'category', 'status'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
} as const;

/**
 * Google Gemini adapter.
 * Reads no environment variables itself; the pipeline passes the server-side
 * `GEMINI_API_KEY` and configured model in explicitly.
 */
export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini';
  private readonly ai: GoogleGenAI;
  private readonly model: string;
  private readonly temperature: number;
  private readonly maxOutputTokens: number;

  constructor(options: GeminiProviderOptions) {
    this.ai = new GoogleGenAI({ apiKey: options.apiKey });
    this.model = options.model;
    this.temperature = options.temperature ?? LLM_TEMPERATURE;
    this.maxOutputTokens = options.maxOutputTokens ?? LLM_MAX_OUTPUT_TOKENS;
  }

  async extract(maskedText: string, signal: AbortSignal): Promise<unknown> {
    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: buildUntrustedUserPrompt(maskedText),
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: this.temperature,
        maxOutputTokens: this.maxOutputTokens,
        responseMimeType: 'application/json',
        responseJsonSchema: GEMINI_RESPONSE_JSON_SCHEMA,
        abortSignal: signal,
      },
    });

    const text = response.text;
    if (typeof text !== 'string' || text.trim().length === 0) {
      throw new InvalidLLMOutputError('Gemini returned an empty response.');
    }

    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new InvalidLLMOutputError('Gemini returned malformed JSON.');
    }
  }
}
