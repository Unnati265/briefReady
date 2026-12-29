import type { UIBriefLine, UIItem } from './clientStore';

export type ComplexityTier = 'Lean' | 'Standard' | 'Heavy';

export interface ScopeRadarResult {
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  complexity: ComplexityTier;
  factors: Array<{ label: string; deltaDays: number }>;
  warnings: string[];
  tradeoffPrompt: string | null;
}

const FEATURE_WEIGHTS: Array<{ pattern: RegExp; label: string; days: number }> = [
  { pattern: /\b(e-?commerce|online\s+store|payment|stripe|razorpay|checkout|cart)\b/i, label: 'Payments / E-commerce', days: 5 },
  { pattern: /\b(login|auth|user\s+accounts?|sign\s*up|admin\s+panel|dashboard)\b/i, label: 'Auth / Accounts / Admin', days: 3 },
  { pattern: /\b(multiplayer|real-?time|3d\s+game|unreal|steam)\b/i, label: 'Multiplayer / 3D Engine', days: 10 },
  { pattern: /\b(2d\s+game|platformer|unity|godot|puzzle\s+game)\b/i, label: '2D Game Loop', days: 6 },
  { pattern: /\b(chatbot|ai\s+agent|whatsapp\s+bot|automation)\b/i, label: 'AI / Bot Integration', days: 4 },
  { pattern: /\b(blog|cms|booking|order\s+tracking|search)\b/i, label: 'CMS / Booking / Search', days: 3 },
  { pattern: /\b(6\s+or\s+more\s+pages|6\+|multi-page|custom\s+build)\b/i, label: '6+ Pages / Multi-Screen', days: 4 },
  { pattern: /\b(3\s+to\s+5\s+pages|3-5\s+pages|5-page)\b/i, label: '3–5 Core Pages', days: 2 },
  { pattern: /\b(mobile\s+app|ios\s+app|android\s+app|react\s+native|flutter)\b/i, label: 'Mobile App Build', days: 7 },
];

export function computeScopeRadar(
  rawText: string,
  items: UIItem[],
  briefLines: UIBriefLine[]
): ScopeRadarResult {
  const combined = [
    rawText,
    ...items.filter((i) => i.type === 'CONFIRMED').map((i) => i.value),
    ...briefLines.filter((l) => l.tag !== 'UNCLEAR' && l.tag !== 'TO BE CONFIRMED').map((l) => l.value),
  ].join(' | ');

  const factors: Array<{ label: string; deltaDays: number }> = [{ label: 'Base setup & QA', deltaDays: 2 }];
  let totalDays = 2;

  for (const fw of FEATURE_WEIGHTS) {
    if (fw.pattern.test(combined)) {
      factors.push({ label: fw.label, deltaDays: fw.days });
      totalDays += fw.days;
    }
  }

  const estimatedDaysMin = Math.max(2, totalDays);
  const estimatedDaysMax = Math.max(estimatedDaysMin + 2, Math.round(totalDays * 1.35));
  const complexity: ComplexityTier = totalDays >= 12 ? 'Heavy' : totalDays >= 6 ? 'Standard' : 'Lean';

  const warnings: string[] = [];
  const isRush = /\b(48\s*hours?|2\s*days?|3\s*days?|asap|quickly|jaldi|fatafat|within\s+1\s+week)\b/i.test(combined);
  const isHeavyScope = totalDays >= 6;
  const isLowBudget = /(?:[₹]\s*[1-9](?:,\d{3}|\d{2,3})(?![,\d])|\b(?:rs\.?|inr)\s*[1-9](?:,\d{3}|\d{2,3})(?![,\d])|[$]\s*[1-9]\d{1,2}(?![,\d])|\bsasta\b|\bkam\s+budget\b|\bstarter\s*\/\s*lean\b)/i.test(combined);

  if (isRush && isHeavyScope) {
    warnings.push(
      `TIMELINE CLASH: Requested features need ~${estimatedDaysMin}–${estimatedDaysMax} days, which conflicts with a rush deadline.`
    );
  }
  if (isLowBudget && isHeavyScope) {
    warnings.push(
      'BUDGET–SCOPE CLASH: Starter/lean budget selected alongside high-complexity features (payments/auth/mobile/3D).'
    );
  }
  if (/\b1[- ]page\b/i.test(combined) && /\b(blog|login|payment|checkout|admin)\b/i.test(combined)) {
    warnings.push(
      'ARCHITECTURE CLASH: "1-page" scope conflicts with multi-screen features (login / blog / payments).'
    );
  }

  const tradeoffPrompt = warnings.length
    ? `Quick scope check: With ${factors.slice(1).map((f) => f.label).join(', ') || 'these features'}, realistic delivery is ~${estimatedDaysMin}–${estimatedDaysMax} days (${complexity} scope). Should we keep Phase 1 lean to hit your target date, or lock the full ${estimatedDaysMin}–${estimatedDaysMax}-day timeline?`
    : null;

  return {
    estimatedDaysMin,
    estimatedDaysMax,
    complexity,
    factors,
    warnings,
    tradeoffPrompt,
  };
}

export interface OptionImpactPreview {
  label: string;
  tone: 'lean' | 'standard' | 'heavy';
}

export function getOptionImpactPreview(optText: string): OptionImpactPreview | null {
  if (/\b(multiplayer|real-?time|3d|unreal|steam|console)\b/i.test(optText)) {
    return { label: '+10d • Heavy', tone: 'heavy' };
  }
  if (/\b(payment|e-?commerce|cart|custom backend|rag|mobile|ios and android)\b/i.test(optText)) {
    return { label: '+5d • Heavy', tone: 'heavy' };
  }
  if (/\b(6 or more|full custom|auth|cms|booking|offline|crm|erp)\b/i.test(optText)) {
    return { label: '+3d • Standard', tone: 'standard' };
  }
  if (/\b(48 hours|within 1 week|rush)\b/i.test(optText)) {
    return { label: 'Rush Timeline', tone: 'heavy' };
  }
  if (/\b(3 to 5|standard|2 to 4 weeks|b2c|b2b)\b/i.test(optText)) {
    return { label: '+2d • Standard', tone: 'standard' };
  }
  if (/\b(1 landing|static|lean|free|starter|single|offline|no ads)\b/i.test(optText)) {
    return { label: 'Lean Scope', tone: 'lean' };
  }
  return null;
}

/** Deterministic SHA-256 hex digest (Web Crypto with pure-TS fallback for non-HTTPS/Node). */
export async function computeScopeHash(text: string): Promise<string> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic 64-char hex fingerprint if crypto.subtle unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0xdeadbeef;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
}
