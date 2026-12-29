export interface ContradictionAlert {
  id: string;
  severity: 'HIGH' | 'MEDIUM';
  category: 'SCOPE_VS_SIMPLICITY' | 'TIMELINE_VS_COMPLEXITY' | 'BUDGET_VS_SCOPE' | 'TECH_CONFLICT';
  title: string;
  quoteA: string;
  quoteB: string;
  explanation: string;
  suggestedQuestion: string;
}

interface RulePair {
  id: string;
  severity: 'HIGH' | 'MEDIUM';
  category: ContradictionAlert['category'];
  title: string;
  patternA: RegExp;
  patternB: RegExp;
  explanation: string;
  suggestedQuestion: string;
}

const CONTRADICTION_RULES: RulePair[] = [
  {
    id: 'one-page-vs-multi-feature',
    severity: 'HIGH',
    category: 'SCOPE_VS_SIMPLICITY',
    title: 'Single-page / simple request clashes with multi-screen features',
    patternA: /\b(1[- ]?page|one[- ]?page|single[- ]?page|super\s+simple|minimal\s+mvp|basic\s+landing)\b/i,
    patternB: /\b(login|sign\s*up|admin\s+panel|dashboard|order\s+tracking|multi[- ]?vendor|cart|checkout|blog)\b/i,
    explanation:
      'Client asked for a simple/1-page build while also requesting multi-screen flows (accounts, admin, or checkout).',
    suggestedQuestion:
      'Should we build a true 1-page MVP first, or a full multi-screen app with accounts & admin?',
  },
  {
    id: 'rush-vs-heavy-scope',
    severity: 'HIGH',
    category: 'TIMELINE_VS_COMPLEXITY',
    title: 'Rush deadline clashes with heavy feature scope',
    patternA: /\b(48\s*hours?|2\s*days?|3\s*days?|by\s+friday|this\s+week|within\s+a\s+week|asap|jaldi|fatafat|urgent)\b/i,
    patternB: /\b(e-?commerce|online\s+store|payment|stripe|razorpay|admin\s+panel|mobile\s+app|ios|android|ai\s+chatbot|3d|multiplayer)\b/i,
    explanation:
      'Requested deadline is under a week, but full e-commerce/auth/mobile/AI features require staged delivery.',
    suggestedQuestion:
      'To hit your urgent date, should we launch a lean Phase 1 first and ship advanced features in Phase 2?',
  },
  {
    id: 'low-budget-vs-heavy-scope',
    severity: 'HIGH',
    category: 'BUDGET_VS_SCOPE',
    title: 'Tight/low budget clashes with custom high-effort features',
    patternA: /\b(?:tight\s+budget|low\s+budget|cheap|sasta|kam\s+budget|minimal\s+cost|starter\s+budget)\b|(?:[₹]\s*[1-9](?:,\d{3}|\d{2,3})(?![,\d])|[$]\s*[1-9]\d{1,2}(?![,\d]))/i,
    patternB: /\b(custom\s+backend|e-?commerce|payment|admin\s+dashboard|ios\s+and\s+android|mobile\s+app|ai\s+agent|chatbot|multiplayer)\b/i,
    explanation:
      'Budget expectation aligns with a starter site, while requested features require custom backend or app engineering.',
    suggestedQuestion:
      'Would you like to prioritize 2–3 core features for your current budget, or expand budget for the full scope?',
  },
  {
    id: 'static-vs-dynamic',
    severity: 'MEDIUM',
    category: 'TECH_CONFLICT',
    title: 'Static / no-backend preference clashes with dynamic data features',
    patternA: /\b(no\s+backend|static\s+only|just\s+frontend|no\s+database|brochure\s+site)\b/i,
    patternB: /\b(user\s+accounts?|login|database|live\s+chat|booking|order\s+tracking|cms|admin\s+panel)\b/i,
    explanation:
      'Client mentioned a static/no-backend site, yet requested dynamic features that require server/database state.',
    suggestedQuestion:
      'Can we use a lightweight backend/managed service for logins and orders, or keep it purely static?',
  },
];

/**
 * Extracts the exact sentence/clause containing a regex match so every alert
 * is backed by verbatim source quotes (zero hallucination).
 */
function extractContainingClause(rawText: string, pattern: RegExp): string | null {
  const clauses = rawText
    .split(/(?<=[.!?\n])\s+|\s*\|\s*|\s*;\s*/)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    if (pattern.test(clause)) {
      return clause.length > 140 ? `${clause.slice(0, 137)}...` : clause;
    }
  }
  const m = rawText.match(pattern);
  if (!m || m.index === undefined) return null;
  const start = Math.max(0, m.index - 28);
  const end = Math.min(rawText.length, m.index + m[0].length + 42);
  return rawText.slice(start, end).trim();
}

function hasNonNegatedMatch(text: string, pattern: RegExp): boolean {
  const m = text.match(pattern);
  if (!m || m.index === undefined) return false;
  const prefix = text.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
  if (/\b(no|not|don't|dont|without|skip|exclude|never)\s+$/.test(prefix)) {
    return false;
  }
  return true;
}

export function detectContradictions(rawText: string): ContradictionAlert[] {
  const clean = (rawText || '').trim();
  if (!clean) return [];

  const alerts: ContradictionAlert[] = [];
  for (const rule of CONTRADICTION_RULES) {
    if (rule.patternA.test(clean) && hasNonNegatedMatch(clean, rule.patternB)) {
      const quoteA = extractContainingClause(clean, rule.patternA);
      const quoteB = extractContainingClause(clean, rule.patternB);
      if (quoteA && quoteB) {
        alerts.push({
          id: rule.id,
          severity: rule.severity,
          category: rule.category,
          title: rule.title,
          quoteA,
          quoteB,
          explanation: rule.explanation,
          suggestedQuestion: rule.suggestedQuestion,
        });
      }
    }
  }
  return alerts;
}
