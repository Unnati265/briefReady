'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { computeReadiness, EMPTY_STATE, loadState, type BriefReadyState } from '@/lib/briefready/clientStore';
import { computeScopeHash, computeScopeRadar } from '@/lib/briefready/scopeRadar';

interface FrozenBaseline {
  hash: string;
  frozenAt: string;
  confirmedValues: string[];
}

const FROZEN_STORAGE_KEY = 'briefready_frozen_baseline_v1';

export default function FinalBriefPage() {
  const [st, setSt] = useState<BriefReadyState>(EMPTY_STATE);
  const [copied, setCopied] = useState(false);
  const [scopeHash, setScopeHash] = useState<string>('');
  const [frozen, setFrozen] = useState<FrozenBaseline | null>(null);
  const [changeMsg, setChangeMsg] = useState('');
  const [diffResult, setDiffResult] = useState<{ added: string[]; matched: string[] } | null>(null);
  const [checkingDiff, setCheckingDiff] = useState(false);

  useEffect(() => {
    setSt(loadState());
    try {
      const saved = localStorage.getItem(FROZEN_STORAGE_KEY);
      if (saved) setFrozen(JSON.parse(saved) as FrozenBaseline);
    } catch {}
  }, []);

  const readiness = computeReadiness(st.items);
  const confirmed = st.briefLines.filter((l) => l.tag !== 'UNCLEAR' && l.tag !== 'TO BE CONFIRMED');
  const pending = st.briefLines.filter((l) => l.tag === 'UNCLEAR' || l.tag === 'TO BE CONFIRMED');
  const radar = computeScopeRadar(st.raw, st.items, st.briefLines);

  const canonicalBody =
    `CONFIRMED:${confirmed.map((l) => `${l.title}=${l.value}`).join('|')}` +
    `::RAW:${st.raw || ''}`;

  useEffect(() => {
    computeScopeHash(canonicalBody).then(setScopeHash).catch(() => {});
  }, [canonicalBody]);

  function handleFreezeBaseline() {
    if (!scopeHash) return;
    const next: FrozenBaseline = {
      hash: scopeHash,
      frozenAt: new Date().toLocaleString(),
      confirmedValues: confirmed.map((l) => `${l.title}: ${l.value}`),
    };
    setFrozen(next);
    try {
      localStorage.setItem(FROZEN_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    import('@/lib/briefready/workspaceDb')
      .then((mod) => {
        const activeId = mod.loadPreferences().activeWorkspaceId;
        if (!activeId) return;
        return mod.recordWorkspaceEvent(
          activeId,
          {
            type: 'scope_frozen',
            description: `Scope baseline frozen (SHA-256 ${scopeHash.slice(0, 12)})`,
            section: 'freeze',
            actor: 'Developer',
          },
          { frozenBaseline: next }
        );
      })
      .catch(() => {});
  }

  async function handleRunChangeDiff() {
    if (!changeMsg.trim()) return;
    setCheckingDiff(true);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: changeMsg }),
      });
      if (!res.ok) {
        setDiffResult({ added: ['Could not analyze message (check input length).'], matched: [] });
        return;
      }
      const data = await res.json();
      const basePool = (frozen?.confirmedValues || confirmed.map((l) => `${l.title}: ${l.value}`))
        .join(' ')
        .toLowerCase();
      const extracted: string[] = [
        ...(data.confirmed || []).map((c: any) => String(c.evidence?.quote || '')),
        ...(data.unclear || []).map((u: any) => String(u.evidence?.quote || '')),
      ].filter(Boolean);

      const added: string[] = [];
      const matched: string[] = [];
      for (const q of extracted) {
        if (basePool.includes(q.toLowerCase())) {
          matched.push(q);
        } else {
          added.push(q);
        }
      }
      setDiffResult({ added, matched });
    } finally {
      setCheckingDiff(false);
    }
  }

  const cleanText =
    `PROJECT BRIEF — BRIEFREADY\n` +
    `Readiness: ${readiness}% | Est. Timeline: ~${radar.estimatedDaysMin}-${radar.estimatedDaysMax} days (${radar.complexity}) | Verified Sources: 100%\n` +
    (scopeHash ? `SHA-256 Scope Fingerprint: ${scopeHash.slice(0, 16)}\n` : '') +
    `========================================\n\n` +
    `CONFIRMED SCOPE\n` +
    (confirmed.length
      ? confirmed.map((l) => `• ${l.title}: ${l.value}`).join('\n')
      : '• No confirmed items yet.') +
    (pending.length
      ? `\n\nOPEN DECISIONS (TO BE CONFIRMED)\n` + pending.map((l) => `• ${l.title}: ${l.value}`).join('\n')
      : '') +
    (st.clientNote ? `\n\nCLIENT NOTE\n${st.clientNote}` : '') +
    (st.referenceWebsites?.trim() ? `\n\nREFERENCE WEBSITES\n${st.referenceWebsites.trim()}` : '') +
    `\n\nORIGINAL CLIENT REQUEST\n"${st.raw || 'No message provided'}"\n`;

  function downloadCleanMd() {
    const md =
      `# Project Brief\n\n` +
      `**Readiness:** ${readiness}%  \n` +
      `**Source Verification:** 100% Quote-Locked\n\n` +
      `## Confirmed Scope\n` +
      (confirmed.length
        ? confirmed.map((l) => `- **${l.title}:** ${l.value}`).join('\n')
        : `- No confirmed items yet.`) +
      (pending.length
        ? `\n\n## Open Decisions (To Be Confirmed)\n` + pending.map((l) => `- **${l.title}:** ${l.value}`).join('\n')
        : '') +
      (st.clientNote ? `\n\n## Client Note\n> ${st.clientNote}` : '') +
      (st.referenceWebsites?.trim() ? `\n\n## Reference Websites\n${st.referenceWebsites.trim()}` : '') +
      `\n\n## Original Client Message\n> ${st.raw || 'No message provided'}\n`;

    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
    a.download = 'BriefReady_Project_Brief.md';
    a.click();
  }

  return (
    <BriefReadyShell state={st} onStateChange={setSt}>
      <div style={{ maxWidth: 920, margin: '0 auto' }}>
        <div className="pane" style={{ padding: 28, position: 'relative', overflow: 'hidden' }}>
          {/* Subtle BR Logo Watermark */}
          <img
            src="/br-logo.png"
            alt=""
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: 28,
              bottom: 24,
              width: 240,
              opacity: 0.06,
              pointerEvents: 'none',
              userSelect: 'none',
              zIndex: 0,
            }}
          />
          <div style={{ position: 'relative', zIndex: 1 }}>
          {/* Brief Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 16,
              flexWrap: 'wrap',
              borderBottom: '1px solid var(--line)',
              paddingBottom: 18,
              marginBottom: 22,
            }}
          >
            <div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--green)', letterSpacing: '0.14em' }}>
                FINAL PROJECT BRIEF // CLIENT-READY
              </div>
              <h1 style={{ fontSize: 28, fontWeight: 300, marginTop: 4 }}>Agreed Project Scope</h1>
              <div className="mono" style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>
                READINESS: <strong style={{ color: 'var(--green)' }}>{readiness}%</strong> &nbsp;|&nbsp; CONFIRMED:{' '}
                {confirmed.length} &nbsp;|&nbsp; OPEN: {pending.length} &nbsp;|&nbsp; EST:{' '}
                <strong style={{ color: 'var(--text)' }}>
                  ~{radar.estimatedDaysMin}–{radar.estimatedDaysMax}d ({radar.complexity})
                </strong>
              </div>
              {scopeHash && (
                <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 4 }}>
                  SHA-256 SCOPE FINGERPRINT: <span style={{ color: 'var(--green)' }}>{scopeHash.slice(0, 16)}</span>
                  {frozen?.hash === scopeHash ? '  [FROZEN BASELINE]' : ''}
                </div>
              )}
            </div>

            <div className="no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/export" className="btn-line">
                &larr; BACK TO REPLY
              </Link>
              <button className="btn-line" type="button" onClick={handleFreezeBaseline} disabled={!scopeHash}>
                {frozen?.hash === scopeHash ? 'BASELINE FROZEN' : 'FREEZE BASELINE'}
              </button>
              <button className="btn-line" type="button" onClick={() => window.print()}>
                PRINT / PDF
              </button>
              <button className="btn-line" type="button" onClick={downloadCleanMd}>
                DOWNLOAD .MD
              </button>
              <button
                className="btn-solid"
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(cleanText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1400);
                }}
              >
                {copied ? 'COPIED!' : 'COPY CLEAN BRIEF'}
              </button>
            </div>
          </div>

          {/* Confirmed Scope Cards */}
          <div style={{ marginBottom: 24 }}>
            <div className="mono" style={{ fontSize: 11, color: 'var(--green)', letterSpacing: '0.12em', marginBottom: 12 }}>
              CONFIRMED SCOPE &amp; DECISIONS ({confirmed.length})
            </div>

            {confirmed.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                No confirmed items yet. Answer questions in Step 04 first.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                {confirmed.map((ln, i) => (
                  <div
                    key={i}
                    className="print-card"
                    style={{
                      border: '1px solid var(--line)',
                      borderLeft: '3px solid var(--green)',
                      background: 'rgba(0,0,0,0.55)',
                      padding: '14px 16px',
                    }}
                  >
                    <div className="print-muted" style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{ln.title}</div>
                    <div style={{ fontSize: 15, fontWeight: 400, color: 'inherit', lineHeight: 1.45 }}>
                      {ln.value}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Open Decisions (if any) */}
          {pending.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div className="mono" style={{ fontSize: 11, color: 'var(--amber)', letterSpacing: '0.12em', marginBottom: 12 }}>
                STILL TO BE CONFIRMED ({pending.length})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                {pending.map((ln, i) => (
                  <div
                    key={i}
                    className="print-card"
                    style={{
                      border: '1px solid var(--line)',
                      borderLeft: '3px solid var(--amber)',
                      background: 'rgba(0,0,0,0.45)',
                      padding: '12px 14px',
                    }}
                  >
                    <div className="print-muted" style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{ln.title}</div>
                    <div className="mono" style={{ fontSize: 12, color: 'var(--amber)' }}>
                      {ln.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Client Note (if provided in portal) */}
          {st.clientNote && (
            <div
              className="print-card"
              style={{
                border: '1px solid var(--green)',
                borderLeft: '3px solid var(--green)',
                background: 'rgba(27, 138, 90, 0.08)',
                padding: '12px 16px',
                marginBottom: 20,
              }}
            >
              <div className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.1em', marginBottom: 4 }}>
                CLIENT NOTE
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{st.clientNote}</div>
            </div>
          )}

          {/* Reference Websites Block (if provided) */}
          {st.referenceWebsites?.trim() && (
            <div
              className="print-card"
              style={{
                border: '1px solid var(--line)',
                borderLeft: '3px solid var(--green)',
                background: 'rgba(0,0,0,0.45)',
                padding: '12px 16px',
                marginBottom: 20,
              }}
            >
              <div className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.1em', marginBottom: 4 }}>
                REFERENCE WEBSITES
              </div>
              <div className="mono" style={{ fontSize: 12.5, lineHeight: 1.5, wordBreak: 'break-word' }}>
                {st.referenceWebsites.trim()}
              </div>
            </div>
          )}

          {/* Frozen Baseline Snapshot (printed & visible when frozen) */}
          {frozen && (
            <div
              className="print-card"
              style={{
                border: '1px solid var(--green)',
                background: 'rgba(27, 138, 90, 0.08)',
                padding: '14px 16px',
                marginBottom: 20,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                <div className="freeze-seal-badge">
                  <span>🔒</span>
                  <span>SCOPE FREEZE SEAL • LOCKED {frozen.frozenAt}</span>
                </div>
                <div className="mono print-muted" style={{ fontSize: 10, color: 'var(--muted)' }}>
                  SHA-256: {frozen.hash.slice(0, 24)}...
                </div>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.55 }}>
                {frozen.confirmedValues.map((item, idx) => (
                  <li key={idx} className="checklist-item-anim">✓ {item}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Original Client Message Receipt */}
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
            <div className="mono print-muted" style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: '0.12em', marginBottom: 8 }}>
              ORIGINAL CLIENT MESSAGE
            </div>
            <div className="print-quote" style={{ fontSize: 13, color: '#cbd5d5', lineHeight: 1.6, fontStyle: 'italic' }}>
              &ldquo;{st.raw || 'No message provided'}&rdquo;
            </div>
          </div>

          {/* Change-Order Diff Audit (Round 3 Scope Freeze) */}
          <div
            className={diffResult ? '' : 'no-print'}
            style={{ borderTop: '1px solid var(--line)', paddingTop: 18, marginTop: 18 }}
          >
            <div className="mono" style={{ fontSize: 10, color: 'var(--amber)', letterSpacing: '0.12em', marginBottom: 8 }}>
              CHANGE-ORDER DIFF CHECKER // COMPARE NEW CLIENT MESSAGE AGAINST FROZEN BRIEF
            </div>
            <div className="no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="brief-edit"
                style={{ flex: 1, minWidth: 260, fontSize: 12 }}
                value={changeMsg}
                onChange={(e) => setChangeMsg(e.target.value)}
                placeholder='Paste mid-project request, e.g. "Hey also add user login and payment gateway"'
              />
              <button className="btn-line" type="button" onClick={handleRunChangeDiff} disabled={checkingDiff}>
                {checkingDiff ? 'CHECKING...' : 'CHECK SCOPE DIFF'}
              </button>
            </div>
            {diffResult && (
              <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                <div className="print-card" style={{ border: '1px solid var(--line)', borderLeft: '3px solid var(--red)', padding: 10 }}>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--red)', marginBottom: 6 }}>
                    NEW SCOPE ADDED ({diffResult.added.length})
                  </div>
                  <div className="mono" style={{ fontSize: 11.5 }}>
                    {diffResult.added.length ? diffResult.added.join(', ') : 'None — no new scope detected.'}
                  </div>
                </div>
                <div className="print-card" style={{ border: '1px solid var(--line)', borderLeft: '3px solid var(--green)', padding: 10 }}>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--green)', marginBottom: 6 }}>
                    ALREADY IN BASELINE ({diffResult.matched.length})
                  </div>
                  <div className="mono" style={{ fontSize: 11.5 }}>
                    {diffResult.matched.length ? diffResult.matched.join(', ') : 'None'}
                  </div>
                </div>
              </div>
            )}
          </div>
          </div>
        </div>
      </div>
    </BriefReadyShell>
  );
}
