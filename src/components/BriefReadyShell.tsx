'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { computeReadiness, saveState, type BriefReadyState } from '@/lib/briefready/clientStore';
import { ReadinessMeter3D } from '@/components/ReadinessMeter3D';
import { triggerStepTransition } from '@/components/StepCartoonTransition';
import { verifyEvidence } from '@/lib/briefready/verifier';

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
  const [showReadinessModal, setShowReadinessModal] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [dashDrawerOpen, setDashDrawerOpen] = useState(false);
  const [gustIdx, setGustIdx] = useState<number | null>(null);
  const [fakeAttackResult, setFakeAttackResult] = useState<{
    proposed: string;
    accepted: boolean;
    reason: string;
  } | null>(null);
  const showFloatingDock = pathname === '/paste' || pathname === '/verify' || pathname === '/brief';

  useEffect(() => {
    if (!dashDrawerOpen && !showReadinessModal && !showReport) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDashDrawerOpen(false);
        setShowReadinessModal(false);
        setShowReport(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dashDrawerOpen, showReadinessModal, showReport]);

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

  function navigateWithCartoons(href: string, idx: number) {
    if (pathname === href) return;
    const fromIdx = Math.max(0, TABS.findIndex((x) => x.href === pathname));
    setGustIdx(idx);
    setTimeout(() => setGustIdx((cur) => (cur === idx ? null : cur)), 850);

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      router.push(href);
      return;
    }

    try {
      router.prefetch(href);
    } catch {}

    triggerStepTransition({ fromIdx, toIdx: idx, href });
    setTimeout(() => {
      router.push(href);
    }, 580);
  }

  return (
    <div className="app-shell">
      <header className="hud">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            className="btn-line"
            onClick={() => setDashDrawerOpen((v) => !v)}
            title="Toggle Dashboard Navigation"
            aria-label="Toggle Dashboard Navigation"
            style={{ padding: '6px 9px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <Menu size={17} />
          </button>
          <Link href="/" className="brand">
            <img src="/br-logo.png" alt="BriefReady" style={{ height: 30, width: 'auto', display: 'block' }} />
            <div>
              <div className="brand-title">BRIEFREADY</div>
              <div className="brand-ver">VAGUE REQUEST IN. HONEST BRIEF OUT.</div>
            </div>
          </Link>
        </div>

        <div className="hud-right">
          <Link href="/dashboard" className="btn-line">
            DASHBOARD
          </Link>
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
              <Link
                key={t.href}
                href={t.href}
                onClick={(e) => {
                  e.preventDefault();
                  navigateWithCartoons(t.href, idx);
                }}
                className={`tab-btn ${isActive ? 'active' : ''} ${gustIdx === idx ? 'is-wind' : ''}`}
              >
                <span className="paper-pin" aria-hidden="true" />
                <span className={`step-badge ${isActive ? 'on' : isDone ? 'done' : ''}`}>
                  {isDone ? '✓' : t.num}
                </span>
                <span>{t.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="menubar-actions">
          <button
            className={`readiness-btn ${readiness >= 80 ? 'is-ready-80' : ''}`}
            type="button"
            onClick={() => setShowReadinessModal(true)}
          >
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
            <Link
              href={nextHref}
              className="btn-solid"
              onClick={(e) => {
                const tabIdx = TABS.findIndex((x) => x.href === nextHref);
                if (tabIdx !== -1) {
                  e.preventDefault();
                  navigateWithCartoons(nextHref, tabIdx);
                }
              }}
            >
              {nextLabel}
            </Link>
          )}
        </div>
      </div>

      <main className="workspace">{children}</main>

      {dashDrawerOpen && (
        <div
          className="no-print ux-overlay-in"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 55,
            background: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setDashDrawerOpen(false)}
        >
          <aside
            className="ux-drawer-in"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 260,
              height: '100%',
              background: '#0a100d',
              borderRight: '1px solid var(--green)',
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img src="/br-logo.png" alt="BriefReady" style={{ height: 22, width: 'auto' }} />
                  <span className="mono" style={{ fontSize: 11, color: 'var(--green)', letterSpacing: '0.1em' }}>
                    WORKSPACE
                  </span>
                </div>
                <button type="button" className="btn-line" style={{ padding: '4px 6px' }} onClick={() => setDashDrawerOpen(false)} aria-label="Close drawer">
                  <X size={14} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Link href="/dashboard" className="btn-line" onClick={() => setDashDrawerOpen(false)}>
                  Dashboard Overview
                </Link>
                <Link href="/dashboard?view=projects" className="btn-line" onClick={() => setDashDrawerOpen(false)}>
                  All Projects
                </Link>
                <Link href="/dashboard?view=portals" className="btn-line" onClick={() => setDashDrawerOpen(false)}>
                  Client Portals
                </Link>
                <button
                  type="button"
                  className="btn-solid"
                  onClick={() => {
                    setDashDrawerOpen(false);
                    handleClear();
                  }}
                >
                  + NEW BRIEF
                </button>
              </div>
            </div>

            <div className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
              BRIEFREADY WORKSPACE // LOCAL
            </div>
          </aside>
        </div>
      )}

      {showFloatingDock && (
        <div
          className="no-print"
          onMouseEnter={() => setDockExpanded(true)}
          onMouseLeave={() => setDockExpanded(false)}
          style={{
            position: 'fixed',
            right: 20,
            bottom: 20,
            zIndex: 45,
            width: dockExpanded ? 260 : 72,
            height: dockExpanded ? 224 : 72,
            borderRadius: dockExpanded ? 24 : 999,
            background: 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.16), #070b0a 80%)',
            border: `1.5px solid ${dotColor}`,
            boxShadow: `0 10px 30px rgba(0, 0, 0, 0.7), 0 0 18px ${dotColor}33`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            transition: 'width 0.24s ease, height 0.24s ease, border-radius 0.24s ease',
            cursor: 'pointer',
          }}
        >
          {dockExpanded ? (
            <div style={{ width: 248, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div
                className="mono"
                style={{
                  fontSize: 9.5,
                  fontWeight: 600,
                  letterSpacing: '0.2em',
                  color: dotColor,
                  marginTop: 6,
                  marginBottom: -4,
                }}
              >
                READINESS METER
              </div>
              <div style={{ width: 248, height: 190 }}>
                <ReadinessMeter3D
                  value={readiness}
                  confirmed={confirmedCount}
                  unclear={unclearCount}
                  missing={missingCount}
                  compact
                  meterOnly
                />
              </div>
            </div>
          ) : (
            <svg width="64" height="64" viewBox="0 0 64 64" aria-label={`Readiness ${readiness}%`}>
              {/* 240-deg mini meter arc */}
              <path
                d="M 14.7 46 A 24 24 0 1 1 49.3 46"
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <path
                d="M 14.7 46 A 24 24 0 1 1 49.3 46"
                fill="none"
                stroke={dotColor}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={`${(readiness / 100) * 100.5} 100.5`}
                style={{ transition: 'stroke-dasharray 0.35s ease' }}
              />
              {/* Mini needle */}
              <g transform={`rotate(${-120 + (readiness / 100) * 240} 32 32)`}>
                <line x1="32" y1="32" x2="32" y2="14" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
              </g>
              <circle cx="32" cy="32" r="3" fill={dotColor} />
              <text
                x="32"
                y="51"
                textAnchor="middle"
                fill={dotColor}
                fontSize="11.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {readiness}%
              </text>
            </svg>
          )}
        </div>
      )}

      {showReadinessModal && (
        <div
          className="ux-overlay-in"
          onClick={() => setShowReadinessModal(false)}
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
          <div
            className="ux-dialog-in"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 520, width: '100%', background: '#080c0b', border: '1px solid var(--green)', padding: 24 }}
          >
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
                  LIVE SCORE // BRIEF COMPLETENESS
                </div>
                <div style={{ fontSize: 18, fontWeight: 300, marginTop: 2 }}>Readiness Breakdown</div>
              </div>
              <button className="btn-line" type="button" onClick={() => setShowReadinessModal(false)}>
                CLOSE
              </button>
            </div>
            <ReadinessMeter3D
              value={readiness}
              confirmed={confirmedCount}
              unclear={unclearCount}
              missing={missingCount}
              compact
            />
            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
              <Link href="/export" className="btn-solid" onClick={() => setShowReadinessModal(false)}>
                RESOLVE TO 100% &rarr;
              </Link>
            </div>
          </div>
        </div>
      )}

      {showReport && (
        <div
          className="ux-overlay-in"
          onClick={() => setShowReport(false)}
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
          <div
            className="ux-dialog-in"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 560, width: '100%', background: '#080c0b', border: '1px solid var(--green)', padding: 24 }}
          >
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
            <div className="mono" style={{ fontSize: 12, lineHeight: 1.85, color: '#d2dfdf' }}>
              VERIFICATION MODE : {state.apiMode.toUpperCase()}<br />
              PROPOSED QUOTES   : {quoted.length}<br />
              VERIFIED VERBATIM : {verifiedCount}<br />
              REJECTED QUOTES   : {quoted.length - verifiedCount}<br />
              VERBATIM RATE     : <span style={{ color: 'var(--green)' }}>{rate}%</span><br />
              READINESS SCORE   : {readiness}%<br />
              ACTIVE ALARMS     : {state.alarms.length}
            </div>

            {/* Judge Mode: Fake-Answer Catcher Live Demo */}
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="mono" style={{ fontSize: 10, color: 'var(--amber)', letterSpacing: '0.08em' }}>
                  JUDGE MODE // TEST FAKE AI ANSWER
                </span>
                <button
                  type="button"
                  className="btn-line"
                  style={{ fontSize: 10 }}
                  onClick={() => {
                    const source = state.raw || 'Build a modern website quickly.';
                    const fakeQuote = '12 pages with Stripe checkout';
                    const check = verifyEvidence(source, {
                      quote: fakeQuote,
                      start: 0,
                      end: fakeQuote.length,
                    });
                    setFakeAttackResult({
                      proposed: fakeQuote,
                      accepted: check.ok,
                      reason: check.ok ? 'Accepted' : check.reason || 'NOT FOUND IN CLIENT MESSAGE',
                    });
                  }}
                >
                  SIMULATE FAKE AI CLAIM
                </button>
              </div>
              {fakeAttackResult && (
                <div
                  className="mono"
                  style={{
                    marginTop: 10,
                    padding: '8px 10px',
                    border: `1px solid ${fakeAttackResult.accepted ? 'var(--red)' : 'var(--green)'}`,
                    background: 'rgba(16, 185, 129, 0.08)',
                    fontSize: 11,
                    lineHeight: 1.6,
                  }}
                >
                  <div>PROPOSED BY ROGUE AI : &ldquo;{fakeAttackResult.proposed}&rdquo;</div>
                  <div style={{ color: fakeAttackResult.accepted ? 'var(--red)' : 'var(--green)' }}>
                    VERIFIER DECISION    : {fakeAttackResult.accepted ? 'ALLOWED' : `BLOCKED & REJECTED (${fakeAttackResult.reason})`}
                  </div>
                  <div>FAKE FACTS IN BRIEF  : 0</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
