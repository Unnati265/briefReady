'use client';

import { useState } from 'react';
import { computeScopeRadar } from '@/lib/briefready/scopeRadar';
import type { ProjectWorkspace } from '@/lib/briefready/workspaceDb';

interface ScopeRadarProps {
  workspace: ProjectWorkspace;
  onRecordDiff: (check: {
    message: string;
    added: string[];
    matched: string[];
    checkedAt: string;
  }) => Promise<void>;
}

export function ScopeRadar({ workspace, onRecordDiff }: ScopeRadarProps) {
  const { state, frozenBaseline, lastScopeCheck } = workspace;
  const radar = computeScopeRadar(state.raw, state.items, state.briefLines);

  const [newMsg, setNewMsg] = useState(lastScopeCheck?.message ?? '');
  const [checking, setChecking] = useState(false);
  const [diffError, setDiffError] = useState<string | null>(null);

  // Compare original baseline / extracted items vs current brief lines
  const baselinePool = (
    frozenBaseline?.confirmedValues ??
    state.items.filter((i) => i.type === 'CONFIRMED').map((i) => `${i.title}: ${i.quote || i.value}`)
  );

  const currentConfirmed = state.briefLines
    .filter((l) => l.tag !== 'UNCLEAR' && l.tag !== 'TO BE CONFIRMED')
    .map((l) => `${l.title}: ${l.value}`);

  const addedRows = currentConfirmed.filter((line) => !baselinePool.includes(line));
  const unchangedRows = currentConfirmed.filter((line) => baselinePool.includes(line));
  const removedRows = baselinePool.filter((line) => !currentConfirmed.includes(line));

  async function handleCheckIncomingScope() {
    if (!newMsg.trim()) return;
    setChecking(true);
    setDiffError(null);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: newMsg }),
      });
      if (!res.ok) {
        setDiffError('Could not analyze the incoming message (check input length).');
        return;
      }
      const data = await res.json();
      const baseText = (frozenBaseline?.confirmedValues ?? currentConfirmed)
        .join(' ')
        .toLowerCase();
      const extracted: string[] = [
        ...(data.confirmed || []).map((c: { evidence?: { quote?: string } }) => String(c.evidence?.quote || '')),
        ...(data.unclear || []).map((u: { evidence?: { quote?: string } }) => String(u.evidence?.quote || '')),
      ].filter(Boolean);

      const added: string[] = [];
      const matched: string[] = [];
      for (const q of extracted) {
        if (baseText.includes(q.toLowerCase())) matched.push(q);
        else added.push(q);
      }

      await onRecordDiff({
        message: newMsg,
        added,
        matched,
        checkedAt: new Date().toISOString(),
      });
    } catch {
      setDiffError('Network error while checking incoming scope.');
    } finally {
      setChecking(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Complexity & Effort Summary */}
      <div className="br-card">
        <div className="br-section-hdr">
          <div>
            <div className="br-kicker">DETERMINISTIC SCOPE RADAR</div>
            <h2 className="br-section-title">
              Estimated Effort: ~{radar.estimatedDaysMin}–{radar.estimatedDaysMax} days
            </h2>
          </div>
          <span
            className={`br-badge ${
              radar.complexity === 'Heavy'
                ? 'br-badge--red'
                : radar.complexity === 'Standard'
                  ? 'br-badge--gold'
                  : 'br-badge--emerald'
            }`}
          >
            {radar.complexity.toUpperCase()} COMPLEXITY
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {radar.factors.map((f, i) => (
            <span key={i} className="br-badge br-badge--beige">
              +{f.deltaDays}d · {f.label}
            </span>
          ))}
        </div>

        {radar.warnings.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {radar.warnings.map((w, i) => (
              <div
                key={i}
                className="mono"
                style={{
                  padding: '9px 12px',
                  border: '1px solid rgba(196, 154, 83, 0.5)',
                  background: 'var(--br-gold-dim)',
                  color: 'var(--br-gold)',
                  fontSize: 11.5,
                }}
              >
                {w}
              </div>
            ))}
          </div>
        ) : (
          <p style={{ fontSize: 12.5, color: 'var(--br-muted)' }}>
            No timeline, budget, or architecture clashes detected in current confirmed scope.
          </p>
        )}
      </div>

      {/* Original / Frozen vs Current Scope Comparison */}
      <div className="br-split-2">
        <div className="br-card">
          <div className="br-kicker" style={{ marginBottom: 8 }}>
            {frozenBaseline ? 'FROZEN BASELINE SCOPE' : 'INITIAL EXTRACTED SCOPE'}
          </div>
          {baselinePool.length === 0 ? (
            <p style={{ fontSize: 12.5, color: 'var(--br-muted)' }}>No baseline items captured yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {baselinePool.map((line, i) => {
                const removed = removedRows.includes(line);
                return (
                  <div
                    key={i}
                    style={{
                      padding: '8px 10px',
                      border: '1px solid var(--br-line)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: 12.5,
                    }}
                  >
                    <span>{line}</span>
                    <span className={`br-badge ${removed ? 'br-badge--red' : 'br-badge--beige'}`}>
                      {removed ? 'MODIFIED / REMOVED' : 'BASELINE'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="br-card">
          <div className="br-kicker" style={{ marginBottom: 8 }}>
            CURRENT PROPOSED SCOPE
          </div>
          {currentConfirmed.length === 0 ? (
            <p style={{ fontSize: 12.5, color: 'var(--br-muted)' }}>No confirmed lines in current brief.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {unchangedRows.map((line, i) => (
                <div
                  key={`u-${i}`}
                  style={{
                    padding: '8px 10px',
                    border: '1px solid var(--br-line)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 12.5,
                  }}
                >
                  <span>{line}</span>
                  <span className="br-badge br-badge--emerald">UNCHANGED</span>
                </div>
              ))}
              {addedRows.map((line, i) => (
                <div
                  key={`a-${i}`}
                  style={{
                    padding: '8px 10px',
                    border: '1px solid rgba(196, 154, 83, 0.5)',
                    background: 'var(--br-gold-dim)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 12.5,
                  }}
                >
                  <span>{line}</span>
                  <span className="br-badge br-badge--gold">ADDED / UPDATED</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Incoming Change-Order Comparison via existing POST /api/analyze */}
      <div className="br-card">
        <div className="br-kicker" style={{ marginBottom: 6 }}>
          COMPARE NEW CLIENT REQUEST AGAINST AGREED SCOPE
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--br-muted)', marginBottom: 10 }}>
          Paste a follow-up client message to detect additions outside the baseline using <code className="mono">/api/analyze</code>.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            value={newMsg}
            onChange={(e) => setNewMsg(e.target.value)}
            placeholder='e.g. "Can we also add a mobile application and payment gateway?"'
            style={{
              flex: 1,
              minWidth: 240,
              background: '#080b09',
              border: '1px solid var(--br-line)',
              padding: '9px 12px',
              color: 'var(--br-text)',
              fontSize: 13,
            }}
          />
          <button type="button" className="br-btn-primary" onClick={handleCheckIncomingScope} disabled={checking}>
            {checking ? 'Comparing...' : 'Check Scope Diff'}
          </button>
        </div>

        {diffError && (
          <div className="mono" style={{ marginTop: 8, fontSize: 11, color: '#f4a4a4' }}>
            {diffError}
          </div>
        )}

        {lastScopeCheck && (
          <div className="br-split-2" style={{ marginTop: 14 }}>
            <div style={{ border: '1px solid rgba(220, 104, 104, 0.45)', padding: 12, background: 'var(--br-red-dim)' }}>
              <div className="mono" style={{ fontSize: 10, color: '#fca5a5', marginBottom: 6 }}>
                NEW SCOPE DETECTED ({lastScopeCheck.added.length})
              </div>
              <div className="mono" style={{ fontSize: 12 }}>
                {lastScopeCheck.added.length
                  ? lastScopeCheck.added.join(', ')
                  : 'No new items outside baseline.'}
              </div>
            </div>
            <div style={{ border: '1px solid rgba(16, 185, 129, 0.45)', padding: 12, background: 'var(--br-emerald-dim)' }}>
              <div className="mono" style={{ fontSize: 10, color: 'var(--br-emerald-hi)', marginBottom: 6 }}>
                ALREADY IN SCOPE ({lastScopeCheck.matched.length})
              </div>
              <div className="mono" style={{ fontSize: 12 }}>
                {lastScopeCheck.matched.length ? lastScopeCheck.matched.join(', ') : 'None'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
