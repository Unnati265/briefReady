import type { Category, InterpretationOption } from './schemas';

export interface LexiconEntry {
  id: string;
  patterns: RegExp[];
  category: Category;
  interpretations: [InterpretationOption, InterpretationOption, InterpretationOption];
  questionTemplate: string;
}

/**
 * P1 scaffold placeholder for vague-term lexicon.
 * Populated in P3.
 */
export const VAGUE_LEXICON: LexiconEntry[] = [];
