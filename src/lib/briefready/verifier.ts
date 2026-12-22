import type {
  Category,
  ConfirmedItem,
  Evidence,
  InterpretationOption,
  LLMExtractionItem,
  RejectedQuote,
  RejectionReason,
  UnclearItem,
} from './schemas';

/**
 * IMPORTANT LIMITATION:
 * This verifier proves an exact quote exists verbatim at the reported UTF-16
 * offsets in the source text (`source.slice(start, end) === quote`).
 * It does NOT prove that an item's category, status, or interpretation is
 * semantically correct.
 */

const MASK_CHAR = '\u2022';
const WORD_CHAR_RE = /[\p{L}\p{N}_]/u;
const HAS_ALNUM_RE = /[\p{L}\p{N}]/u;

const NEGATION_RE =
  /\b(?:no|not|never|don't|doesn't|didn't|won't|can't|cannot|without|exclude|excluding|except)\b/i;
const HEDGING_RE =
  /\b(?:maybe|might|possibly|perhaps|probably|hopefully|if possible|or something|not sure|unsure|tbd|to be decided|optional|optionally|nice to have)\b/i;

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function codePointBefore(source: string, index: number): string {
  if (index <= 0) return '';
  const prev = source.charCodeAt(index - 1);
  if (isLowSurrogate(prev) && index >= 2 && isHighSurrogate(source.charCodeAt(index - 2))) {
    return source.slice(index - 2, index);
  }
  return source.slice(index - 1, index);
}

function codePointAt(source: string, index: number): string {
  if (index >= source.length) return '';
  const curr = source.charCodeAt(index);
  if (isHighSurrogate(curr) && index + 1 < source.length && isLowSurrogate(source.charCodeAt(index + 1))) {
    return source.slice(index, index + 2);
  }
  return source.slice(index, index + 1);
}

function isPartialWordBoundary(source: string, start: number, end: number): boolean {
  const quote = source.slice(start, end);
  const firstChar = codePointAt(quote, 0);
  const lastChar = codePointBefore(quote, quote.length);

  if (WORD_CHAR_RE.test(firstChar) && start > 0) {
    const before = codePointBefore(source, start);
    if (WORD_CHAR_RE.test(before)) return true;
  }

  if (WORD_CHAR_RE.test(lastChar) && end < source.length) {
    const after = codePointAt(source, end);
    if (WORD_CHAR_RE.test(after)) return true;
  }

  return false;
}

function classifyEmptyOrMasked(quote: string): RejectionReason | null {
  if (quote.length === 0 || quote.trim().length === 0) {
    return 'EMPTY';
  }
  if (quote.includes(MASK_CHAR)) {
    const strippedMask = quote.split(MASK_CHAR).join('');
    if (!HAS_ALNUM_RE.test(strippedMask)) {
      return 'MASKED_ONLY';
    }
  }
  if (!HAS_ALNUM_RE.test(quote)) {
    return 'EMPTY';
  }
  return null;
}

export interface VerifyEvidenceResult {
  ok: boolean;
  reason?: RejectionReason;
}

/**
 * Verifies that `evidence.quote` exists verbatim at `[start, end)` in `source`,
 * respects UTF-16 code-point boundaries, and is not empty, masked-only, or
 * mid-word.
 */
export function verifyEvidence(
  source: string,
  evidence: Pick<Evidence, 'quote' | 'start' | 'end'>
): VerifyEvidenceResult {
  const { quote, start, end } = evidence;

  if (quote.length === 0 || quote.trim().length === 0) {
    return { ok: false, reason: 'EMPTY' };
  }

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end > source.length ||
    start >= end
  ) {
    return { ok: false, reason: 'BAD_OFFSETS' };
  }

  // Prevent slicing inside a UTF-16 surrogate pair
  if (
    (start > 0 && isLowSurrogate(source.charCodeAt(start))) ||
    (end < source.length && isLowSurrogate(source.charCodeAt(end)))
  ) {
    return { ok: false, reason: 'BAD_OFFSETS' };
  }

  const emptyOrMasked = classifyEmptyOrMasked(quote);
  if (emptyOrMasked) {
    return { ok: false, reason: emptyOrMasked };
  }

  if (source.slice(start, end) !== quote) {
    return {
      ok: false,
      reason: source.includes(quote) ? 'BAD_OFFSETS' : 'NOT_FOUND',
    };
  }

  if (isPartialWordBoundary(source, start, end)) {
    return { ok: false, reason: 'PARTIAL_WORD' };
  }

  return { ok: true };
}

export type LocateQuoteResult =
  | {
      ok: true;
      evidence: Evidence;
    }
  | {
      ok: false;
      reason: RejectionReason;
    };

/**
 * Computes exact UTF-16 offsets for `quote` in `source` (never trusting
 * model-counted offsets). No fuzzy matching, case folding, trimming, or
 * punctuation/quote-mark normalization is performed.
 */
export function locateQuote(
  source: string,
  quote: string,
  occurrence?: number
): LocateQuoteResult {
  const emptyOrMasked = classifyEmptyOrMasked(quote);
  if (emptyOrMasked) {
    return { ok: false, reason: emptyOrMasked };
  }

  const rawMatches: Array<{ start: number; end: number }> = [];
  let searchFrom = 0;
  while (searchFrom <= source.length - quote.length) {
    const idx = source.indexOf(quote, searchFrom);
    if (idx === -1) break;
    rawMatches.push({ start: idx, end: idx + quote.length });
    searchFrom = idx + 1;
  }

  if (rawMatches.length === 0) {
    return { ok: false, reason: 'NOT_FOUND' };
  }

  const boundaryValid = rawMatches.filter(
    (m) => !isPartialWordBoundary(source, m.start, m.end)
  );

  if (boundaryValid.length === 0) {
    return { ok: false, reason: 'PARTIAL_WORD' };
  }

  if (boundaryValid.length === 1) {
    if (occurrence !== undefined && (!Number.isInteger(occurrence) || occurrence !== 1)) {
      return { ok: false, reason: 'AMBIGUOUS' };
    }
    const only = boundaryValid[0];
    return {
      ok: true,
      evidence: {
        quote,
        start: only.start,
        end: only.end,
        source: 'original',
      },
    };
  }

  if (
    occurrence === undefined ||
    !Number.isInteger(occurrence) ||
    occurrence < 1 ||
    occurrence > boundaryValid.length
  ) {
    return { ok: false, reason: 'AMBIGUOUS' };
  }

  const chosen = boundaryValid[occurrence - 1];
  return {
    ok: true,
    evidence: {
      quote,
      start: chosen.start,
      end: chosen.end,
      source: 'original',
    },
  };
}

function getSentenceBounds(source: string, start: number, end: number): { sStart: number; sEnd: number } {
  let sStart = start;
  while (sStart > 0 && !/[.!?\n;]/.test(source[sStart - 1])) {
    sStart--;
  }
  let sEnd = end;
  while (sEnd < source.length && !/[.!?\n;]/.test(source[sEnd])) {
    sEnd++;
  }
  return { sStart, sEnd };
}

function getImmediateClause(source: string, start: number, end: number): string {
  const { sStart, sEnd } = getSentenceBounds(source, start, end);
  let cStart = start;
  while (cStart > sStart && source[cStart - 1] !== ',') {
    cStart--;
  }
  let cEnd = end;
  while (cEnd < sEnd && source[cEnd] !== ',') {
    cEnd++;
  }
  const immediate = source.slice(cStart, cEnd);
  // Split on coordinating contrast words ("but", "however") so negation in an
  // unrelated clause ("no login needed, but build a website") does not leak.
  const segments = immediate.split(/\b(?:but|however)\b/i);
  if (segments.length === 1) return immediate;

  let offset = cStart;
  for (const seg of segments) {
    const segEnd = offset + seg.length;
    if (start >= offset && end <= segEnd) {
      return seg;
    }
    // Account for delimiter length by finding next segment start in immediate
    const nextIdx = immediate.indexOf(seg, offset - cStart) + seg.length;
    const matchAfter = immediate.slice(nextIdx).match(/^\s*\b(?:but|however)\b/i);
    offset = cStart + nextIdx + (matchAfter ? matchAfter[0].length : 0);
  }
  return immediate;
}

function defaultInterpretationsForReason(
  reason: 'negated' | 'hedged',
  quote: string
): [InterpretationOption, InterpretationOption, InterpretationOption] {
  if (reason === 'negated') {
    return [
      { key: 'A', text: `Explicitly exclude "${quote}" from scope` },
      { key: 'B', text: `Include "${quote}" as an optional phase-2 item` },
      { key: 'C', text: `Confirm whether "${quote}" is needed later` },
    ];
  }
  return [
    { key: 'A', text: `Include "${quote}" in initial scope` },
    { key: 'B', text: `Defer "${quote}" to a later phase` },
    { key: 'C', text: `Exclude "${quote}" unless budget/timeline permits` },
  ];
}

/**
 * Checks whether the clause surrounding a quote contains negation or hedging.
 * Downgrade-only: never upgrades an unclear item to confirmed.
 */
export function detectClauseDowngrade(
  source: string,
  start: number,
  end: number
): 'negated' | 'hedged' | null {
  const immediateClause = getImmediateClause(source, start, end);
  if (NEGATION_RE.test(immediateClause)) {
    return 'negated';
  }

  const { sStart, sEnd } = getSentenceBounds(source, start, end);
  // Check immediate clause for hedging, plus leading/trailing sentence-level hedges
  if (HEDGING_RE.test(immediateClause)) {
    return 'hedged';
  }
  const beforeInSentence = source.slice(sStart, start);
  const afterInSentence = source.slice(end, sEnd);
  if (
    /^\s*(?:maybe|perhaps|if possible|possibly|hopefully)\s*,\s*(?:add|build|create|include|make|need|want|we|the|a|an)?\s*$/i.test(
      beforeInSentence
    ) ||
    /^\s*,\s*(?:maybe|if possible|or something|not sure)\s*$/i.test(afterInSentence)
  ) {
    return 'hedged';
  }

  return null;
}

export interface VerifyLLMItemsResult {
  confirmed: ConfirmedItem[];
  unclear: UnclearItem[];
  rejected: RejectedQuote[];
  proposed: number;
  accepted: number;
}

/**
 * Locates each LLM-proposed quote in `maskedText`, maps offsets back to
 * `originalText`, runs `verifyEvidence` against `originalText`, and applies
 * conservative negation/hedging downgrades.
 */
export function verifyLLMItems(
  originalText: string,
  maskedText: string,
  items: LLMExtractionItem[],
  idPrefix = 'ai'
): VerifyLLMItemsResult {
  const confirmed: ConfirmedItem[] = [];
  const unclear: UnclearItem[] = [];
  const rejected: RejectedQuote[] = [];

  for (const item of items) {
    const emptyOrMasked = classifyEmptyOrMasked(item.quote);
    if (emptyOrMasked) {
      rejected.push({ quote: item.quote, reason: emptyOrMasked });
      continue;
    }

    const located = locateQuote(maskedText, item.quote, item.occurrence);
    if (!located.ok) {
      rejected.push({ quote: item.quote, reason: located.reason });
      continue;
    }

    const { start, end } = located.evidence;
    const originalQuote = originalText.slice(start, end);
    const verified = verifyEvidence(originalText, {
      quote: originalQuote,
      start,
      end,
    });

    if (!verified.ok) {
      rejected.push({
        quote: item.quote,
        reason: verified.reason ?? 'NOT_FOUND',
      });
      continue;
    }

    const evidence: Evidence = {
      quote: originalQuote,
      start,
      end,
      source: 'original',
    };

    const downgrade = detectClauseDowngrade(originalText, start, end);
    if (item.status === 'unclear' || downgrade !== null) {
      const reason = downgrade ?? 'vague_term';
      unclear.push({
        id: `${idPrefix}-unc-${unclear.length + 1}`,
        category: item.category,
        evidence,
        reason,
        term: reason === 'vague_term' ? originalQuote : undefined,
        interpretations: defaultInterpretationsForReason(
          downgrade ?? 'hedged',
          originalQuote
        ),
      });
    } else {
      confirmed.push({
        id: `${idPrefix}-conf-${confirmed.length + 1}`,
        category: item.category,
        evidence,
      });
    }
  }

  return {
    confirmed,
    unclear,
    rejected,
    proposed: items.length,
    accepted: confirmed.length + unclear.length,
  };
}

/**
 * Helper to verify a pre-built confirmed/unclear item against `originalText`
 * and downgrade confirmed items when negation or hedging is present.
 */
export function verifyAndDowngradeEvidence(
  originalText: string,
  evidence: Evidence,
  category: Category,
  status: 'confirmed' | 'unclear',
  id: string
):
  | { ok: true; kind: 'confirmed'; item: ConfirmedItem }
  | { ok: true; kind: 'unclear'; item: UnclearItem }
  | { ok: false; reason: RejectionReason } {
  const check = verifyEvidence(originalText, evidence);
  if (!check.ok) {
    return { ok: false, reason: check.reason ?? 'NOT_FOUND' };
  }

  const downgrade = detectClauseDowngrade(originalText, evidence.start, evidence.end);
  if (status === 'unclear' || downgrade !== null) {
    const reason = downgrade ?? 'vague_term';
    return {
      ok: true,
      kind: 'unclear',
      item: {
        id,
        category,
        evidence,
        reason,
        term: reason === 'vague_term' ? evidence.quote : undefined,
        interpretations: defaultInterpretationsForReason(
          downgrade ?? 'hedged',
          evidence.quote
        ),
      },
    };
  }

  return {
    ok: true,
    kind: 'confirmed',
    item: { id, category, evidence },
  };
}
