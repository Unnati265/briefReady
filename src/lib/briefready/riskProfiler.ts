import type { UIItem, UIQuestion } from './clientStore';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type ReplyTone = 'WARM' | 'FIRM' | 'WHATSAPP';

export interface ClientRiskProfile {
  riskScore: number; // 0..100
  riskLevel: RiskLevel;
  urgency: 'RUSH' | 'NORMAL' | 'FLEXIBLE';
  recommendedTone: ReplyTone;
  signals: string[];
}

export function analyzeClientRisk(
  rawText: string,
  items: UIItem[],
  alarms: string[]
): ClientRiskProfile {
  if (!rawText.trim() || items.length === 0) {
    return {
      riskScore: 0,
      riskLevel: 'LOW',
      urgency: 'NORMAL',
      recommendedTone: 'WARM',
      signals: ['Paste a client message to profile scope-creep risk.'],
    };
  }

  const unclearCount = items.filter((i) => i.type === 'UNCLEAR').length;
  const missingItems = items.filter((i) => i.type === 'MISSING');
  const missingKeys = new Set(missingItems.map((m) => m.key));

  const isRush = /\b(48\s*hours?|2\s*days?|3\s*days?|asap|quickly|jaldi|fatafat|soon|urgent)\b/i.test(rawText);
  const isFlexible = /\b(flexible|no\s+rush|1\+\s*month|next\s+month)\b/i.test(rawText);
  const urgency: ClientRiskProfile['urgency'] = isRush ? 'RUSH' : isFlexible ? 'FLEXIBLE' : 'NORMAL';

  let score = 10;
  const signals: string[] = [];

  if (unclearCount > 0) {
    score += Math.min(30, unclearCount * 10);
    signals.push(`${unclearCount} vague/unbounded word(s) need concrete options`);
  }
  if (missingKeys.has('budget')) {
    score += 18;
    signals.push('No budget stated — price mismatch risk');
  }
  if (missingKeys.has('deadline')) {
    score += 12;
    signals.push('No hard deadline stated');
  }
  if (missingKeys.has('pages') || missingKeys.has('features')) {
    score += 14;
    signals.push('Core scope (pages or features) is still open');
  }
  if (isRush) {
    score += 15;
    signals.push('Rush / urgency wording detected');
  }
  if (alarms.length > 0) {
    score += Math.min(25, alarms.length * 15);
    signals.push(`${alarms.length} hidden-scope / contradiction alarm(s)`);
  }

  const riskScore = Math.max(0, Math.min(100, score));
  const riskLevel: RiskLevel = riskScore >= 65 ? 'HIGH' : riskScore >= 35 ? 'MEDIUM' : 'LOW';
  const recommendedTone: ReplyTone =
    riskLevel === 'HIGH' ? 'FIRM' : urgency === 'RUSH' ? 'WHATSAPP' : 'WARM';

  if (signals.length === 0) {
    signals.push('Clear scope with low ambiguity.');
  }

  return {
    riskScore,
    riskLevel,
    urgency,
    recommendedTone,
    signals,
  };
}

export function formatQuestionsWithTone(
  questions: Array<{ q: string; opts: string[]; num?: number }>,
  tone: ReplyTone
): string {
  const list = questions
    .map((item, i) => {
      const n = item.num ?? i + 1;
      if (tone === 'WHATSAPP') {
        return `${n}) ${item.q}\n${item.opts.join(' / ')}`;
      }
      return `${n}. ${item.q}\n   ${item.opts.join('  |  ')}`;
    })
    .join('\n\n');

  if (tone === 'FIRM') {
    return (
      `Before we lock the timeline and estimate, please confirm these ${questions.length} scope items so there are no surprises later (reply like "1A, 2B"):\n\n` +
      list
    );
  }
  if (tone === 'WHATSAPP') {
    return `Quick ${questions.length} Qs (just reply 1A, 2B etc.):\n\n${list}`;
  }
  return (
    `Hi! Excited to help with your project. Just ${questions.length} quick questions so we get every detail right (you can reply like "1A, 2B"):\n\n` +
    list
  );
}
