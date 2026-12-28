'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { WalkthroughSection } from '@/components/walkthrough/WalkthroughSection';
import { TornPaperBotsSection } from '@/components/TornPaperBotsSection';

export default function IntroPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  function handleStart() {
    setLoading(true);
    router.push('/dashboard');
  }

  return (
    <>
      <div className="intro-wrap">
        <div className="intro-top">
          <div className="brand">
            <img src="/br-logo.png" alt="BriefReady" style={{ height: 30, width: 'auto', display: 'block' }} />
            <div>
              <div className="brand-title">BRIEFREADY</div>
              <div className="brand-ver">HONEST PROJECT BRIEFS</div>
            </div>
          </div>
          <a
            href="#how-it-works"
            className="mono"
            style={{
              fontSize: 11,
              letterSpacing: '0.14em',
              color: 'var(--green)',
              textTransform: 'uppercase',
            }}
          >
            HOW IT WORKS ↓
          </a>
        </div>

        <div className="intro-center">
          <div className="intro-left">
            <h1 className="intro-h1">
              Vague Request In.
              <br />
              Honest Brief Out.
            </h1>
            <p className="intro-sub">
              Paste any client message. BriefReady extracts exact quotes, flags gaps, and builds A/B/C questions—zero guessing.
            </p>
          </div>

          <div className="intro-options">
            <button
              className="intro-opt"
              type="button"
              onClick={handleStart}
              disabled={loading}
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - r.left;
                const y = e.clientY - r.top;
                const rx = (((y / r.height) - 0.5) * -8).toFixed(2);
                const ry = (((x / r.width) - 0.5) * 8).toFixed(2);
                e.currentTarget.style.setProperty('--mx', `${x}px`);
                e.currentTarget.style.setProperty('--my', `${y}px`);
                e.currentTarget.style.setProperty('--rx', `${rx}deg`);
                e.currentTarget.style.setProperty('--ry', `${ry}deg`);
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.setProperty('--rx', '0deg');
                e.currentTarget.style.setProperty('--ry', '0deg');
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div className="intro-opt-num" style={{ marginBottom: 0 }}>
                  START WORKSPACE // 01 &rarr; 04
                </div>
                <span
                  className="mono"
                  style={{
                    fontSize: 9.5,
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#a7f3d0',
                    background: 'rgba(16, 185, 129, 0.2)',
                    border: '1px solid #34d399',
                    padding: '2px 8px',
                  }}
                >
                  READY
                </span>
              </div>
              <div className="intro-opt-title" style={{ fontSize: 21, fontWeight: 600, marginBottom: 8 }}>
                {loading ? (
                  'Opening BriefReady...'
                ) : (
                  <>
                    Open BriefReady <span className="intro-opt-arrow">&rarr;</span>
                  </>
                )}
              </div>
              <div className="intro-opt-desc">
                Paste a client message, check exact verified quotes, send quick A/B/C questions, and export a clear brief.
              </div>
            </button>
          </div>
        </div>

        <div className="intro-foot">
          <span>BRIEFREADY</span>
          <span>SCROLL TO EXPLORE WORKFLOW ↓</span>
        </div>
      </div>

      <TornPaperBotsSection />

      <WalkthroughSection onStart={handleStart} loading={loading} />
    </>
  );
}
