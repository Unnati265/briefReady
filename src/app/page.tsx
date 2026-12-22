'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { analyzeViaBackend, PRESETS } from '@/lib/briefready/clientStore';

export default function IntroPage() {
  const router = useRouter();
  const [healthText, setHealthText] = useState('VERIFIER ENGINE: CHECKING...');
  const [healthColor, setHealthColor] = useState('var(--green)');
  const [loading, setLoading] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.status) {
          setHealthText(`BACKEND: ${String(data.status).toUpperCase()} (${data.service})`);
          setHealthColor('var(--green)');
        } else {
          setHealthText('VERIFIER ENGINE: LOCAL MODE');
          setHealthColor('var(--amber)');
        }
      })
      .catch(() => {
        setHealthText('VERIFIER ENGINE: LOCAL MODE');
        setHealthColor('var(--amber)');
      });
  }, []);

  async function launch(mode: 'freelancer' | 'agency' | 'blank') {
    setLoading(mode);
    try {
      if (mode === 'freelancer') {
        await analyzeViaBackend(PRESETS[0]);
        router.push('/paste');
      } else if (mode === 'agency') {
        await analyzeViaBackend(PRESETS[1]);
        router.push('/verify');
      } else {
        await analyzeViaBackend('');
        router.push('/paste');
      }
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="intro-wrap">
      <div className="intro-top">
        <div className="brand">
          <div className="brand-box">BR</div>
          <div>
            <div className="brand-title">BRIEFREADY</div>
            <div className="brand-ver">BUILDX ROUND 2 // TEAM PHOENIX</div>
          </div>
        </div>
        <span className="mono" style={{ fontSize: 11, color: healthColor }}>
          {healthText}
        </span>
      </div>

      <div className="intro-center">
        <div className="intro-left">
          <div className="intro-kicker">00 // QUOTE-LOCKED SCOPE VERIFIER</div>
          <h1 className="intro-h1">
            Vague Request In.
            <br />
            Honest Brief Out.
          </h1>
          <p className="intro-sub">
            Every fact is an exact verified quote from the client, and every gap is visibly marked To be confirmed.
            Choose a mode on the right to launch.
          </p>
        </div>

        <div className="intro-options">
          <button className="intro-opt" type="button" onClick={() => launch('freelancer')} disabled={loading !== null}>
            <div className="intro-opt-num">01 // SOLO FREELANCER</div>
            <div className="intro-opt-title">{loading === 'freelancer' ? 'Loading...' : 'Vague WhatsApp Request'}</div>
            <div className="intro-opt-desc">
              Load a realistic bakery DM with PII masking, vague terms (&quot;modern&quot;, &quot;quickly&quot;), and missing scope.
            </div>
          </button>

          <button className="intro-opt" type="button" onClick={() => launch('agency')} disabled={loading !== null}>
            <div className="intro-opt-num">02 // AGENCY LEAD</div>
            <div className="intro-opt-title">{loading === 'agency' ? 'Loading...' : 'Detect Scope Creep'}</div>
            <div className="intro-opt-desc">
              Jump straight to the Substring Verifier &amp; Contradiction Alarm on a messy startup request.
            </div>
          </button>

          <button className="intro-opt" type="button" onClick={() => launch('blank')} disabled={loading !== null}>
            <div className="intro-opt-num">03 // BLANK WORKSPACE</div>
            <div className="intro-opt-title">{loading === 'blank' ? 'Loading...' : 'Paste Your Own Message'}</div>
            <div className="intro-opt-desc">
              Start with a clean slate and paste any WhatsApp, Slack, or email request from your client.
            </div>
          </button>
        </div>
      </div>

      <div className="intro-foot">
        <span>ZERO INVENTED FACTS // 100% SUBSTRING VERIFIED</span>
        <span>CLICK ANY OPTION TO ENTER</span>
      </div>
    </div>
  );
}
