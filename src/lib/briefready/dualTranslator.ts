export interface TranslatedSpec {
  clientText: string;
  devSpec: string;
  stackHints: string[];
}

const SPEC_RULES: Array<{
  pattern: RegExp;
  devSpec: (original: string) => string;
  stackHints: string[];
}> = [
  {
    pattern: /\b(payment|pay\s+online|razorpay|stripe|paypal|checkout|upi|cart)\b/i,
    devSpec: (orig) => `Payment & Cart Flow: ${orig} — implement checkout session, signed webhook verification, and idempotent order state.`,
    stackHints: ['Stripe/Razorpay SDK', 'Webhook Signature Verify', 'Idempotency Key'],
  },
  {
    pattern: /\b(login|auth|account|sign\s*up|otp|admin\s+panel|dashboard|role)\b/i,
    devSpec: (orig) => `Auth & RBAC: ${orig} — session/JWT auth, password/OTP reset, and role-guarded API routes.`,
    stackHints: ['Session/JWT', 'RBAC Middleware', 'Password Reset'],
  },
  {
    pattern: /\b(ai|chatbot|gemini|gpt|llm|rag|voice|transcrib|ocr)\b/i,
    devSpec: (orig) => `AI Pipeline: ${orig} — structured JSON output schema, rate limiting, and deterministic fallback handler.`,
    stackHints: ['Structured JSON', 'Rate Limiter', 'Fallback Handler'],
  },
  {
    pattern: /\b(booking|appointment|schedule|slot|calendar)\b/i,
    devSpec: (orig) => `Scheduling Engine: ${orig} — UTC-normalized slots, atomic DB lock to prevent double-booking.`,
    stackHints: ['UTC Storage', 'Atomic Slot Lock', '24h Cutoff'],
  },
  {
    pattern: /\b(product|catalog|browse|filter|search|order\s+tracking)\b/i,
    devSpec: (orig) => `Catalog & Query API: ${orig} — indexed search/filter endpoints with paginated SSR/CSR listing.`,
    stackHints: ['Indexed Query', 'Pagination', 'Status Endpoint'],
  },
  {
    pattern: /\b(timeline|deadline|launch|days?|weeks?|budget|cost|price)\b/i,
    devSpec: (orig) => `Delivery & SLA Constraint: ${orig} — gated on verified assets, credentials, and Phase 1 freeze.`,
    stackHints: ['Phase 1 Freeze', 'Asset Gate'],
  },
];

export function translateToDevSpec(title: string, value: string): TranslatedSpec {
  const cleanTitle = (title || 'Requirement').trim();
  const cleanVal = (value || '').trim();
  const combined = `${cleanTitle} ${cleanVal}`;

  for (const rule of SPEC_RULES) {
    if (rule.pattern.test(combined)) {
      return {
        clientText: cleanVal || cleanTitle,
        devSpec: rule.devSpec(cleanVal || cleanTitle),
        stackHints: rule.stackHints,
      };
    }
  }

  return {
    clientText: cleanVal || cleanTitle,
    devSpec: `UI / Functional Module (${cleanTitle}): ${cleanVal || 'Implement per verified brief specification with responsive layout and validation.'}`,
    stackHints: ['Responsive UI', 'Input Validation'],
  };
}
