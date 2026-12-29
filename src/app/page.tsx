'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { WalkthroughSection } from '@/components/walkthrough/WalkthroughSection';
import { TornPaperBotsSection } from '@/components/TornPaperBotsSection';
import { ChatToBriefSlider } from '@/components/ChatToBriefSlider';
import { LandingScrollNav } from '@/components/LandingScrollNav';

export default function IntroPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [handshaking, setHandshaking] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      setHandshaking(y > 20 && y < 680);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handleStart() {
    setLoading(true);
    router.push('/dashboard');
  }

  return (
    <>
      <LandingScrollNav />
      <div id="intro-top" className="intro-wrap">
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
              Messy Chats In.
              <br />
              <span className="intro-h1-accent">Honest Briefs Out.</span>
            </h1>
            <p className="intro-sub">
              Drop any WhatsApp thread, screenshot, or voice note. BriefReady quotes only what the client actually said, catches missing scope, and writes 1-tap A/B/C questions.
            </p>
          </div>

          <div className="intro-options">
            <button
              className={`intro-opt intro-pin-paper ${loading ? 'is-fluttering' : ''}`}
              type="button"
              onClick={handleStart}
              disabled={loading}
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - r.left;
                const y = e.clientY - r.top;
                const nx = x / r.width - 0.5;
                const ny = y / r.height - 0.5;
                const rx = (ny * -7).toFixed(2);
                const ry = (nx * 9).toFixed(2);
                const rz = (-nx * 3.8).toFixed(2);
                e.currentTarget.style.setProperty('--mx', `${x}px`);
                e.currentTarget.style.setProperty('--my', `${y}px`);
                e.currentTarget.style.setProperty('--rx', `${rx}deg`);
                e.currentTarget.style.setProperty('--ry', `${ry}deg`);
                e.currentTarget.style.setProperty('--rz', `${rz}deg`);
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.setProperty('--rx', '0deg');
                e.currentTarget.style.setProperty('--ry', '0deg');
                e.currentTarget.style.setProperty('--rz', '0deg');
              }}
            >
              {/* 3D Push-pin anchoring the hanging paper */}
              <span className="intro-pin" aria-hidden="true">
                <span className="intro-pin-shadow" />
                <span className="intro-pin-needle" />
                <span className="intro-pin-head" />
              </span>

              {/* Subtle paper corner curl */}
              <span className="intro-paper-fold" aria-hidden="true" />

              <div className="intro-paper-top">
                <div className="intro-opt-num" style={{ marginBottom: 0 }}>
                  WORKSPACE // 01 &rarr; 04
                </div>
                <span className="intro-paper-stamp">READY</span>
              </div>

              <div className="intro-opt-title">
                {loading ? (
                  'Opening BriefReady...'
                ) : (
                  <>
                    Start New Brief <span className="intro-opt-arrow">&rarr;</span>
                  </>
                )}
              </div>

              <div className="intro-opt-desc">
                Paste client messages, verify every quote word-for-word, send quick A/B/C clarifications, and export a scope-locked brief.
              </div>
            </button>
          </div>
        </div>

        <div className="intro-foot">
          <span>BRIEFREADY</span>
          <span
            style={{
              color: handshaking ? '#34d399' : undefined,
              textShadow: handshaking ? '0 0 12px rgba(16, 185, 129, 0.7)' : undefined,
              transition: 'color 0.25s ease, text-shadow 0.25s ease',
            }}
          >
            {handshaking ? '● CLIENT ↔ DEV ALIGNED' : 'SCROLL TO EXPLORE WORKFLOW ↓'}
          </span>
        </div>
      </div>

      <TornPaperBotsSection />

      <ChatToBriefSlider />

      <WalkthroughSection onStart={handleStart} loading={loading} />
    </>
  );
}
