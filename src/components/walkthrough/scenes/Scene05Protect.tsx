'use client';

import { useEffect, useState } from 'react';
import { DEMO_SCOPE_PREVIEW } from '../walkthroughData';

interface SceneProps {
  reducedMotion: boolean;
  replayKey: number;
}

export function Scene05Protect({ reducedMotion, replayKey }: SceneProps) {
  const [radarActive, setRadarActive] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setRadarActive(true);
      return;
    }
    setRadarActive(false);
    const t = window.setTimeout(() => setRadarActive(true), 850);
    return () => window.clearTimeout(t);
  }, [reducedMotion, replayKey]);

  return (
    <div className="bw-scene bw-s5-wrap" aria-label="Scene 05 Protect demonstration">
      <div className="bw-s5-vault">
        <span className="bw-s5-corner tl" aria-hidden="true" />
        <span className="bw-s5-corner tr" aria-hidden="true" />
        <span className="bw-s5-corner bl" aria-hidden="true" />
        <span className="bw-s5-corner br" aria-hidden="true" />

        <div className="bw-s5-status-row">
          <div>
            <div className="bw-s4-kicker">APPROVED BASELINE · E-COMMERCE WEBSITE</div>
            <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--bw-text)' }}>
              Scope Status: <span style={{ color: 'var(--bw-emerald-bright)' }}>FROZEN</span>
            </div>
          </div>
          <span className="bw-badge bw-badge--conf">INTEGRITY: VERIFIED</span>
        </div>

        <div className="bw-s5-doc-summary">
          <span className="bw-badge bw-badge--neutral">PRODUCT CATALOGUE</span>
          <span className="bw-badge bw-badge--neutral">SHOPPING CART</span>
          <span className="bw-badge bw-badge--neutral">RAZORPAY</span>
          <span className="bw-badge bw-badge--neutral">ADMIN DASHBOARD</span>
        </div>

        <div className="bw-s5-hash">
          <span>{DEMO_SCOPE_PREVIEW.hashLabel}</span>
          <strong>{DEMO_SCOPE_PREVIEW.hashValue}</strong>
        </div>
      </div>

      <div className="bw-s5-radar">
        <div className="bw-s5-incoming">
          <span className="bw-s4-kicker" style={{ color: 'var(--bw-beige)' }}>
            INCOMING CLIENT REQUEST
          </span>
          <div style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--bw-text)' }}>
            &ldquo;{DEMO_SCOPE_PREVIEW.incomingRequest}&rdquo;
          </div>
          <span
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 9,
              color: 'var(--bw-muted)',
              letterSpacing: '0.1em',
            }}
          >
            {radarActive ? 'COMPARED AGAINST FROZEN BRIEF' : 'SCANNING BASELINE...'}
          </span>
        </div>

        <div
          className="bw-s5-alert"
          style={{
            opacity: radarActive ? 1 : 0.25,
            transition: 'opacity 0.45s ease',
          }}
        >
          <span className="bw-s5-alert-kicker">NEW SCOPE CHANGE DETECTED</span>
          <div className="bw-s5-alert-feature">
            &ldquo;{DEMO_SCOPE_PREVIEW.detectedFeature}&rdquo;
          </div>
          <span className="bw-s5-alert-note">
            NOT INCLUDED IN ORIGINAL AGREED SCOPE
          </span>
        </div>
      </div>
    </div>
  );
}
