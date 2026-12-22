import type { Evidence, RejectionReason } from './schemas';

export interface VerifyEvidenceResult {
  ok: boolean;
  reason?: RejectionReason;
}

/**
 * P1 scaffold placeholder for exact-substring verification.
 * Full verifier (`verifyEvidence`, `locateQuote`, conservative downgrades) is implemented in P2.
 */
export function verifyEvidence(
  source: string,
  evidence: Pick<Evidence, 'quote' | 'start' | 'end'>
): VerifyEvidenceResult {
  const { quote, start, end } = evidence;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > source.length) {
    return { ok: false, reason: 'BAD_OFFSETS' };
  }
  if (quote.length === 0) {
    return { ok: false, reason: 'EMPTY' };
  }
  return source.slice(start, end) === quote
    ? { ok: true }
    : { ok: false, reason: 'NOT_FOUND' };
}
