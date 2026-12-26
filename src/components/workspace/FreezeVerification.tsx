'use client';

import { AlertTriangle, CheckCircle2, Lock, Radar, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { computeScopeHash } from '@/lib/briefready/scopeRadar';
import {
  computeCanonicalScopeText,
  type ProjectWorkspace,
} from '@/lib/briefready/workspaceDb';

interface FreezeVerificationProps {
  workspace: ProjectWorkspace;
  onFreezeBaseline: (hash: string, confirmedValues: string[]) => Promise<void>;
  onOpenScopeRadar: () => void;
}

export function FreezeVerification({
  workspace,
  onFreezeBaseline,
  onOpenScopeRadar,
}: FreezeVerificationProps) {
  const [liveHash, setLiveHash] = useState('');
  const [verifiedMessage, setVerifiedMessage] = useState<string | null>(null);
  const { state, frozenBaseline } = workspace;

  const confirmed = state.briefLines.filter(
    (l) => l.tag !== 'UNCLEAR' && l.tag !== 'TO BE CONFIRMED'
  );
  const canonicalBody = computeCanonicalScopeText(state);

  useEffect(() => {
    let active = true;
    computeScopeHash(canonicalBody)
      .then((h) => {
        if (active) setLiveHash(h);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canonicalBody]);

  const isFrozen = Boolean(frozenBaseline);
  const matchesFrozen =
    Boolean(frozenBaseline && liveHash) && frozenBaseline!.hash === liveHash;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {!isFrozen ? (
        <div className="br-card">
          <div className="br-kicker" style={{ marginBottom: 6 }}>NOT FROZEN</div>
          <h2 className="br-section-title" style={{ marginBottom: 10 }}>
            Lock an Agreed SHA-256 Scope Baseline
          </h2>
          <p style={{ fontSize: 13.5, color: 'var(--br-muted)', lineHeight: 1.65, maxWidth: '64ch', marginBottom: 16 }}>
            Freezing records an exact snapshot of your confirmed requirements along with an authoritative SHA-256 hash computed by <code className="mono">computeScopeHash</code>. If the brief or client message is modified later, BriefReady detects the hash difference and flags the change in Scope Radar.
          </p>

          <div className="mono" style={{ fontSize: 11, color: 'var(--br-beige)', marginBottom: 16 }}>
            CURRENT LIVE SHA-256 PREVIEW: {liveHash || 'Computing...'}
          </div>

          <button
            type="button"
            className="br-btn-primary"
            disabled={!liveHash || confirmed.length === 0}
            onClick={() =>
              onFreezeBaseline(
                liveHash,
                confirmed.map((l) => `${l.title}: ${l.value}`)
              )
            }
          >
            <Lock size={14} />
            <span>Freeze Scope Baseline</span>
          </button>
          {confirmed.length === 0 && (
            <p className="mono" style={{ fontSize: 10.5, color: 'var(--br-gold)', marginTop: 10 }}>
              Confirm at least one requirement before freezing a baseline.
            </p>
          )}
        </div>
      ) : (
        <>
          <div
            className="br-card"
            style={{
              borderColor: matchesFrozen ? 'var(--br-emerald-hi)' : 'rgba(220, 104, 104, 0.6)',
            }}
          >
            <div className="br-section-hdr">
              <div>
                <div className="br-kicker">
                  {matchesFrozen ? 'FROZEN BASELINE · INTEGRITY VERIFIED' : 'CHANGES DETECTED AFTER FREEZE'}
                </div>
                <h2 className="br-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                  {matchesFrozen ? (
                    <>
                      <CheckCircle2 size={18} color="#10b981" />
                      <span>Scope Status: Frozen &amp; Intact</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={18} color="#dc6868" />
                      <span>Current Brief Differs From Frozen Baseline</span>
                    </>
                  )}
                </h2>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="br-btn-secondary"
                  onClick={async () => {
                    const recomputed = await computeScopeHash(canonicalBody);
                    setLiveHash(recomputed);
                    setVerifiedMessage(
                      recomputed === frozenBaseline!.hash
                        ? `Verified: live SHA-256 matches frozen hash (${recomputed.slice(0, 16)}...).`
                        : `Drift detected: live hash (${recomputed.slice(0, 16)}...) does not match frozen baseline (${frozenBaseline!.hash.slice(0, 16)}...).`
                    );
                  }}
                >
                  <ShieldCheck size={14} />
                  <span>Verify Integrity</span>
                </button>
                {!matchesFrozen && (
                  <button type="button" className="br-btn-primary" onClick={onOpenScopeRadar}>
                    <Radar size={14} />
                    <span>Inspect in Scope Radar</span>
                  </button>
                )}
              </div>
            </div>

            <div
              className="mono"
              style={{
                padding: 12,
                border: '1px solid var(--br-line)',
                background: '#060907',
                fontSize: 11,
                lineHeight: 1.7,
                wordBreak: 'break-all',
              }}
            >
              <div>FROZEN TIMESTAMP : {frozenBaseline!.frozenAt}</div>
              <div>
                FROZEN SHA-256   : <strong style={{ color: 'var(--br-emerald-hi)' }}>{frozenBaseline!.hash}</strong>
              </div>
              <div>
                LIVE SHA-256     : <strong style={{ color: matchesFrozen ? 'var(--br-emerald-hi)' : '#fca5a5' }}>{liveHash || 'Computing...'}</strong>
              </div>
            </div>

            {verifiedMessage && (
              <div className="mono" style={{ marginTop: 10, fontSize: 11, color: matchesFrozen ? 'var(--br-emerald-hi)' : '#fca5a5' }}>
                {verifiedMessage}
              </div>
            )}
          </div>

          <div className="br-card">
            <div className="br-kicker" style={{ marginBottom: 10 }}>
              FROZEN SNAPSHOT ({frozenBaseline!.confirmedValues.length} ITEMS)
            </div>
            <ul style={{ paddingLeft: 18, fontSize: 13, lineHeight: 1.65, color: 'var(--br-beige)' }}>
              {frozenBaseline!.confirmedValues.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
