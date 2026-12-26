'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { WalkthroughSection } from '@/components/walkthrough/WalkthroughSection';
import { saveState } from '@/lib/briefready/clientStore';

export default function IntroPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  function handleStart() {
    setLoading(true);
    saveState({
      raw: '',
      items: [],
      briefLines: [],
      questions: [],
      alarms: [],
      apiMode: 'ready',
    });
    router.push('/paste');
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
              Paste any messy WhatsApp or email message from a client. BriefReady pulls out only what they actually said,
              spots vague words and missing details, and writes easy A/B/C questions—without ever guessing.
            </p>
          </div>

          <div className="intro-options">
            <button
              className="intro-opt"
              type="button"
              onClick={handleStart}
              disabled={loading}
              style={{ borderColor: 'var(--green)', padding: '28px 26px' }}
            >
              <div className="intro-opt-num">START WORKSPACE // 01 &rarr; 04</div>
              <div className="intro-opt-title" style={{ fontSize: 20, marginBottom: 8 }}>
                {loading ? 'Opening BriefReady...' : 'Open BriefReady →'}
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

      <WalkthroughSection onStart={handleStart} loading={loading} />
    </>
  );
}
