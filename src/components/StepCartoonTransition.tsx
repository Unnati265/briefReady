'use client';

import { BaymaxCharacter } from '@/components/BaymaxCharacter';

interface StepCartoonTransitionProps {
  fromIdx: number;
  toIdx: number;
  targetHref: string | null;
}

const STEP_LABELS: Record<string, string> = {
  '/paste': '01 • PASTE & PII',
  '/verify': '02 • VERIFY & TRACE',
  '/brief': '03 • BRIEF & Qs',
  '/export': '04 • CLIENT REPLY',
};

export function StepCartoonTransition({
  fromIdx,
  toIdx,
  targetHref,
}: StepCartoonTransitionProps) {
  if (!targetHref) return null;

  const isForward = toIdx >= fromIdx;
  const label = STEP_LABELS[targetHref] ?? 'BRIEFREADY';

  return (
    <div className="step-cartoon-overlay" role="status" aria-live="polite">
      <div className={`bot-sneak-wrap ${isForward ? 'is-fwd' : 'is-back'}`}>
        <BaymaxCharacter variant="peeking" className="bot-wink-svg" />
        <span className="bot-sweep-pill mono">{label}</span>
      </div>
    </div>
  );
}
