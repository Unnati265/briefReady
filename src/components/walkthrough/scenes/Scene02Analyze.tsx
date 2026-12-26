'use client';

import { DEMO_REQUIREMENTS } from '../walkthroughData';

interface SceneProps {
  reducedMotion: boolean;
  replayKey: number;
}

function badgeClass(status: 'CONFIRMED' | 'UNCLEAR' | 'MISSING') {
  if (status === 'CONFIRMED') return 'bw-badge bw-badge--conf';
  if (status === 'UNCLEAR') return 'bw-badge bw-badge--unc';
  return 'bw-badge bw-badge--miss';
}

export function Scene02Analyze({ reducedMotion, replayKey }: SceneProps) {
  return (
    <div
      key={replayKey}
      className="bw-scene bw-s2-wrap"
      aria-label="Scene 02 Analyze demonstration"
    >
      <div className="bw-s2-scanbar">
        <span>REQUIREMENT ANALYSIS ENGINE · EXACT-SOURCE CHECK</span>
        <span>5 ITEMS</span>
        {!reducedMotion && <span className="bw-s2-scanline" aria-hidden="true" />}
      </div>

      <div className="bw-s2-grid">
        {DEMO_REQUIREMENTS.map((req, idx) => (
          <div
            key={req.id}
            className={`bw-panel bw-s2-card ${
              idx === DEMO_REQUIREMENTS.length - 1 ? 'is-span-2' : ''
            } ${req.status === 'UNCLEAR' ? 'is-unclear' : ''}`}
            style={{
              animationDelay: reducedMotion ? '0s' : `${idx * 0.08}s`,
            }}
          >
            <div className="bw-s2-card-top">
              <span className="bw-s2-card-title">{req.title}</span>
              <span className={badgeClass(req.status)}>{req.status}</span>
            </div>
            {req.quote ? (
              <div className="bw-s2-quote">&ldquo;{req.quote}&rdquo;</div>
            ) : (
              <div className="bw-s2-quote">Not provided in client message — marked missing</div>
            )}
          </div>
        ))}
      </div>

      <div className="bw-s2-verify">
        <div className="bw-s2-verify-hdr">
          <span>EXACT-SOURCE VERIFICATION</span>
          <span>SUPPORTED BY MESSAGE</span>
        </div>
        <div className="bw-s2-verify-row">
          <div className="bw-s2-verify-box">
            <small>EXTRACTED</small>
            &ldquo;Customers can browse products.&rdquo;
          </div>
          <span className="bw-s2-match-arrow" aria-hidden="true">
            ⟷
          </span>
          <div className="bw-s2-verify-box">
            <small>ORIGINAL SOURCE</small>
            &ldquo;Customers should be able to browse products.&rdquo;
          </div>
        </div>
      </div>
    </div>
  );
}
