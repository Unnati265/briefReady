import type { MaskedSpan } from './schemas';

export interface MaskResult {
  masked: string;
  spans: MaskedSpan[];
}

/**
 * P1 scaffold placeholder for PII masking.
 * Full length-preserving regex masking is implemented in P2.
 */
export function maskPII(text: string): MaskResult {
  return { masked: text, spans: [] };
}
