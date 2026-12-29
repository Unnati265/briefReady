'use client';

import { useEffect, useState } from 'react';
import { BaymaxCharacter } from '@/components/BaymaxCharacter';

interface StepTransitionDetail {
  fromIdx: number;
  toIdx: number;
  href: string;
}

const STEP_LABELS: Record<string, string> = {
  '/paste': '01 • PASTE & PII',
  '/verify': '02 • VERIFY & TRACE',
  '/brief': '03 • BRIEF & Qs',
  '/export': '04 • CLIENT REPLY',
};

export function triggerStepTransition(detail: StepTransitionDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('briefready:step-transition', { detail }));
}

export function GlobalStepTransition() {
  const [active, setActive] = useState<(StepTransitionDetail & { key: number }) | null>(null);
  const [winking, setWinking] = useState(false);

  useEffect(() => {
    let endTimer: ReturnType<typeof setTimeout> | null = null;
    let winkOnTimer: ReturnType<typeof setTimeout> | null = null;
    let winkOffTimer: ReturnType<typeof setTimeout> | null = null;

    const clearTimers = () => {
      if (endTimer) clearTimeout(endTimer);
      if (winkOnTimer) clearTimeout(winkOnTimer);
      if (winkOffTimer) clearTimeout(winkOffTimer);
    };

    const onTrigger = (ev: Event) => {
      const detail = (ev as CustomEvent<StepTransitionDetail>).detail;
      if (!detail?.href) return;
      clearTimers();
      setWinking(false);
      setActive({ ...detail, key: Date.now() });
      winkOnTimer = setTimeout(() => setWinking(true), 460);
      winkOffTimer = setTimeout(() => setWinking(false), 960);
      endTimer = setTimeout(() => {
        setActive(null);
      }, 1420);
    };

    window.addEventListener('briefready:step-transition', onTrigger);
    return () => {
      clearTimers();
      window.removeEventListener('briefready:step-transition', onTrigger);
    };
  }, []);

  if (!active) return null;

  const isForward = active.toIdx >= active.fromIdx;
  const label = STEP_LABELS[active.href] ?? 'BRIEFREADY';

  return (
    <div key={active.key} className="step-cartoon-overlay" role="status" aria-live="polite">
      <div className={`bot-sneak-wrap ${isForward ? 'is-fwd' : 'is-back'}`}>
        <BaymaxCharacter variant="peeking" winking={winking} className="bot-wink-svg" />
        <span className="bot-sweep-pill mono">{label}</span>
      </div>
    </div>
  );
}
