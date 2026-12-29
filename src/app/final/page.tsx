'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { computeReadiness, EMPTY_STATE, loadState, type BriefReadyState } from '@/lib/briefready/clientStore';
import { computeScopeHash, computeScopeRadar } from '@/lib/briefready/scopeRadar';
import { buildScopePushbackDraft, type PushbackTone } from '@/lib/briefready/scopePushback';
import { buildProtectionClauses } from '@/lib/briefready/protectionClauses';
import { translateToDevSpec } from '@/lib/briefready/dualTranslator';
import { analyzeClientRisk } from '@/lib/briefready/riskProfiler';
import { detectContradictions } from '@/lib/briefready/contradictions';
import { scanAmbiguityTraps } from '@/lib/briefready/ambiguityScanner';
import { generateSowProposal, recommendPaymentSplit } from '@/lib/briefready/sowGenerator';
import { LiveWireframePreview } from '@/components/LiveWireframePreview';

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
  const [pushbackTone, setPushbackTone] = useState<PushbackTone>('warm');
  const [copiedPushback, setCopiedPushback] = useState(false);
  const [specMode, setSpecMode] = useState<'CLIENT' | 'DEV'>('CLIENT');
  const [copiedSow, setCopiedSow] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [whatIfExtras, setWhatIfExtras] = useState<Record<string, number>>({});
  const [scanPulse, setScanPulse] = useState(false);
  const [holoTilt, setHoloTilt] = useState({ x: 0, y: 0 });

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
  const risk = analyzeClientRisk(st.raw, st.items, st.alarms);
  const contradictions = detectContradictions(st.raw);
  const ambiguity = scanAmbiguityTraps(st.raw);
  const paymentAdvice = recommendPaymentSplit({
    riskScore: risk.riskScore,
    contradictionCount: contradictions.length,
    trapScore: ambiguity.trapScore,
  });
  const clauses = buildProtectionClauses({
    openGapCount: pending.length,
    estimatedDaysMin: radar.estimatedDaysMin,
    estimatedDaysMax: radar.estimatedDaysMax,
    hasPaymentsOrAi: /\b(payment|stripe|razorpay|ai|chatbot|gpt|gemini)\b/i.test(st.raw),
  });
  const extraWhatIfDays = Object.values(whatIfExtras).reduce((sum, d) => sum + d, 0);
  const projectedMin = radar.estimatedDaysMin + extraWhatIfDays;
  const projectedMax = radar.estimatedDaysMax + Math.round(extraWhatIfDays * 1.35);

  function toggleAudioBrief() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const summary =
      `BriefReady Summary. Readiness is ${readiness} percent. ` +
      `Estimated timeline is ${radar.estimatedDaysMin} to ${radar.estimatedDaysMax} working days. ` +
      `Recommended payment schedule: ${paymentAdvice.splitLabel}. ` +
      (confirmed.length
        ? `Confirmed items include: ${confirmed.slice(0, 4).map((c) => `${c.title}: ${c.value}`).join('. ')}. `
        : '') +
      (pending.length
        ? `There are ${pending.length} open decisions still awaiting client confirmation.`
        : 'All scope items are confirmed and ready to freeze.');
    const utter = new SpeechSynthesisUtterance(summary);
    utter.rate = 1.02;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  const sowText = generateSowProposal({
    readiness,
    estimatedDaysMin: radar.estimatedDaysMin,
    estimatedDaysMax: radar.estimatedDaysMax,
    complexity: radar.complexity,
    scopeHash,
    confirmed: confirmed.map((c) => ({ title: c.title, value: c.value })),
    pending: pending.map((p) => ({ title: p.title, value: p.value })),
    clauses,
    paymentAdvice,
    referenceWebsites: st.referenceWebsites,
  });

  const canonicalBody =
    `CONFIRMED:${confirmed.map((l) => `${l.title}=${l.value}`).join('|')}` +
    `::RAW:${st.raw || ''}`;

  useEffect(() => {
    computeScopeHash(canonicalBody).then(setScopeHash).catch(() => {});
  }, [canonicalBody]);

  function handleFreezeBaseline() {
    if (!scopeHash) return;
    setScanPulse(true);
    setTimeout(() => setScanPulse(false), 1100);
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
    `\n\nPROTECTION CLAUSES\n` +
    clauses.map((c) => `• ${c.title}: ${c.body}`).join('\n') +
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
              <button className="btn-line" type="button" onClick={toggleAudioBrief}>
                {speaking ? 'STOP AUDIO BRIEF' : 'LISTEN TO BRIEF'}
              </button>
              <button
                className="btn-line"
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(sowText);
                  setCopiedSow(true);
                  setTimeout(() => setCopiedSow(false), 1500);
                }}
              >
                {copiedSow ? 'SOW COPIED!' : 'COPY SOW PROPOSAL'}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div className="mono" style={{ fontSize: 11, color: 'var(--green)', letterSpacing: '0.12em' }}>
                CONFIRMED SCOPE &amp; DECISIONS ({confirmed.length})
              </div>
              <div className="no-print" style={{ display: 'flex', gap: 6 }}>
                {(['CLIENT', 'DEV'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="preset-chip"
                    style={{
                      borderColor: specMode === m ? 'var(--green)' : 'var(--line)',
                      color: specMode === m ? 'var(--green)' : 'var(--muted)',
                    }}
                    onClick={() => setSpecMode(m)}
                  >
                    {m === 'CLIENT' ? 'CLIENT VIEW' : 'DEV SPEC'}
                  </button>
                ))}
              </div>
            </div>

            {confirmed.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                No confirmed items yet. Answer questions in Step 04 first.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                {confirmed.map((ln, i) => {
                  const dev = specMode === 'DEV' ? translateToDevSpec(ln.title, ln.value) : null;
                  return (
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
                        {dev ? dev.devSpec : ln.value}
                      </div>
                      {dev && (
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 8 }}>
                          {dev.stackHints.map((h) => (
                            <span key={h} className="badge b-conf" style={{ fontSize: 8.5 }}>{h}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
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

          {/* Frozen Baseline Snapshot (3D Holographic Seal + Laser Sweep) */}
          {frozen && (
            <div
              className={`print-card holo-freeze-card ${scanPulse ? 'is-scanning' : ''}`}
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const nx = (e.clientX - r.left) / r.width - 0.5;
                const ny = (e.clientY - r.top) / r.height - 0.5;
                setHoloTilt({ x: nx * 5, y: -ny * 4 });
              }}
              onPointerLeave={() => setHoloTilt({ x: 0, y: 0 })}
              style={{
                border: '1px solid var(--green)',
                background:
                  'linear-gradient(135deg, rgba(16, 185, 129, 0.14) 0%, rgba(10, 22, 17, 0.85) 55%, rgba(251, 191, 36, 0.1) 100%)',
                padding: '14px 16px',
                marginBottom: 20,
                transform: `perspective(850px) rotateY(${holoTilt.x.toFixed(2)}deg) rotateX(${holoTilt.y.toFixed(2)}deg)`,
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

          {/* AI Live Mini-Wireframe Preview */}
          <LiveWireframePreview
            confirmed={confirmed.map((c) => ({ title: c.title, value: c.value }))}
            pending={pending.map((p) => ({ title: p.title, value: p.value }))}
            rawText={st.raw}
          />

          {/* Sign-Off & Payment Protection Clauses */}
          <div
            className="print-card"
            style={{
              border: '1px solid var(--line)',
              background: 'rgba(16, 185, 129, 0.04)',
              padding: '14px 16px',
              marginBottom: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--green)', letterSpacing: '0.1em' }}>
                SIGN-OFF &amp; PAYMENT PROTECTION CLAUSES
              </div>
              <span className={`badge ${paymentAdvice.riskTier === 'HIGH' ? 'b-miss' : paymentAdvice.riskTier === 'MEDIUM' ? 'b-unc' : 'b-conf'}`}>
                {paymentAdvice.splitLabel} ({paymentAdvice.riskTier} RISK)
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
              {clauses.map((cl) => (
                <div key={cl.id} style={{ border: '1px solid var(--line)', padding: '9px 11px', background: 'rgba(0,0,0,0.3)' }}>
                  <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>
                    {cl.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.45 }}>{cl.body}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Original Client Message Receipt */}
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
            <div className="mono print-muted" style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: '0.12em', marginBottom: 8 }}>
              ORIGINAL CLIENT MESSAGE
            </div>
            <div className="print-quote" style={{ fontSize: 13, color: '#cbd5d5', lineHeight: 1.6, fontStyle: 'italic' }}>
              &ldquo;{st.raw || 'No message provided'}&rdquo;
            </div>
          </div>

          {/* Interactive What-If Scope Creep Simulator */}
          <div
            className="no-print"
            style={{
              border: '1px solid var(--line)',
              background: 'rgba(0,0,0,0.35)',
              padding: '12px 14px',
              marginBottom: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--amber)' }}>
                WHAT-IF SCOPE CREEP SIMULATOR // TEST ADD-ONS BEFORE SAYING YES
              </span>
              <span className="badge b-unc">
                PROJECTED: ~{projectedMin}–{projectedMax} DAYS {extraWhatIfDays > 0 ? `(+${extraWhatIfDays}d ADD-ON)` : '(BASELINE)'}
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {[
                { id: 'login', label: '+ Login & Roles (+3d)', days: 3 },
                { id: 'payments', label: '+ Online Payments (+5d)', days: 5 },
                { id: 'admin', label: '+ Admin Dashboard (+3d)', days: 3 },
                { id: 'mobile', label: '+ Mobile App (+7d)', days: 7 },
              ].map((opt) => {
                const active = !!whatIfExtras[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className="preset-chip"
                    style={{
                      borderColor: active ? 'var(--amber)' : 'var(--line)',
                      color: active ? 'var(--amber)' : 'var(--muted)',
                      background: active ? 'rgba(251, 191, 36, 0.12)' : 'transparent',
                    }}
                    onClick={() =>
                      setWhatIfExtras((prev) => {
                        const next = { ...prev };
                        if (next[opt.id]) delete next[opt.id];
                        else next[opt.id] = opt.days;
                        return next;
                      })
                    }
                  >
                    {opt.label}
                  </button>
                );
              })}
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
              <>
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

                {diffResult.added.length > 0 && (() => {
                  const pushback = buildScopePushbackDraft({
                    addedItems: diffResult.added,
                    frozenHash: frozen?.hash || scopeHash,
                    tone: pushbackTone,
                  });
                  return (
                    <div
                      className="no-print"
                      style={{
                        marginTop: 12,
                        border: '1px solid rgba(251, 191, 36, 0.45)',
                        background: 'rgba(251, 191, 36, 0.06)',
                        padding: '12px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--amber)' }}>
                          ONE-CLICK POLITE SCOPE PUSHBACK DRAFTER (+{pushback.extraDaysMin}–{pushback.extraDaysMax}d)
                        </span>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {(['warm', 'clear', 'executive'] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              className="preset-chip"
                              style={{
                                borderColor: pushbackTone === t ? 'var(--amber)' : 'var(--line)',
                                color: pushbackTone === t ? 'var(--amber)' : 'var(--muted)',
                              }}
                              onClick={() => setPushbackTone(t)}
                            >
                              {t.toUpperCase()}
                            </button>
                          ))}
                        </div>
                      </div>
                      <pre
                        style={{
                          margin: 0,
                          whiteSpace: 'pre-wrap',
                          fontFamily: 'inherit',
                          fontSize: 12,
                          lineHeight: 1.5,
                          color: 'var(--text)',
                          background: 'rgba(0,0,0,0.35)',
                          padding: '10px 12px',
                          border: '1px solid var(--line)',
                        }}
                      >
                        {pushback.replyText}
                      </pre>
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn-solid"
                          onClick={() => {
                            navigator.clipboard?.writeText(pushback.replyText);
                            setCopiedPushback(true);
                            setTimeout(() => setCopiedPushback(false), 1500);
                          }}
                        >
                          {copiedPushback ? 'COPIED PUSHBACK!' : 'COPY POLITE PUSHBACK'}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
          </div>
        </div>
      </div>
    </BriefReadyShell>
  );
}
