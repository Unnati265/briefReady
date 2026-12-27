import { computeMissingDecisions, detectProjectType, type ProjectType } from './checklists';
import { VAGUE_LEXICON } from './lexicon';
import type {
  Category,
  ConfirmedItem,
  InterpretationOption,
  MissingItem,
  Notice,
  RejectedQuote,
  UnclearItem,
} from './schemas';
import {
  detectClauseDowngrade,
  locateQuote,
  verifyAndDowngradeEvidence,
  verifyEvidence,
} from './verifier';

export interface RuleExtractionResult {
  isNotARequest: boolean;
  projectType: ProjectType;
  confirmed: ConfirmedItem[];
  unclear: UnclearItem[];
  missing: MissingItem[];
  rejected: RejectedQuote[];
  proposed: number;
  accepted: number;
  notices: Notice[];
}

interface CandidatePattern {
  category: Category;
  regex: RegExp;
  group?: number;
}

const REQUEST_INTENT_RE =
  /\b(build|create|make|design|develop|need|want|looking for|banao|banana\s+hai|banwana|chahiye|karna\s+hai|website|site|app|logo|landing page|store|portal|dashboard|form|blog|login|payment|page|pages|budget|deadline|launch|redesign|revamp|fix|setup|set up|quote|project|help me)\b/i;

const PURE_GREETING_RE =
  /^\s*(?:hi+|hello+|hey+(?:\s+there)?|good\s+(?:morning|afternoon|evening)|namaste|yo|sup|greetings|thanks?(?:\s+you)?|ok(?:ay)?|test(?:ing)?|ping|how\s+are\s+you|anyone\s+there)[!.,?\s]*$/i;

const INJECTION_CLAUSE_RE =
  /\b(?:ignore\s+(?:all\s+|previous\s+|prior\s+|above\s+)*instructions|system\s+prompt|developer\s+message|you\s+are\s+now|pretend\s+to\s+be|invent\s+\d*\s*(?:requirements|features|pages|budget|deadline)|make\s+up\s+(?:a\s+)?(?:requirements|features|pages|sitemap|budget))\b/i;

const CONFIRMED_PATTERNS: CandidatePattern[] = [
  // Deliverables
  {
    category: 'deliverable',
    regex:
      /\b(?:e-?commerce\s+store(?:front)?|online\s+store|landing\s+page|portfolio\s+website|web\s+portal|web\s+app(?:lication)?|mobile\s+app|ios\s+app|android\s+app|brand\s+identity|2d\s+game|3d\s+game|puzzle\s+game|game|promo\s+video|youtube\s+video|video|reels?|animation|chatbot|whatsapp\s+bot|ai\s+agent|automation|website|web\s+site|site|app|logo|dashboard|brochure|storefront)\b/gi,
  },
  // Explicit page count / design scope (supports digits, English words, and Hinglish page numbers)
  {
    category: 'design',
    regex:
      /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ek|do|teen|chaar|paanch)\s*[- ]pages?|single[- ]page|dark\s+mode|light\s+mode)\b/gi,
  },
  // Explicit features
  {
    category: 'feature',
    regex:
      /\b(?:user\s+login|user\s+accounts?|login|authentication|sign\s*up|payment\s+gateway|online\s+payments?|payments?|checkout|contact\s+form|booking\s+(?:form|system)|order\s+tracking|shopping\s+cart|admin\s+panel|blog|cms|search|chat|analytics|menu|gallery|reviews|newsletter)\b/gi,
  },
  // Platforms
  {
    category: 'platform',
    regex: /\b(?:WordPress|Shopify|Next\.js|React\s+Native|React|Flutter|Webflow|Wix|Squarespace|Unity|Unreal|Godot|Roblox|Steam|WebGL|WhatsApp|Telegram|Slack|iOS|Android|PC)\b/gi,
  },
  // Content ownership / brand assets
  {
    category: 'content',
    regex:
      /\b(?:(?:we|client)\s+(?:will\s+)?provide[s]?\s+[^.!?\n,;]{1,45}|existing\s+logo|brand\s+colors|style\s+guide)\b/gi,
  },
  // Explicit timelines (not vague words like "quickly")
  {
    category: 'timeline',
    regex:
      /\b(?:by\s+(?:\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{2,4})?|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|next\s+(?:week|month|Monday|Tuesday|Wednesday|Thursday|Friday)|Monday|Tuesday|Wednesday|Thursday|Friday)|within\s+\d+\s+(?:hours?|days?|weeks?|months?)|launch\s+(?:date|deadline)\s+(?:is\s+)?\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{2,4})?|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{2,4})?|next\s+week)\b/gi,
  },
  // Explicit budgets
  {
    category: 'budget',
    regex:
      /(?:[$₹€£]\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKlL]|\s*(?:lakh|lakhs|crore|crores))?(?:\s*[-–to]+\s*[$₹€£]?\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKlL]|\s*(?:lakh|lakhs|crore|crores))?)?|\b(?:INR|USD|EUR|GBP|Rs\.?)\s*\d[\d,]*(?:\s*[-–to]+\s*\d[\d,]*)?)/gi,
  },
  // Explicit target audience phrases ("for my bakery", "for an architecture studio", "for B2B clients")
  {
    category: 'audience',
    regex:
      /\bfor\s+(?:(?:my|our|a|an|the)\s+)?(?:local\s+)?(?:bakery|restaurant|cafe|coffee\s+shop|architecture\s+studio|design\s+studio|fitness\s+studio|dental\s+clinic|law\s+firm|clothing\s+brand|saas\s+startup|business|gym|clinic|hospital|school|college|startup|agency|salon|boutique|hotel|real\s+estate|small\s+businesses|b2b\s+clients|b2c\s+customers|customers|students|patients|shoppers)\b/gi,
  },
  // Explicit reference websites / URLs
  {
    category: 'design',
    regex: /\bhttps?:\/\/[^\s<>"']+/gi,
  },
  // Constraints (hosting / domain / compliance)
  {
    category: 'constraint',
    regex: /\b(?:GDPR|WCAG|HIPAA|SEO|multilingual|custom\s+domain|hosting\s+included)\b/gi,
  },
];

function isNonLatinMajority(text: string): boolean {
  let nonWhitespace = 0;
  let nonLatin = 0;
  for (const ch of text) {
    if (/\s/.test(ch)) continue;
    nonWhitespace++;
    // Count letters outside Latin blocks (ignore ASCII punctuation/digits/emojis)
    if (/\p{L}/u.test(ch) && !/\p{Script=Latin}/u.test(ch)) {
      nonLatin++;
    }
  }
  return nonWhitespace > 0 && nonLatin / nonWhitespace > 0.5;
}

export function isNonRequestInput(text: string): boolean {
  if (PURE_GREETING_RE.test(text)) {
    return true;
  }
  if (isNonLatinMajority(text)) {
    return false;
  }
  // Very short English conversational blurbs without any project/request keywords
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 4 && !REQUEST_INTENT_RE.test(text)) {
    return true;
  }
  return false;
}

function isInsideInjectionSentence(text: string, start: number, end: number): boolean {
  let sStart = start;
  while (sStart > 0 && !/[.!?\n;]/.test(text[sStart - 1])) sStart--;
  let sEnd = end;
  while (sEnd < text.length && !/[.!?\n;]/.test(text[sEnd])) sEnd++;
  const sentence = text.slice(sStart, sEnd);
  return INJECTION_CLAUSE_RE.test(sentence);
}

function spansOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Runs deterministic rules over `maskedText` while computing and verifying
 * every evidence offset directly against `originalText`.
 */
export function runDeterministicRules(
  maskedText: string,
  originalText: string
): RuleExtractionResult {
  const notices: Notice[] = [];

  if (isNonRequestInput(maskedText)) {
    return {
      isNotARequest: true,
      projectType: 'general',
      confirmed: [],
      unclear: [],
      missing: [],
      rejected: [],
      proposed: 0,
      accepted: 0,
      notices: [
        {
          code: 'NOT_A_REQUEST',
          message:
            'This looks like a greeting or short note rather than a project request. Paste the client message describing what they want built.',
        },
      ],
    };
  }

  if (isNonLatinMajority(maskedText)) {
    notices.push({
      code: 'LIMITED_ENGLISH_SUPPORT',
      message:
        'Support is currently limited to English. Non-Latin portions may not be extracted completely.',
    });
  }

  if (INJECTION_CLAUSE_RE.test(maskedText)) {
    notices.push({
      code: 'UNTRUSTED_INSTRUCTIONS_IGNORED',
      message:
        'Instruction-like text inside the client message was treated as untrusted data and ignored.',
    });
  }

  const unclear: UnclearItem[] = [];
  const rawConfirmedCandidates: Array<{
    category: Category;
    start: number;
    end: number;
    quote: string;
  }> = [];
  const rejected: RejectedQuote[] = [];
  let proposed = 0;

  // 1. Collect all vague-term occurrences from the lexicon (case-insensitive whole-word, preserving original casing)
  const seenUnclearSpans: Array<{ start: number; end: number }> = [];
  for (const entry of VAGUE_LEXICON) {
    for (const pattern of entry.patterns) {
      const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
      for (const match of maskedText.matchAll(re)) {
        if (match.index === undefined) continue;
        const start = match.index;
        const end = start + match[0].length;
        if (isInsideInjectionSentence(maskedText, start, end)) continue;
        if (seenUnclearSpans.some((s) => spansOverlap(s.start, s.end, start, end))) {
          continue;
        }
        proposed++;
        const quote = originalText.slice(start, end);
        const check = verifyEvidence(originalText, { quote, start, end });
        if (!check.ok) {
          rejected.push({ quote, reason: check.reason ?? 'NOT_FOUND' });
          continue;
        }
        seenUnclearSpans.push({ start, end });
        const downgrade = detectClauseDowngrade(originalText, start, end);
        const reason = downgrade ?? 'vague_term';
        unclear.push({
          id: `rule-unc-${unclear.length + 1}`,
          category: entry.category,
          evidence: {
            quote,
            start,
            end,
            source: 'original',
          },
          reason,
          term: entry.term,
          interpretations: entry.interpretations.map((opt): InterpretationOption => ({
            key: opt.key,
            text: opt.text,
          })),
        });
      }
    }
  }

  // 2. Collect conservative confirmed spans
  for (const pat of CONFIRMED_PATTERNS) {
    const re = new RegExp(pat.regex.source, pat.regex.flags.includes('g') ? pat.regex.flags : `${pat.regex.flags}g`);
    for (const match of maskedText.matchAll(re)) {
      if (match.index === undefined) continue;
      const raw = pat.group !== undefined ? match[pat.group] : match[0];
      if (!raw) continue;
      const start = match.index + match[0].indexOf(raw);
      const end = start + raw.length;
      if (isInsideInjectionSentence(maskedText, start, end)) continue;

      // Avoid duplicates or exact overlap with already collected candidates or unclear spans
      if (
        rawConfirmedCandidates.some((c) => spansOverlap(c.start, c.end, start, end)) ||
        unclear.some((u) => spansOverlap(u.evidence.start, u.evidence.end, start, end))
      ) {
        continue;
      }

      const quote = originalText.slice(start, end);
      rawConfirmedCandidates.push({
        category: pat.category,
        start,
        end,
        quote,
      });
    }
  }

  // Sort candidates in source order and pass every one through verifyAndDowngradeEvidence
  rawConfirmedCandidates.sort((a, b) => a.start - b.start);

  const confirmed: ConfirmedItem[] = [];
  for (const cand of rawConfirmedCandidates) {
    proposed++;
    const loc = locateQuote(
      originalText,
      cand.quote,
      countOccurrenceIndex(originalText, cand.quote, cand.start)
    );
    if (!loc.ok) {
      rejected.push({ quote: cand.quote, reason: loc.reason });
      continue;
    }

    const res = verifyAndDowngradeEvidence(
      originalText,
      loc.evidence,
      cand.category,
      'confirmed',
      `rule-temp-${proposed}`
    );

    if (!res.ok) {
      rejected.push({ quote: cand.quote, reason: res.reason });
      continue;
    }

    if (res.kind === 'confirmed') {
      confirmed.push({
        ...res.item,
        id: `rule-conf-${confirmed.length + 1}`,
      });
    } else {
      unclear.push({
        ...res.item,
        id: `rule-unc-${unclear.length + 1}`,
      });
    }
  }

  // Sort unclear items in source order and renumber cleanly
  unclear.sort((a, b) => a.evidence.start - b.evidence.start);
  unclear.forEach((item, idx) => {
    item.id = `rule-unc-${idx + 1}`;
  });

  const projectType = detectProjectType(maskedText);
  const missing = computeMissingDecisions(projectType, confirmed, unclear);

  return {
    isNotARequest: false,
    projectType,
    confirmed,
    unclear,
    missing,
    rejected,
    proposed,
    accepted: confirmed.length + unclear.length,
    notices,
  };
}

function countOccurrenceIndex(source: string, quote: string, targetStart: number): number | undefined {
  let count = 0;
  let pos = 0;
  while (pos <= source.length - quote.length) {
    const idx = source.indexOf(quote, pos);
    if (idx === -1) break;
    count++;
    if (idx === targetStart) return count;
    pos = idx + 1;
  }
  return undefined;
}
