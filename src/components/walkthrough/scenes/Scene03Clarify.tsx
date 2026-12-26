'use client';

import { useEffect, useState } from 'react';
import { DEMO_PAYMENT_OPTIONS } from '../walkthroughData';

interface SceneProps {
  reducedMotion: boolean;
  replayKey: number;
}

export function Scene03Clarify({ reducedMotion, replayKey }: SceneProps) {
  // 0: question sent, 1: client selects Razorpay, 2: developer requirement flips to CONFIRMED
  const [stage, setStage] = useState(reducedMotion ? 2 : 0);

  useEffect(() => {
    if (reducedMotion) {
      setStage(2);
      return;
    }
    setStage(0);
    const t1 = window.setTimeout(() => setStage(1), 1000);
    const t2 = window.setTimeout(() => setStage(2), 1950);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [reducedMotion, replayKey]);

  const resolved = stage >= 2;

  return (
    <div className="bw-scene bw-s3-wrap" aria-label="Scene 03 Clarify demonstration">
      <div className="bw-s3-linkbar">
        <span>
          SHAREABLE PORTAL LINK: <strong>briefready.app/reply (demo)</strong>
        </span>
        <span>{resolved ? 'RESPONSE SYNCED' : 'AWAITING CLIENT'}</span>
      </div>

      <div className="bw-s3-grid">
        {/* LEFT: Developer Workspace */}
        <div className="bw-panel bw-s3-panel">
          <div className="bw-s3-panel-hdr">
            <span>DEVELOPER WORKSPACE</span>
            <span className="bw-badge bw-badge--neutral">LIVE</span>
          </div>

          <div className={`bw-s3-req-card ${resolved ? 'is-resolved' : ''}`}>
            <div className="bw-s2-card-top">
              <span className="bw-s2-card-title">Online payments</span>
              <span
                className={`bw-badge ${
                  resolved ? 'bw-badge--conf' : 'bw-badge--unc'
                }`}
              >
                {resolved ? 'CONFIRMED' : 'UNCLEAR'}
              </span>
            </div>
            <div className="bw-s2-quote">
              {resolved
                ? 'Client selected: Razorpay'
                : 'Original quote: "pay online" — gateway unspecified'}
            </div>
          </div>

          <div
            style={{
              fontSize: 11,
              color: resolved ? 'var(--bw-emerald-bright)' : 'var(--bw-muted)',
              fontFamily: "'JetBrains Mono', monospace",
              letterSpacing: '0.06em',
            }}
          >
            {resolved
              ? 'STATUS UPDATED: UNCLEAR → CONFIRMED'
              : 'Sending clarification question...'}
          </div>
        </div>

        {/* CENTER: Animated emerald communication conduit */}
        <div className="bw-s3-conduit" aria-hidden="true">
          <div className="bw-s3-conduit-line">
            {!reducedMotion && (
              <span
                className={`bw-s3-conduit-pulse ${stage >= 1 ? 'is-back' : ''}`}
              />
            )}
          </div>
        </div>

        {/* RIGHT: Client Portal */}
        <div className="bw-panel bw-s3-panel">
          <div className="bw-s3-panel-hdr">
            <span>CLIENT PORTAL</span>
            <span className="bw-badge bw-badge--conf">1 QUESTION</span>
          </div>

          <div className="bw-s3-question">
            Which payment gateway would you prefer?
          </div>

          <div className="bw-s3-opts">
            {DEMO_PAYMENT_OPTIONS.map((option) => {
              const selected = option === 'Razorpay' && stage >= 1;
              return (
                <div
                  key={option}
                  className={`bw-s3-opt ${selected ? 'is-selected' : ''}`}
                >
                  <span>{option}</span>
                  {selected && (
                    <span className="bw-badge bw-badge--conf">SELECTED</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
