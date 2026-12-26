'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { computeReadiness, saveState, type BriefReadyState } from '@/lib/briefready/clientStore';
import { ReadinessMeter3D } from '@/components/ReadinessMeter3D';

interface Props {
  state: BriefReadyState;
  onStateChange?: (next: BriefReadyState) => void;
  nextHref?: string;
  nextLabel?: string;
  children: ReactNode;
}

const TABS = [
  { href: '/paste', num: '1', label: 'Paste & PII' },
  { href: '/verify', num: '2', label: 'Verify & Trace' },
  { href: '/brief', num: '3', label: 'Brief & Qs' },
  { href: '/export', num: '4', label: 'Reply & Export' },
];

export function BriefReadyShell({ state, onStateChange, nextHref, nextLabel = 'NEXT STEP →', children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [showReport, setShowReport] = useState(false);

  const readiness = computeReadiness(state.items);
  const dotColor = readiness >= 75 ? 'var(--green)' : readiness >= 45 ? 'var(--amber)' : 'var(--red)';
  const confirmedCount = state.items.filter((i) => i.type === 'CONFIRMED').length;
  const unclearCount = state.items.filter((i) => i.type === 'UNCLEAR').length;
  const missingCount = state.items.filter((i) => i.type === 'MISSING').length;

  const quoted = state.items.filter((i) => i.quote);
  const verifiedCount = quoted.filter((i) => state.raw.toLowerCase().includes(i.quote.toLowerCase())).length;
  const rate = quoted.length ? Math.round((verifiedCount / quoted.length) * 100) : 100;

  function handleClear() {
    const empty: BriefReadyState = {
      raw: '',
      items: [],
      briefLines: [],
      questions: [],
      alarms: [],
      apiMode: 'empty',
    };
    saveState(empty);
    onStateChange?.(empty);
    router.push('/paste');
  }

  return (
    <div className="app-shell">
      <header className="hud">
        <Link href="/" className="brand">
          <img src="/br-logo.png" alt="BriefReady" style={{ height: 30, width: 'auto', display: 'block' }} />
          <div>
            <div className="brand-title">BRIEFREADY</div>
            <div className="brand-ver">VAGUE REQUEST IN. HONEST BRIEF OUT.</div>
          </div>
        </Link>

        <div className="hud-right">
          <Link href="/" className="btn-line">
            &larr; INTRO
          </Link>
        </div>
      </header>

      <div className="menubar">
        <nav className="nav-tabs">
          {TABS.map((t, idx) => {
            const isActive = pathname === t.href;
            const activeIdx = TABS.findIndex((x) => x.href === pathname);
            const isDone = activeIdx > idx;
            return (
              <Link key={t.href} href={t.href} className={`tab-btn ${isActive ? 'active' : ''}`}>
                <span className={`step-badge ${isActive ? 'on' : isDone ? 'done' : ''}`}>
                  {isDone ? '✓' : t.num}
                </span>
                <span>{t.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="menubar-actions">
          <button className="readiness-btn" type="button" onClick={() => setShowReport(true)}>
            <span className="t-dot" style={{ background: dotColor }} />
            <span>
              READINESS: <strong>{readiness}%</strong>
            </span>
          </button>
          <button className="btn-line" type="button" onClick={() => setShowReport(true)}>
            REPORT
          </button>
          <button className="btn-line" type="button" onClick={handleClear}>
            CLEAR
          </button>
          {nextHref && (
            <Link href={nextHref} className="btn-solid">
              {nextLabel}
            </Link>
          )}
        </div>
      </div>

      <main className="workspace">{children}</main>

      {showReport && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(0,0,0,0.82)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div style={{ maxWidth: 560, width: '100%', background: '#080c0b', border: '1px solid var(--green)', padding: 24 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid var(--line)',
                paddingBottom: 12,
                marginBottom: 16,
              }}
            >
              <div>
                <div className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.12em' }}>
                  SUBSTRING VERIFIER REPORT
                </div>
                <div style={{ fontSize: 18, fontWeight: 300, marginTop: 2 }}>Zero-Hallucination Audit</div>
              </div>
              <button className="btn-line" type="button" onClick={() => setShowReport(false)}>
                CLOSE
              </button>
            </div>
            <div style={{ marginBottom: 16 }}>
              <ReadinessMeter3D
                value={readiness}
                confirmed={confirmedCount}
                unclear={unclearCount}
                missing={missingCount}
                compact
              />
            </div>
            <div className="mono" style={{ fontSize: 12, lineHeight: 1.85, color: '#d2dfdf' }}>
              VERIFICATION MODE : {state.apiMode.toUpperCase()}<br />
              PROPOSED QUOTES   : {quoted.length}<br />
              VERIFIED VERBATIM : {verifiedCount}<br />
              REJECTED QUOTES   : {quoted.length - verifiedCount}<br />
              VERBATIM RATE     : <span style={{ color: 'var(--green)' }}>{rate}%</span><br />
              READINESS SCORE   : {readiness}%<br />
              ACTIVE ALARMS     : {state.alarms.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
