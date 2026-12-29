export type WireframeKind =
  | 'hero'
  | 'auth'
  | 'catalog'
  | 'cart'
  | 'booking'
  | 'admin'
  | 'chatbot'
  | 'contact';

export interface WireframeBlock {
  id: string;
  kind: WireframeKind;
  label: string;
  detail: string;
  status: 'CONFIRMED' | 'PENDING';
  sourceProof: string;
}

const BLOCK_RULES: Array<{
  kind: WireframeKind;
  pattern: RegExp;
  label: string;
  detail: string;
}> = [
  {
    kind: 'auth',
    pattern: /\b(login|auth|sign\s*up|account|otp|profile)\b/i,
    label: 'User Auth & Profile Bar',
    detail: 'Sign in / OTP / account menu in top navigation',
  },
  {
    kind: 'catalog',
    pattern: /\b(product|catalog|browse|store|shop|e-?commerce|menu|items)\b/i,
    label: 'Product / Service Grid',
    detail: '3-column scannable cards with search & category filters',
  },
  {
    kind: 'cart',
    pattern: /\b(cart|checkout|payment|pay\s+online|razorpay|stripe|paypal|upi)\b/i,
    label: 'Cart & Online Checkout',
    detail: 'Slide-out cart summary + verified payment gateway trigger',
  },
  {
    kind: 'booking',
    pattern: /\b(booking|appointment|schedule|slot|calendar|reservation)\b/i,
    label: 'Date & Time-Slot Picker',
    detail: 'Timezone-safe availability calendar & instant confirmation',
  },
  {
    kind: 'admin',
    pattern: /\b(admin\s*panel|admin\s*dashboard|dashboard|manage\s+orders|cms)\b/i,
    label: 'Admin Control Dashboard',
    detail: 'Protected back-office table for orders, content & status',
  },
  {
    kind: 'chatbot',
    pattern: /\b(chatbot|ai\s+agent|assistant|live\s+chat|support\s+bot)\b/i,
    label: 'Floating AI Chat Widget',
    detail: 'Bottom-right assistant bubble with human-handoff fallback',
  },
  {
    kind: 'contact',
    pattern: /\b(contact|inquiry|lead\s+form|whatsapp|quote\s+form)\b/i,
    label: 'Lead / Inquiry Form',
    detail: 'Fast contact capture & WhatsApp CTA block',
  },
];

export function buildWireframeBlocks(params: {
  confirmed: Array<{ title: string; value: string }>;
  pending: Array<{ title: string; value: string }>;
  rawText: string;
}): WireframeBlock[] {
  const { confirmed, pending, rawText } = params;
  const confirmedText = confirmed.map((c) => `${c.title} ${c.value}`).join(' | ');
  const pendingText = pending.map((p) => `${p.title} ${p.value}`).join(' | ');

  const blocks: WireframeBlock[] = [
    {
      id: 'wf-hero',
      kind: 'hero',
      label: 'Hero & Primary CTA',
      detail: 'Core value proposition + main call-to-action above the fold',
      status: 'CONFIRMED',
      sourceProof: confirmed[0]
        ? `${confirmed[0].title}: ${confirmed[0].value}`
        : rawText.trim().slice(0, 90) || 'Core brief objective',
    },
  ];

  for (const rule of BLOCK_RULES) {
    const matchedConfirmed = confirmed.find((c) =>
      rule.pattern.test(`${c.title} ${c.value}`)
    );
    const matchedPending = pending.find((p) =>
      rule.pattern.test(`${p.title} ${p.value}`)
    );

    if (matchedConfirmed) {
      blocks.push({
        id: `wf-${rule.kind}`,
        kind: rule.kind,
        label: rule.label,
        detail: rule.detail,
        status: 'CONFIRMED',
        sourceProof: `${matchedConfirmed.title}: ${matchedConfirmed.value}`,
      });
    } else if (matchedPending) {
      blocks.push({
        id: `wf-${rule.kind}`,
        kind: rule.kind,
        label: `${rule.label} (Awaiting Answer)`,
        detail: rule.detail,
        status: 'PENDING',
        sourceProof: `PENDING: ${matchedPending.title} — ${matchedPending.value}`,
      });
    } else if (rule.pattern.test(rawText) && !rule.pattern.test(pendingText) && !confirmedText) {
      blocks.push({
        id: `wf-${rule.kind}`,
        kind: rule.kind,
        label: rule.label,
        detail: rule.detail,
        status: 'CONFIRMED',
        sourceProof: 'Detected directly in source message',
      });
    }
  }

  // Always surface remaining unconfirmed gaps as dashed amber placeholders
  for (let i = 0; i < pending.length && blocks.length < 8; i++) {
    const p = pending[i];
    const alreadyMapped = BLOCK_RULES.some((r) =>
      r.pattern.test(`${p.title} ${p.value}`)
    );
    if (!alreadyMapped) {
      blocks.push({
        id: `wf-gap-${i}`,
        kind: 'contact',
        label: `Pending: ${p.title}`,
        detail: p.value || 'Awaiting client A/B/C confirmation',
        status: 'PENDING',
        sourceProof: `OPEN DECISION: ${p.title}`,
      });
    }
  }

  return blocks;
}
