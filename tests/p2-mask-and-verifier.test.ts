import { describe, expect, it } from 'vitest';
import { maskPII } from '@/lib/briefready/mask';
import {
  detectClauseDowngrade,
  locateQuote,
  verifyAndDowngradeEvidence,
  verifyEvidence,
  verifyLLMItems,
} from '@/lib/briefready/verifier';

describe('P2 PII masking (maskPII)', () => {
  it('masks emails, +91 and formatted phones, Aadhaar, PAN, UPI, and long IDs with length-preserving bullets', () => {
    const input =
      'Email baker@example.com, call +91 98765 43210 or (555) 123-4567, UPI rahul@okaxis, PAN ABCDE1234F, Aadhaar 1234 5678 9012, Ref 12345678901.';
    const { masked, spans } = maskPII(input);

    expect(masked.length).toBe(input.length);
    expect(masked).not.toContain('baker@example.com');
    expect(masked).not.toContain('98765 43210');
    expect(masked).not.toContain('123-4567');
    expect(masked).not.toContain('rahul@okaxis');
    expect(masked).not.toContain('ABCDE1234F');
    expect(masked).not.toContain('1234 5678 9012');
    expect(masked).not.toContain('12345678901');

    expect(spans.map((s) => s.type)).toEqual([
      'email',
      'phone',
      'phone',
      'upi',
      'pan',
      'aadhaar',
      'id',
    ]);

    for (const span of spans) {
      expect(masked.slice(span.start, span.end)).toBe(
        '\u2022'.repeat(span.end - span.start)
      );
    }

    // Sentence-ending 10-digit phone is also masked
    const trailing = maskPII('Call 9876543210.');
    expect(trailing.spans).toHaveLength(1);
    expect(trailing.masked).toBe('Call ••••••••••.');
  });

  it('is idempotent and preserves exact UTF-16 offsets around emojis and newlines', () => {
    const input = '🚀 Hi!\nCall +91-9876543210\nBuild a modern website.';
    const first = maskPII(input);
    const second = maskPII(first.masked);

    expect(first.masked.length).toBe(input.length);
    expect(second.masked).toBe(first.masked);
    expect(second.spans).toEqual([]);

    const websiteStart = first.masked.indexOf('website');
    expect(input.slice(websiteStart, websiteStart + 'website'.length)).toBe('website');
  });

  it('does NOT mask dates, prices, budget ranges, quantities, or durations', () => {
    const input =
      'Budget is $5,000 or ₹50,000 - ₹1,00,000 (around 50000-100000). Launch on 2026-12-22 or 22/12/2026 (20261222). Need 5 pages, 100 products, within 2 weeks or 48 hours.';
    const { masked, spans } = maskPII(input);

    expect(spans).toEqual([]);
    expect(masked).toBe(input);
  });
});

describe('P2 exact-substring verifier (verifyEvidence & locateQuote)', () => {
  const sample = 'Build a modern website for “Bakery”\nPlease add a website menu.';

  it('1: accepts exact quote with valid UTF-16 offsets', () => {
    const start = sample.indexOf('modern');
    const end = start + 'modern'.length;
    expect(verifyEvidence(sample, { quote: 'modern', start, end })).toEqual({
      ok: true,
    });
  });

  it('2-5: rejects fabricated, 1-char-changed, case-changed, and curly-vs-straight quotes', () => {
    expect(locateQuote(sample, 'mobile app')).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
    });
    expect(locateQuote(sample, 'modren')).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
    });
    expect(locateQuote(sample, 'Modern')).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
    });
    expect(locateQuote(sample, '"Bakery"')).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
    });
  });

  it('6-9: rejects negative offsets, end past length, start >= end, and offsets pointing elsewhere', () => {
    expect(verifyEvidence(sample, { quote: 'Build', start: -1, end: 4 })).toEqual({
      ok: false,
      reason: 'BAD_OFFSETS',
    });
    expect(
      verifyEvidence(sample, { quote: 'Build', start: 0, end: sample.length + 1 })
    ).toEqual({ ok: false, reason: 'BAD_OFFSETS' });
    expect(verifyEvidence(sample, { quote: 'Build', start: 5, end: 5 })).toEqual({
      ok: false,
      reason: 'BAD_OFFSETS',
    });
    expect(verifyEvidence(sample, { quote: 'modern', start: 0, end: 6 })).toEqual({
      ok: false,
      reason: 'BAD_OFFSETS',
    });
  });

  it('10-11: handles repeated phrases with valid and invalid 1-based occurrence', () => {
    const first = locateQuote(sample, 'website', 1);
    const second = locateQuote(sample, 'website', 2);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(first.evidence.start).toBeLessThan(second.evidence.start);
      expect(sample.slice(first.evidence.start, first.evidence.end)).toBe('website');
      expect(sample.slice(second.evidence.start, second.evidence.end)).toBe('website');
    }

    expect(locateQuote(sample, 'website')).toEqual({
      ok: false,
      reason: 'AMBIGUOUS',
    });
    expect(locateQuote(sample, 'website', 3)).toEqual({
      ok: false,
      reason: 'AMBIGUOUS',
    });
  });

  it('12: rejects partial-word matches ("art" in "start") and skips partial match when whole word exists', () => {
    expect(locateQuote('start today', 'art')).toEqual({
      ok: false,
      reason: 'PARTIAL_WORD',
    });
    const mixed = locateQuote('start an art portfolio', 'art');
    expect(mixed.ok).toBe(true);
    if (mixed.ok) {
      expect(mixed.evidence.start).toBe(9);
      expect(mixed.evidence.end).toBe(12);
    }
  });

  it('13-14: preserves exact UTF-16 offsets after surrogate-pair emojis and newlines', () => {
    const text = '🔥🎉\nNeed a website\nquickly!';
    const located = locateQuote(text, 'website');
    expect(located.ok).toBe(true);
    if (located.ok) {
      expect(text.slice(located.evidence.start, located.evidence.end)).toBe('website');
    }
    // Splitting inside a surrogate pair must fail BAD_OFFSETS
    expect(verifyEvidence(text, { quote: text.slice(1, 2), start: 1, end: 2 })).toEqual({
      ok: false,
      reason: 'BAD_OFFSETS',
    });
  });

  it('rejects empty, whitespace-only, punctuation-only, and masked-only quotes', () => {
    expect(locateQuote('Hello...', '')).toEqual({ ok: false, reason: 'EMPTY' });
    expect(locateQuote('Hello   world', '   ')).toEqual({ ok: false, reason: 'EMPTY' });
    expect(locateQuote('Hello...', '...')).toEqual({ ok: false, reason: 'EMPTY' });
    expect(locateQuote('Call ••••••••••', '••••••••••')).toEqual({
      ok: false,
      reason: 'MASKED_ONLY',
    });
  });
});

describe('P2 masked-to-original verification & conservative downgrades', () => {
  it('verifies LLM quotes against masked text and maps exact slices to original text', () => {
    const original = 'Build a website. Reach me at baker@example.com or +91 98765 43210.';
    const { masked } = maskPII(original);

    const result = verifyLLMItems(original, masked, [
      { quote: 'website', occurrence: 1, category: 'deliverable', status: 'confirmed' },
      { quote: 'baker@example.com', occurrence: 1, category: 'other', status: 'confirmed' },
      { quote: '•••••••••••••••••', occurrence: 1, category: 'other', status: 'confirmed' },
      { quote: 'mobile app', occurrence: 1, category: 'deliverable', status: 'confirmed' },
    ]);

    expect(result.proposed).toBe(4);
    expect(result.accepted).toBe(1);
    expect(result.confirmed).toHaveLength(1);
    expect(result.confirmed[0].evidence.quote).toBe('website');
    expect(
      original.slice(
        result.confirmed[0].evidence.start,
        result.confirmed[0].evidence.end
      )
    ).toBe('website');
    expect(result.rejected).toEqual([
      { quote: 'baker@example.com', reason: 'NOT_FOUND' },
      { quote: '•••••••••••••••••', reason: 'MASKED_ONLY' },
      { quote: 'mobile app', reason: 'NOT_FOUND' },
    ]);
  });

  it('25: conservatively downgrades negated and hedged confirmed quotes to unclear, never upgrading unclear', () => {
    const text =
      'Build a website, no login needed. Maybe add a blog, and payment gateway if possible.';

    const websiteLoc = locateQuote(text, 'website');
    const loginLoc = locateQuote(text, 'login');
    const blogLoc = locateQuote(text, 'blog');
    const paymentLoc = locateQuote(text, 'payment gateway');

    expect(websiteLoc.ok && loginLoc.ok && blogLoc.ok && paymentLoc.ok).toBe(true);
    if (!websiteLoc.ok || !loginLoc.ok || !blogLoc.ok || !paymentLoc.ok) return;

    expect(detectClauseDowngrade(text, websiteLoc.evidence.start, websiteLoc.evidence.end)).toBeNull();
    expect(detectClauseDowngrade(text, loginLoc.evidence.start, loginLoc.evidence.end)).toBe('negated');
    expect(detectClauseDowngrade(text, blogLoc.evidence.start, blogLoc.evidence.end)).toBe('hedged');
    expect(detectClauseDowngrade(text, paymentLoc.evidence.start, paymentLoc.evidence.end)).toBe('hedged');

    const downgradedLogin = verifyAndDowngradeEvidence(
      text,
      loginLoc.evidence,
      'feature',
      'confirmed',
      'u-1'
    );
    expect(downgradedLogin.ok).toBe(true);
    if (downgradedLogin.ok) {
      expect(downgradedLogin.kind).toBe('unclear');
      if (downgradedLogin.kind === 'unclear') {
        expect(downgradedLogin.item.reason).toBe('negated');
        expect(downgradedLogin.item.interpretations).toHaveLength(3);
      }
    }

    // Never upgrade an already-unclear item
    const keptUnclear = verifyAndDowngradeEvidence(
      text,
      websiteLoc.evidence,
      'deliverable',
      'unclear',
      'u-2'
    );
    expect(keptUnclear.ok).toBe(true);
    if (keptUnclear.ok) {
      expect(keptUnclear.kind).toBe('unclear');
    }
  });
});
