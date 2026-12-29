import type { ProtectionClause } from './protectionClauses';

export interface PaymentSplitAdvice {
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH';
  splitLabel: string;
  rationale: string;
}

export function recommendPaymentSplit(params: {
  riskScore: number;
  contradictionCount: number;
  trapScore: number;
}): PaymentSplitAdvice {
  const riskScore = Number.isFinite(params.riskScore) ? params.riskScore : 0;
  const contradictionCount = Math.max(0, params.contradictionCount || 0);
  const trapScore = Number.isFinite(params.trapScore) ? params.trapScore : 0;

  if (riskScore >= 60 || contradictionCount >= 2 || trapScore >= 60) {
    return {
      riskTier: 'HIGH',
      splitLabel: '50% Upfront / 30% Staging / 20% Launch',
      rationale: 'High ambiguity or conflicting requirements detected — lock 50% deposit before sprint 1.',
    };
  }
  if (riskScore >= 30 || contradictionCount >= 1 || trapScore >= 25) {
    return {
      riskTier: 'MEDIUM',
      splitLabel: '40% Upfront / 30% Mid-Sprint / 30% Launch',
      rationale: 'Moderate scope gaps present — tie mid-sprint payment to Phase 1 review.',
    };
  }
  return {
    riskTier: 'LOW',
    splitLabel: '40% Upfront / 60% Final Handover',
    rationale: 'Clear, verified brief with low ambiguity — standard two-milestone schedule.',
  };
}

export function generateSowProposal(params: {
  readiness: number;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  complexity: string;
  scopeHash: string;
  confirmed: Array<{ title: string; value: string }>;
  pending: Array<{ title: string; value: string }>;
  clauses: ProtectionClause[];
  paymentAdvice: PaymentSplitAdvice;
  referenceWebsites?: string;
}): string {
  const {
    readiness,
    estimatedDaysMin,
    estimatedDaysMax,
    complexity,
    scopeHash,
    confirmed,
    pending,
    clauses,
    paymentAdvice,
    referenceWebsites,
  } = params;

  const hashLine = scopeHash ? `Baseline SHA-256: ${scopeHash.slice(0, 16)}` : 'Baseline: Draft';
  const confirmedBlock = confirmed.length
    ? confirmed.map((c, i) => `${i + 1}. ${c.title}: ${c.value}`).join('\n')
    : '1. Core deliverables to be confirmed prior to kickoff.';
  const pendingBlock = pending.length
    ? pending.map((p) => `- ${p.title}: ${p.value}`).join('\n')
    : '- None (100% of scope decisions confirmed).';
  const clauseBlock = clauses.map((cl) => `${cl.title}\n   ${cl.body}`).join('\n\n');

  return [
    'STATEMENT OF WORK (SOW) & PROJECT PROPOSAL',
    'Prepared via BriefReady — Zero-Hallucination Scope',
    '==================================================',
    `Readiness: ${readiness}% | Complexity: ${complexity} | Timeline: ~${estimatedDaysMin}–${estimatedDaysMax} working days`,
    `Recommended Payment Schedule: ${paymentAdvice.splitLabel} (${paymentAdvice.riskTier} RISK)`,
    hashLine,
    '',
    '1. VERIFIED DELIVERABLES (IN-SCOPE)',
    confirmedBlock,
    '',
    '2. OPEN ITEMS (EXCLUDED UNTIL CONFIRMED)',
    pendingBlock,
    referenceWebsites?.trim() ? `\n3. VISUAL REFERENCES\n${referenceWebsites.trim()}` : '',
    '',
    '4. SCOPE & PAYMENT PROTECTION TERMS',
    clauseBlock,
    '',
    '5. CLIENT & DEVELOPER SIGN-OFF',
    'Client Approval: ________________________   Date: ____________',
    'Developer Approval: _____________________   Date: ____________',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}
