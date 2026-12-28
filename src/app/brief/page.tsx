'use client';

import { useEffect, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { analyzeViaBackend, EMPTY_STATE, loadState, saveState, type BriefReadyState } from '@/lib/briefready/clientStore';
import { analyzeClientRisk, formatQuestionsWithTone, type ReplyTone } from '@/lib/briefready/riskProfiler';

export default function BriefPage() {
  const [st, setSt] = useState<BriefReadyState>(EMPTY_STATE);
  const [copiedQs, setCopiedQs] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [toneOverride, setToneOverride] = useState<ReplyTone | null>(null);
  const risk = analyzeClientRisk(st.raw, st.items, st.alarms);
  const activeTone: ReplyTone = toneOverride ?? risk.recommendedTone;

  useEffect(() => {
    const cur = loadState();
    setSt(cur);
    if (cur.raw && cur.items.length === 0) {
      analyzeViaBackend(cur.raw).then(setSt).catch(() => {});
    }
  }, []);

  function updateLine(idx: number, val: string) {
    const nextLines = [...st.briefLines];
    const nextItems = [...st.items];
    nextLines[idx] = { ...nextLines[idx], value: val, tag: 'EDITED BY YOU' };
    if (nextItems[idx] && val.trim() && !/^to be confirmed$/i.test(val.trim())) {
      nextItems[idx] = { ...nextItems[idx], type: 'CONFIRMED', value: val };
    }
    const updated = { ...st, items: nextItems, briefLines: nextLines };
    saveState(updated);
    setSt(updated);
  }

  function copyQuestions() {
    const txt = st.questions.map((q, i) => `${i + 1}. ${q.q}\n   ${q.opts.join(' | ')}`).join('\n\n');
    navigator.clipboard?.writeText(txt);
    setCopiedQs(true);
    setTimeout(() => setCopiedQs(false), 1400);
  }

  function copyWhatsApp() {
    const wa = formatQuestionsWithTone(st.questions, activeTone);
    navigator.clipboard?.writeText(wa);
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 1400);
  }

  const confirmedRows = st.briefLines
    .map((ln, idx) => ({ ln, idx }))
    .filter(({ ln }) => ln.tag !== 'UNCLEAR' && ln.tag !== 'TO BE CONFIRMED');
  const unclearRows = st.briefLines
    .map((ln, idx) => ({ ln, idx }))
    .filter(({ ln }) => ln.tag === 'UNCLEAR');
  const missingRows = st.briefLines
    .map((ln, idx) => ({ ln, idx }))
    .filter(({ ln }) => ln.tag === 'TO BE CONFIRMED');

  return (
    <BriefReadyShell state={st} onStateChange={setSt} nextHref="/export" nextLabel="NEXT: CLIENT REPLY →">
      <div className="grid-2">
        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">STEP 03 // YOUR PROJECT BRIEF</div>
              <div className="pane-title">Click Any Line to Edit</div>
            </div>
          </div>

          {st.briefLines.length > 0 && (
            <div
              style={{
                marginBottom: 16,
                padding: '12px 14px',
                border: '1px solid var(--line)',
                background: 'rgba(16, 185, 129, 0.06)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--green)', letterSpacing: '0.1em' }}>
                  DELIVERABLES CHECKLIST ({confirmedRows.length} / {st.briefLines.length} LOCKED)
                </span>
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                  {Math.round((confirmedRows.length / st.briefLines.length) * 100)}%
                </span>
              </div>
              <div style={{ height: 5, background: 'rgba(255,255,255,0.08)', marginBottom: 10 }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.round((confirmedRows.length / st.briefLines.length) * 100)}%`,
                    background: 'linear-gradient(90deg, #10b981, #34d399)',
                    transition: 'width 0.35s ease',
                  }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 6 }}>
                {st.briefLines.slice(0, 8).map((ln, idx) => {
                  const locked = ln.tag !== 'UNCLEAR' && ln.tag !== 'TO BE CONFIRMED';
                  return (
                    <div
                      key={idx}
                      className="checklist-item-anim"
                      style={{
                        fontSize: 11.5,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        color: locked ? '#a7f3d0' : 'var(--muted)',
                      }}
                    >
                      <span style={{ color: locked ? 'var(--green)' : 'var(--amber)', fontWeight: 700 }}>
                        {locked ? '✓' : '○'}
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {ln.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {st.briefLines.length === 0 ? (
            <div className="mono" style={{ fontSize: 12, color: 'var(--muted)', padding: '12px 0' }}>
              No brief yet. Paste a client message in Step 01 first.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Confirmed */}
              <div>
                <div className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.1em', marginBottom: 8 }}>
                  CONFIRMED BY CLIENT ({confirmedRows.length})
                </div>
                {confirmedRows.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>Nothing confirmed yet.</div>
                ) : (
                  confirmedRows.map(({ ln, idx }) => (
                    <div key={idx} className="brief-row" style={{ borderLeft: '3px solid var(--green)' }}>
                      <div className="brief-row-top">
                        <span style={{ color: 'var(--text)', fontWeight: 500 }}>{ln.title}</span>
                        <span className="badge b-conf">{ln.tag}</span>
                      </div>
                      <input
                        value={ln.value}
                        onChange={(e) => updateLine(idx, e.target.value)}
                        placeholder="Type to edit..."
                      />
                    </div>
                  ))
                )}
              </div>

              {/* Unclear */}
              {unclearRows.length > 0 && (
                <div>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--amber)', letterSpacing: '0.1em', marginBottom: 8 }}>
                    NEEDS CLARIFICATION ({unclearRows.length})
                  </div>
                  {unclearRows.map(({ ln, idx }) => (
                    <div key={idx} className="brief-row" style={{ borderLeft: '3px solid var(--amber)' }}>
                      <div className="brief-row-top">
                        <span style={{ color: 'var(--text)', fontWeight: 500 }}>{ln.title}</span>
                        <span className="badge b-unc">UNCLEAR</span>
                      </div>
                      <input
                        value={ln.value}
                        onChange={(e) => updateLine(idx, e.target.value)}
                        placeholder="Clarify or leave for client..."
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Missing (collapsible so it doesn't clutter the brief) */}
              {missingRows.length > 0 && (
                <div>
                  <button
                    type="button"
                    className="btn-line"
                    style={{ width: '100%', justifyContent: 'space-between', marginBottom: showMissing ? 10 : 0 }}
                    onClick={() => setShowMissing((v) => !v)}
                  >
                    <span>MISSING DETAILS ({missingRows.length} TO BE CONFIRMED)</span>
                    <span>{showMissing ? 'HIDE ▲' : 'CAN FILL MANUALLY IN NEXT STEP ▼'}</span>
                  </button>
                  {showMissing &&
                    missingRows.map(({ ln, idx }) => (
                      <div key={idx} className="brief-row" style={{ borderLeft: '3px solid var(--red)' }}>
                        <div className="brief-row-top">
                          <span style={{ color: 'var(--text)', fontWeight: 500 }}>{ln.title}</span>
                          <span className="badge b-miss">TO BE CONFIRMED</span>
                        </div>
                        <input
                          value={ln.value}
                          onChange={(e) => updateLine(idx, e.target.value)}
                          placeholder="Type if you already know..."
                        />
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">CLIENT ALIGNMENT</div>
              <div className="pane-title">Questions to Send Your Client</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-line" type="button" onClick={copyWhatsApp}>
                {copiedWa ? 'COPIED WA' : 'COPY WHATSAPP'}
              </button>
              <button className="btn-line" type="button" onClick={copyQuestions}>
                {copiedQs ? 'COPIED' : 'COPY Qs'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
              REPLY TONE ({risk.riskLevel} RISK):
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['WARM', 'FIRM', 'WHATSAPP'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className="preset-chip"
                  style={{
                    borderColor: activeTone === t ? 'var(--green)' : 'var(--line)',
                    color: activeTone === t ? 'var(--green)' : 'var(--muted)',
                  }}
                  onClick={() => setToneOverride(t)}
                >
                  {t === 'WHATSAPP' ? 'SHORT WA' : t}
                </button>
              ))}
            </div>
          </div>

          {st.questions.map((q, i) => (
            <div key={i} className="q-box">
              <div className="q-box-title">
                {i + 1}. {q.q}
              </div>
              <div className="q-chips">
                {q.opts.length === 0 ? (
                  <span className="mono" style={{ fontSize: 10, color: 'var(--amber)' }}>
                    Open-ended question
                  </span>
                ) : (
                  q.opts.map((o, j) => (
                    <span key={j} className="q-chip">
                      {o}
                    </span>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </BriefReadyShell>
  );
}
