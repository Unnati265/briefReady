import type { MaskedSpan, MaskedSpanType } from './schemas';

export interface MaskResult {
  masked: string;
  spans: MaskedSpan[];
}

const MASK_CHAR = '\u2022'; // '•' (1 UTF-16 code unit)

interface CandidateSpan {
  start: number;
  end: number;
  type: MaskedSpanType;
  priority: number;
}

const CURRENCY_PREFIX_RE = /(?:[$₹€£¥]|(?:INR|USD|EUR|GBP|CAD|AUD|SGD|Rs\.?))\s*$/i;
const DATE_YYYYMMDD_RE = /^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/;
const DATE_DDMMYYYY_RE = /^(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])(?:19|20)\d{2}$/;

function isPrecededByCurrency(text: string, start: number): boolean {
  const prefix = text.slice(Math.max(0, start - 8), start);
  return CURRENCY_PREFIX_RE.test(prefix);
}

function countDigits(s: string): number {
  let count = 0;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code >= 48 && code <= 57) count++;
  }
  return count;
}

function collectEmailSpans(text: string): CandidateSpan[] {
  const re = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
  const spans: CandidateSpan[] = [];
  for (const m of text.matchAll(re)) {
    if (m.index === undefined) continue;
    spans.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'email',
      priority: 100,
    });
  }
  return spans;
}

function collectUpiSpans(text: string): CandidateSpan[] {
  // UPI handles look like name@bank (no dot after @, unlike email domains)
  const re = /(?:^|(?<=[\s(,:"'\[{]))[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,20}(?![.\w-])/g;
  const spans: CandidateSpan[] = [];
  for (const m of text.matchAll(re)) {
    if (m.index === undefined) continue;
    spans.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'upi',
      priority: 95,
    });
  }
  return spans;
}

function collectPanSpans(text: string): CandidateSpan[] {
  // Indian PAN format: 5 uppercase letters, 4 digits, 1 uppercase letter
  const re = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
  const spans: CandidateSpan[] = [];
  for (const m of text.matchAll(re)) {
    if (m.index === undefined) continue;
    spans.push({
      start: m.index,
      end: m.index + m[0].length,
      type: 'pan',
      priority: 90,
    });
  }
  return spans;
}

function collectAadhaarSpans(text: string): CandidateSpan[] {
  // 12-digit numbers in 4-4-4 grouped or contiguous form (avoid currency prefixes)
  const re = /(?<![\d.])(?:\d{4}[\s-]\d{4}[\s-]\d{4}|\d{12})(?![\d.])/g;
  const spans: CandidateSpan[] = [];
  for (const m of text.matchAll(re)) {
    if (m.index === undefined) continue;
    const raw = m[0];
    if (isPrecededByCurrency(text, m.index)) continue;
    // Skip if followed directly by another digit group like a date or range
    const nextChar = text[m.index + raw.length];
    if (nextChar === '-' || nextChar === '/') continue;
    spans.push({
      start: m.index,
      end: m.index + raw.length,
      type: 'aadhaar',
      priority: 85,
    });
  }
  return spans;
}

function collectPhoneSpans(text: string): CandidateSpan[] {
  // Explicit realistic phone shapes only so budgets (10000-50000) and dates (22-12-2026) are not masked:
  // 1. International prefix (+91 98765 43210, +1 (555) 123-4567, +44 20 7946 0958)
  // 2. Parenthesized area code ((555) 123-4567)
  // 3. Standard 3-3-4 grouped phone (987-654-3210, 987 654 3210)
  // 4. Indian 10-digit mobile with optional leading 0 and 5-5 split (09876543210, 98765 43210, 98765-43210, 9876543210)
  const patterns: RegExp[] = [
    /(?<![\w$₹€£¥])\+\d{1,3}(?:[\s.-]?\(?\d{2,5}\)?){1,4}(?:[\s.-]?\d{2,5}){1,3}(?!\d)/g,
    /(?<![\w$₹€£¥])\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g,
    /(?<![\w$₹€£¥./-])\d{3}[\s.-]\d{3}[\s.-]\d{4}(?![\w/-]|\.\d)/g,
    /(?<![\w$₹€£¥./-])(?:0[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}(?![\w/-]|\.\d)/g,
  ];

  const spans: CandidateSpan[] = [];
  for (const re of patterns) {
    for (const m of text.matchAll(re)) {
      if (m.index === undefined) continue;
      const raw = m[0];
      const digits = countDigits(raw);
      if (digits < 8 || digits > 15) continue;
      if (isPrecededByCurrency(text, m.index)) continue;
      // Avoid matching date-like YYYY-MM-DD or DD-MM-YYYY
      if (/^\d{4}[-/]\d{2}[-/]\d{2}$/.test(raw) || /^\d{2}[-/]\d{2}[-/]\d{4}$/.test(raw)) {
        continue;
      }
      spans.push({
        start: m.index,
        end: m.index + raw.length,
        type: 'phone',
        priority: 80,
      });
    }
  }
  return spans;
}

function collectIdSpans(text: string): CandidateSpan[] {
  // Long account / reference digit runs (8+ digits, e.g., bank account, customer ID, order ID)
  // Avoid dates (YYYYMMDD / DDMMYYYY), decimal numbers, and currency-prefixed numbers.
  const re = /(?<!\d|\d\.)\d{8,20}(?!\d|\.\d)/g;
  const spans: CandidateSpan[] = [];
  for (const m of text.matchAll(re)) {
    if (m.index === undefined) continue;
    const raw = m[0];
    if (isPrecededByCurrency(text, m.index)) continue;
    if (DATE_YYYYMMDD_RE.test(raw) || DATE_DDMMYYYY_RE.test(raw)) continue;
    spans.push({
      start: m.index,
      end: m.index + raw.length,
      type: 'id',
      priority: 70,
    });
  }
  return spans;
}

/**
 * Pure, browser-safe, length-preserving, and idempotent PII masker.
 * Replaces each UTF-16 code unit in detected PII spans with `•`, preserving
 * exact UTF-16 character offsets between `masked` and `text`.
 *
 * NOTE: Pattern-based masking cannot reliably detect personal names or street
 * addresses. Never describe masked text as fully anonymized.
 */
export function maskPII(text: string): MaskResult {
  if (!text) {
    return { masked: text, spans: [] };
  }

  const candidates: CandidateSpan[] = [
    ...collectEmailSpans(text),
    ...collectUpiSpans(text),
    ...collectPanSpans(text),
    ...collectAadhaarSpans(text),
    ...collectPhoneSpans(text),
    ...collectIdSpans(text),
  ];

  if (candidates.length === 0) {
    return { masked: text, spans: [] };
  }

  // Sort by highest priority first, then longest span, then earliest start
  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const accepted: CandidateSpan[] = [];
  for (const cand of candidates) {
    const overlaps = accepted.some(
      (existing) => cand.start < existing.end && cand.end > existing.start
    );
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  accepted.sort((a, b) => a.start - b.start);

  let masked = '';
  let cursor = 0;
  const spans: MaskedSpan[] = [];

  for (const span of accepted) {
    masked += text.slice(cursor, span.start);
    masked += MASK_CHAR.repeat(span.end - span.start);
    cursor = span.end;
    spans.push({
      start: span.start,
      end: span.end,
      type: span.type,
    });
  }
  masked += text.slice(cursor);

  return { masked, spans };
}
