export interface EdgeCaseGap {
  id: string;
  domain: string;
  title: string;
  whyItMatters: string;
  proposedClause: string;
  severity: 'CRITICAL' | 'RECOMMENDED';
}

interface EdgeCaseRule {
  id: string;
  domain: string;
  trigger: RegExp;
  alreadyCovered: RegExp;
  title: string;
  whyItMatters: string;
  proposedClause: string;
  severity: 'CRITICAL' | 'RECOMMENDED';
}

const EDGE_CASE_RULES: EdgeCaseRule[] = [
  {
    id: 'ec-payment-refunds',
    domain: 'PAYMENTS',
    trigger: /\b(payment|pay\s+online|checkout|stripe|razorpay|upi|e-?commerce|store)\b/i,
    alreadyCovered: /\b(refund|cancellation|chargeback|webhook|failed\s+payment|gst|tax|invoice)\b/i,
    title: 'Failed payments, refunds & tax/GST invoicing not defined',
    whyItMatters: 'Clients assume refunds, retry webhooks, and GST invoices are included automatically.',
    proposedClause: 'Include automated payment webhook verification; refunds & tax invoicing handled via gateway dashboard.',
    severity: 'CRITICAL',
  },
  {
    id: 'ec-auth-roles',
    domain: 'AUTH & ROLES',
    trigger: /\b(login|sign\s*up|account|admin\s+panel|dashboard|user\s+profile)\b/i,
    alreadyCovered: /\b(forgot\s+password|reset\s+password|rbac|role\s+permission|2fa|otp|oauth)\b/i,
    title: 'Password reset, role permissions & account recovery missing',
    whyItMatters: 'Admin vs staff vs customer permissions and password/OTP reset flows add hidden backend scope.',
    proposedClause: 'Two roles only (Customer + Single Admin) with standard email/OTP password reset.',
    severity: 'CRITICAL',
  },
  {
    id: 'ec-ai-guardrails',
    domain: 'AI / CHATBOT',
    trigger: /\b(ai|chatbot|gpt|gemini|llm|agent|assistant|rag)\b/i,
    alreadyCovered: /\b(rate\s+limit|token\s+budget|fallback|human\s+handoff|hallucination|guardrail)\b/i,
    title: 'AI token cost caps, rate limits & human fallback undefined',
    whyItMatters: 'Without rate limits and API key ownership rules, AI bots can spike bills or give off-brand answers.',
    proposedClause: 'Client owns LLM API billing; enforce per-user rate limits and fallback to human support.',
    severity: 'CRITICAL',
  },
  {
    id: 'ec-booking-tz',
    domain: 'BOOKING',
    trigger: /\b(booking|appointment|schedule|slot|calendar|reservation)\b/i,
    alreadyCovered: /\b(timezone|time\s+zone|double[- ]?book|reschedule|no[- ]?show|buffer)\b/i,
    title: 'Timezone handling, double-booking locks & reschedule rules missing',
    whyItMatters: 'Concurrent bookings and timezone mismatches cause live production bugs.',
    proposedClause: 'Single local timezone with atomic slot locking and 24-hour reschedule cutoff.',
    severity: 'RECOMMENDED',
  },
  {
    id: 'ec-hosting-assets',
    domain: 'LAUNCH & ASSETS',
    trigger: /\b(website|web\s*app|store|landing|app|portal|platform)\b/i,
    alreadyCovered: /\b(domain|hosting|vercel|aws|copywriting|product\s+photos|privacy\s+policy|terms)\b/i,
    title: 'Domain, hosting billing & brand content ownership unstated',
    whyItMatters: 'Projects stall at launch when nobody agreed who provides copy, photos, domain, and hosting.',
    proposedClause: 'Client provides domain, hosting account, and final brand copy/images before launch.',
    severity: 'RECOMMENDED',
  },
  {
    id: 'ec-mobile-store',
    domain: 'MOBILE APP',
    trigger: /\b(mobile\s+app|ios|android|app\s+store|play\s+store|flutter|react\s+native)\b/i,
    alreadyCovered: /\b(developer\s+account|apple\s+review|play\s+console|push\s+notification)\b/i,
    title: 'Apple/Google developer accounts & store review timeline unstated',
    whyItMatters: 'App Store & Play Store reviews take 2–7 days and require the client’s own developer accounts.',
    proposedClause: 'Client provides Apple Developer & Google Play Console accounts; store review time excluded from build SLA.',
    severity: 'CRITICAL',
  },
];

export function huntSilentEdgeCases(rawText: string, briefValues: string[]): EdgeCaseGap[] {
  const combined = [rawText, ...briefValues].join(' | ');
  if (!combined.trim()) return [];

  const found: EdgeCaseGap[] = [];
  for (const rule of EDGE_CASE_RULES) {
    if (rule.trigger.test(combined) && !rule.alreadyCovered.test(combined)) {
      found.push({
        id: rule.id,
        domain: rule.domain,
        title: rule.title,
        whyItMatters: rule.whyItMatters,
        proposedClause: rule.proposedClause,
        severity: rule.severity,
      });
    }
  }
  return found;
}
