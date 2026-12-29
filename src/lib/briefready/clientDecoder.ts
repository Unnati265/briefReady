export interface ClientPersonaPlaybook {
  persona: string;
  badgeTone: 'conf' | 'unc' | 'miss';
  tactics: string[];
}

export function decodeClientPersona(rawText: string): ClientPersonaPlaybook {
  const text = (rawText || '').trim();
  if (!text) {
    return {
      persona: 'AWAITING INPUT',
      badgeTone: 'unc',
      tactics: ['Paste a client message to generate a tailored communication playbook.'],
    };
  }

  if (/\b(bhai|yaar|mast|jaldi|sasta|karna|chahiye|banao|fatafat)\b/i.test(text)) {
    return {
      persona: 'CASUAL / HINGLISH FOUNDER',
      badgeTone: 'unc',
      tactics: [
        'Keep replies short (3–4 lines max) with 1-tap A/B/C choices instead of long PDFs.',
        'Anchor expectations early: show exact delivery days and lock 50% deposit before kickoff.',
        'Avoid technical jargon — use plain outcomes ("customers pay via UPI/card").',
      ],
    };
  }

  if (/\b(48\s*hours?|2\s*days?|by\s+friday|asap|urgent|this\s+week)\b/i.test(text)) {
    return {
      persona: 'RUSHED / DEADLINE-DRIVEN',
      badgeTone: 'miss',
      tactics: [
        'Lead with a Phase 1 MVP option that hits their deadline, and move extras to Phase 2.',
        'State clearly that timeline starts only after assets, copy, and credentials arrive.',
        'Require fast A/B/C sign-off within 24 hours to hold the launch slot.',
      ],
    };
  }

  const structuredHits = (
    text.match(/\b(budget|timeline|audience|goal|integration|deliverable)\b/gi) ?? []
  ).length;
  if ((text.length > 260 && structuredHits >= 1) || structuredHits >= 3) {
    return {
      persona: 'STRUCTURED / DETAIL-ORIENTED',
      badgeTone: 'conf',
      tactics: [
        'Share the Dev Spec view and milestone breakdown — they appreciate technical clarity.',
        'Lock revision caps (2 rounds) and third-party API billing in the SOW upfront.',
        'Use the SHA-256 baseline freeze so both sides share one source of truth.',
      ],
    };
  }

  return {
    persona: 'EXPLORATORY / EARLY-STAGE',
    badgeTone: 'unc',
    tactics: [
      'Send 3–5 visual A/B/C questions so they don’t feel overwhelmed.',
      'Deconstruct any reference website they shared into concrete checkboxes.',
      'Confirm whether they already have domain, hosting, and brand photos.',
    ],
  };
}
