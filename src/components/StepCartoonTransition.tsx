'use client';

import { useEffect, useState } from 'react';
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
  const [winking, setWinking] = useState(false);

  useEffect(() => {
    if (!targetHref) {
      setWinking(false);
      return;
    }
    setWinking(false);
    const t1 = setTimeout(() => setWinking(true), 460);
    const t2 = setTimeout(() => setWinking(false), 960);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [targetHref]);

  if (!targetHref) return null;

  const isForward = toIdx >= fromIdx;
  const label = STEP_LABELS[targetHref] ?? 'BRIEFREADY';

  return (
    <div className="step-cartoon-overlay" role="status" aria-live="polite">
      <div className={`bot-sneak-wrap ${isForward ? 'is-fwd' : 'is-back'}`}>
        <BaymaxCharacter variant="peeking" winking={winking} className="bot-wink-svg" />
        <span className="bot-sweep-pill mono">{label}</span>
      </div>
    </div>
  );
}
