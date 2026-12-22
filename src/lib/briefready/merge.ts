import type { ConfirmedItem, UnclearItem } from './schemas';

/**
 * P1 scaffold placeholder for merging verified AI items with deterministic rule items.
 * Implemented in P4.
 */
export function mergeExtractedItems(
  ruleConfirmed: ConfirmedItem[],
  ruleUnclear: UnclearItem[],
  aiConfirmed: ConfirmedItem[],
  aiUnclear: UnclearItem[]
): { confirmed: ConfirmedItem[]; unclear: UnclearItem[] } {
  return {
    confirmed: [...ruleConfirmed, ...aiConfirmed],
    unclear: [...ruleUnclear, ...aiUnclear],
  };
}
