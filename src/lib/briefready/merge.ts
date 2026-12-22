import type { ConfirmedItem, Evidence, UnclearItem } from './schemas';

function spansOverlap(a: Evidence, b: Evidence): boolean {
  return a.start < b.end && a.end > b.start;
}

function sameSpan(a: Evidence, b: Evidence): boolean {
  return a.start === b.start && a.end === b.end;
}

/**
 * True when `outer` fully covers `inner` and is a different (larger) span.
 * Used to let a confirmed phrase containing a vague word stay confirmed while
 * the vague word is also listed as unclear.
 */
function strictlyContains(outer: Evidence, inner: Evidence): boolean {
  return outer.start <= inner.start && outer.end >= inner.end && !sameSpan(outer, inner);
}

function addConfirmed(
  item: ConfirmedItem,
  confirmed: ConfirmedItem[],
  unclear: UnclearItem[]
): void {
  // Deduplicate overlapping confirmed spans; deterministic rule items are added
  // first, so AI confirmed items cannot override existing verified rule spans.
  if (confirmed.some((existing) => spansOverlap(existing.evidence, item.evidence))) {
    return;
  }

  // Unclear wins over confirmed when classifications conflict, except when a
  // confirmed phrase strictly contains an unclear span (e.g. a vague word).
  const conflictsWithUnclear = unclear.some(
    (existing) =>
      spansOverlap(existing.evidence, item.evidence) &&
      !strictlyContains(item.evidence, existing.evidence)
  );
  if (conflictsWithUnclear) {
    return;
  }

  confirmed.push(item);
}

function addUnclear(
  item: UnclearItem,
  confirmed: ConfirmedItem[],
  unclear: UnclearItem[]
): void {
  // Deduplicate overlapping unclear spans; deterministic rule items are added
  // first and carry curated interpretations.
  if (unclear.some((existing) => spansOverlap(existing.evidence, item.evidence))) {
    return;
  }

  for (let i = confirmed.length - 1; i >= 0; i--) {
    const existing = confirmed[i];
    if (!spansOverlap(existing.evidence, item.evidence)) continue;

    if (strictlyContains(existing.evidence, item.evidence)) {
      // Confirmed phrase contains a vague/unclear word: keep both.
      continue;
    }

    // Same span, unclear span containing confirmed, or crossing overlap:
    // conservative classification wins — remove the confirmed item.
    confirmed.splice(i, 1);
  }

  unclear.push(item);
}

/**
 * Merges verified AI items with deterministic rule items:
 * - union of both sources
 * - deduplicates overlapping spans (rule items win over AI duplicates)
 * - unclear wins over confirmed for conflicting spans
 * - a confirmed phrase containing a vague word stays confirmed while the word
 *   is also listed as unclear
 * IDs remain stable so deliverables/questions can still reference them.
 */
export function mergeExtractedItems(
  ruleConfirmed: ConfirmedItem[],
  ruleUnclear: UnclearItem[],
  aiConfirmed: ConfirmedItem[],
  aiUnclear: UnclearItem[]
): { confirmed: ConfirmedItem[]; unclear: UnclearItem[] } {
  const confirmed: ConfirmedItem[] = [];
  const unclear: UnclearItem[] = [];

  for (const item of ruleConfirmed) addConfirmed(item, confirmed, unclear);
  for (const item of ruleUnclear) addUnclear(item, confirmed, unclear);
  for (const item of aiConfirmed) addConfirmed(item, confirmed, unclear);
  for (const item of aiUnclear) addUnclear(item, confirmed, unclear);

  confirmed.sort((a, b) => a.evidence.start - b.evidence.start);
  unclear.sort((a, b) => a.evidence.start - b.evidence.start);

  return { confirmed, unclear };
}
