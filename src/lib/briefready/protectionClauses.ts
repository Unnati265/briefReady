export interface ProtectionClause {
  id: string;
  title: string;
  body: string;
}

export function buildProtectionClauses(params: {
  openGapCount: number;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  hasPaymentsOrAi: boolean;
}): ProtectionClause[] {
  const { openGapCount, estimatedDaysMin, estimatedDaysMax, hasPaymentsOrAi } = params;

  const clauses: ProtectionClause[] = [
    {
      id: 'clause-revisions',
      title: '1. Revision & Sign-Off Cap',
      body: 'Includes up to 2 consolidated revision rounds on the agreed scope. Additional rounds or post-approval layout changes are billed as a Phase 2 add-on.',
    },
    {
      id: 'clause-timeline',
      title: '2. Honest Timeline Dependency',
      body: `Estimated ${estimatedDaysMin}–${estimatedDaysMax} working days starts only after all ${openGapCount > 0 ? `${openGapCount} open A/B/C gaps, ` : ''}assets, and third-party credentials are confirmed.`,
    },
    {
      id: 'clause-scope-freeze',
      title: '3. Out-of-Scope Protection',
      body: 'Any new feature requested after baseline freeze is logged via Change-Order Diff and scheduled as Phase 2 without delaying Phase 1 launch.',
    },
  ];

  if (hasPaymentsOrAi) {
    clauses.push({
      id: 'clause-third-party',
      title: '4. Third-Party API & Gateway Billing',
      body: 'Payment gateway fees (Stripe/Razorpay), AI token usage, domain, and cloud hosting accounts remain directly owned and billed to the client.',
    });
  }

  return clauses;
}
