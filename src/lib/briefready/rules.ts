import type { ConfirmedItem, MissingItem, UnclearItem } from './schemas';

export interface RuleExtractionResult {
  confirmed: ConfirmedItem[];
  unclear: UnclearItem[];
  missing: MissingItem[];
}

/**
 * P1 scaffold placeholder for deterministic extraction rules.
 * Implemented in P3.
 */
export function runDeterministicRules(_maskedText: string, _originalText: string): RuleExtractionResult {
  return { confirmed: [], unclear: [], missing: [] };
}
