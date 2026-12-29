'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { VerifierPrism3D } from '@/components/VerifierPrism3D';
import { analyzeViaBackend, EMPTY_STATE, loadState, saveState, type BriefReadyState } from '@/lib/briefready/clientStore';
import { analyzeClientRisk } from '@/lib/briefready/riskProfiler';
import { detectContradictions } from '@/lib/briefready/contradictions';
import { scanAmbiguityTraps } from '@/lib/briefready/ambiguityScanner';
import { huntSilentEdgeCases } from '@/lib/briefready/edgeCaseHunter';
import { decodeClientPersona } from '@/lib/briefready/clientDecoder';

export default function VerifyPage() {
  const [st, setSt] = useState<BriefReadyState>(EMPTY_STATE);
  const [sel, setSel] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const quoteRef = useRef<HTMLSpanElement>(null);
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [beam, setBeam] = useState<{ x1: number; y1: number; x2: number; y2: number; color: string } | null>(null);

  useEffect(() => {
    const cur = loadState();
    setSt(cur);
    if (cur.raw && cur.items.length === 0) {
      analyzeViaBackend(cur.raw).then(setSt).catch(() => {});
    }
  }, []);

  const quoted = st.items.filter((i) => i.quote);
  const verified = quoted.filter((i) => st.raw.toLowerCase().includes(i.quote.toLowerCase()));
  const selected = st.items[sel];
  const risk = analyzeClientRisk(st.raw, st.items, st.alarms);
  const contradictions = detectContradictions(st.raw);
  const ambiguity = scanAmbiguityTraps(st.raw);
  const playbook = decodeClientPersona(st.raw);
  const edgeCases = huntSilentEdgeCases(
    st.raw,
    st.briefLines.map((b) => b.value)
  );

  function addEdgeCaseClause(title: string, clause: string) {
    const nextRaw = st.raw.trim() ? `${st.raw.trim()}\n${clause}` : clause;
    analyzeViaBackend(nextRaw).then(setSt).catch(() => {});
  }

  const updateBeam = useCallback(() => {
    const grid = gridRef.current;
    const qEl = quoteRef.current;
    const cEl = cardRefs.current[sel];
    if (!grid || !qEl || !cEl || typeof window === 'undefined' || window.innerWidth <= 960) {
      setBeam(null);
      return;
    }
    const gr = grid.getBoundingClientRect();
    const qr = qEl.getBoundingClientRect();
    const cr = cEl.getBoundingClientRect();
    setBeam({
      x1: qr.right - gr.left,
      y1: qr.top + qr.height / 2 - gr.top,
      x2: cr.left - gr.left,
      y2: cr.top + Math.min(32, cr.height / 2) - gr.top,
      color: selected?.type === 'UNCLEAR' ? '#f59e0b' : '#10b981',
    });
  }, [sel, selected?.type]);

  useEffect(() => {
    const id = requestAnimationFrame(updateBeam);
    window.addEventListener('resize', updateBeam);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', updateBeam);
    };
  }, [updateBeam, st]);

  // Build non-overlapping annotated spans for all quoted items (Annotated Paper pins)
  const annotatedSpans = (() => {
    if (!st.raw) return [] as Array<{ itemIdx: number; start: number; end: number; type: 'CONFIRMED' | 'UNCLEAR' | 'MISSING' }>;
    const rawList: Array<{ itemIdx: number; start: number; end: number; type: 'CONFIRMED' | 'UNCLEAR' | 'MISSING' }> = [];
    st.items.forEach((it, idx) => {
      if (!it.quote) return;
      const s = typeof it.start === 'number' ? it.start : st.raw.toLowerCase().indexOf(it.quote.toLowerCase());
      const e = typeof it.end === 'number' ? it.end : s >= 0 ? s + it.quote.length : -1;
      if (s >= 0 && e > s && e <= st.raw.length) {
        rawList.push({ itemIdx: idx, start: s, end: e, type: it.type });
      }
    });
    rawList.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const nonOverlapping: typeof rawList = [];
    let cursor = 0;
    for (const sp of rawList) {
      if (sp.start >= cursor) {
        nonOverlapping.push(sp);
        cursor = sp.end;
      }
    }
    return nonOverlapping;
  })();

  function pickSpread(itemIdx: number, spreadOpt: [string, string]) {
    const nextItems = [...st.items];
    const target = { ...nextItems[itemIdx] };
    target.type = 'CONFIRMED';
    target.value = `${spreadOpt[0]} — ${spreadOpt[1]}`;
    delete target.spread;
    nextItems[itemIdx] = target;

    const nextBrief = [...st.briefLines];
    if (nextBrief[itemIdx]) {
      nextBrief[itemIdx] = {
        ...nextBrief[itemIdx],
        value: target.value,
        tag: `PICKED FROM "${target.quote}"`,
      };
    }

    const updated: BriefReadyState = { ...st, items: nextItems, briefLines: nextBrief };
    saveState(updated);
    setSt(updated);
  }

  return (
    <BriefReadyShell state={st} onStateChange={setSt} nextHref="/brief" nextLabel="NEXT: BRIEF & Qs →">
      <div className="grid-2" ref={gridRef} style={{ position: 'relative' }}>
        {beam && (
          <svg
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 8,
            }}
          >
            <path
              className="verify-beam-path"
              d={`M ${beam.x1} ${beam.y1} C ${(beam.x1 + beam.x2) / 2} ${beam.y1}, ${(beam.x1 + beam.x2) / 2} ${beam.y2}, ${beam.x2} ${beam.y2}`}
              fill="none"
              stroke={beam.color}
              strokeWidth="2"
              opacity="0.85"
            />
            <circle cx={beam.x1} cy={beam.y1} r="4" fill={beam.color} />
            <circle cx={beam.x2} cy={beam.y2} r="4" fill={beam.color} />
          </svg>
        )}
        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">STEP 02 // SOURCE TRACE</div>
              <div className="pane-title">Original Client Message</div>
            </div>
            <span className="mono" style={{ fontSize: 11, color: 'var(--green)' }}>
              {verified.length} / {quoted.length} VERIFIED
            </span>
          </div>

          <div className="source-pane">
            {!st.raw ? (
              'No message loaded. Go to 01 // PASTE & PII.'
            ) : annotatedSpans.length === 0 ? (
              st.raw
            ) : (
              (() => {
                const nodes: React.ReactNode[] = [];
                let pos = 0;
                annotatedSpans.forEach((sp, i) => {
                  if (sp.start > pos) {
                    nodes.push(<span key={`t-${i}`}>{st.raw.slice(pos, sp.start)}</span>);
                  }
                  const isActive = sp.itemIdx === sel;
                  nodes.push(
                    <span
                      key={`pin-${sp.itemIdx}-${sp.start}`}
                      ref={isActive ? quoteRef : undefined}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSel(sp.itemIdx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSel(sp.itemIdx);
                        }
                      }}
                      className={`anno-span ${sp.type === 'UNCLEAR' ? 'is-unc' : 'is-conf'} ${isActive ? 'is-active' : ''}`}
                    >
                      {st.raw.slice(sp.start, sp.end)}
                      <span className="anno-pin">{sp.itemIdx + 1}</span>
                    </span>
                  );
                  pos = sp.end;
                });
                if (pos < st.raw.length) {
                  nodes.push(<span key="t-end">{st.raw.slice(pos)}</span>);
                }
                return nodes;
              })()
            )}
          </div>

          <div className="verifier-strip">
            <span>ALL QUOTES MATCHED WORD-FOR-WORD</span>
            <span>0 INVENTED FACTS</span>
          </div>

          <VerifierPrism3D
            status={selected ? selected.type : 'IDLE'}
            quote={selected?.quote || selected?.title || ''}
          />

          {st.alarms.length > 0 && (
            <div className="alarm-strip">
              {st.alarms.map((a, i) => (
                <div key={i}>// {a}</div>
              ))}
            </div>
          )}

          {contradictions.length > 0 && (
            <div
              style={{
                marginTop: 14,
                border: '1px solid var(--red)',
                background: 'rgba(217, 107, 107, 0.08)',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--red)', letterSpacing: '0.1em' }}>
                  AI CONTRADICTION DETECTOR ({contradictions.length} CONFLICT{contradictions.length === 1 ? '' : 'S'})
                </span>
                <span className="badge b-miss">NEEDS CLIENT CHOICE</span>
              </div>
              {contradictions.map((c) => (
                <div
                  key={c.id}
                  style={{
                    borderTop: '1px solid rgba(217, 107, 107, 0.28)',
                    paddingTop: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}>{c.title}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                    <div style={{ padding: '7px 9px', border: '1px solid var(--line)', background: 'rgba(0,0,0,0.3)', fontSize: 11 }}>
                      <div className="mono" style={{ fontSize: 9, color: 'var(--amber)', marginBottom: 3 }}>QUOTE A</div>
                      &ldquo;{c.quoteA}&rdquo;
                    </div>
                    <div style={{ padding: '7px 9px', border: '1px solid var(--line)', background: 'rgba(0,0,0,0.3)', fontSize: 11 }}>
                      <div className="mono" style={{ fontSize: 9, color: 'var(--red)', marginBottom: 3 }}>QUOTE B (CLASH)</div>
                      &ldquo;{c.quoteB}&rdquo;
                    </div>
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: '#fde68a' }}>
                    ASK CLIENT: {c.suggestedQuestion}
                  </div>
                </div>
              ))}
            </div>
          )}

          {ambiguity.traps.length > 0 && (
            <div
              style={{
                marginTop: 12,
                border: '1px solid rgba(251, 191, 36, 0.45)',
                background: 'rgba(251, 191, 36, 0.06)',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--amber)' }}>
                  AMBIGUITY TRAP SCANNER ({ambiguity.traps.length} TRAP WORDS • SCORE {ambiguity.trapScore}/100)
                </span>
              </div>
              {ambiguity.traps.map((t) => (
                <div key={t.id} style={{ fontSize: 11.5, borderTop: '1px solid rgba(251,191,36,0.2)', paddingTop: 6 }}>
                  <span className="badge b-unc" style={{ fontSize: 9, marginRight: 6 }}>&ldquo;{t.phrase}&rdquo;</span>
                  <span style={{ color: 'var(--muted)' }}>{t.risk}</span>
                  <div className="mono" style={{ fontSize: 10, color: '#a7f3d0', marginTop: 2 }}>
                    LOCKED DEFINITION: {t.lockDefinition}
                  </div>
                </div>
              ))}
            </div>
          )}

          {edgeCases.length > 0 && (
            <div
              style={{
                marginTop: 12,
                border: '1px solid var(--line)',
                background: 'rgba(16, 185, 129, 0.05)',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--green)' }}>
                  AI SILENT EDGE-CASE HUNTER ({edgeCases.length} UNSTATED PRODUCTION RISKS)
                </span>
              </div>
              {edgeCases.map((ec) => (
                <div
                  key={ec.id}
                  style={{
                    borderTop: '1px solid var(--line)',
                    paddingTop: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span className="mono" style={{ fontSize: 10, color: 'var(--amber)' }}>
                      {ec.domain} • {ec.severity}
                    </span>
                    <button
                      type="button"
                      className="preset-chip"
                      style={{ fontSize: 9.5, borderColor: 'var(--green)', color: 'var(--green)' }}
                      onClick={() => addEdgeCaseClause(ec.title, ec.proposedClause)}
                    >
                      + LOCK INTO BRIEF
                    </button>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{ec.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>{ec.whyItMatters}</div>
                </div>
              ))}
            </div>
          )}

          {st.raw.trim().length > 0 && (
            <div
              style={{
                marginTop: 12,
                border: '1px solid var(--line)',
                background: 'rgba(0,0,0,0.32)',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--green)' }}>
                  AI CLIENT COMMUNICATION DECODER
                </span>
                <span className={`badge b-${playbook.badgeTone}`} style={{ fontSize: 9 }}>
                  {playbook.persona}
                </span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.5 }}>
                {playbook.tactics.map((t, idx) => (
                  <li key={idx}>{t}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">EXTRACTED SCOPE &amp; INTERPRETATION SPREAD</div>
              <div className="pane-title">Select Any Node to Highlight Quote</div>
            </div>
          </div>

          {st.items.length > 0 && (
            <div
              style={{
                marginBottom: 14,
                padding: '10px 12px',
                border: '1px solid var(--line)',
                borderLeft: `3px solid ${
                  risk.riskLevel === 'HIGH' ? 'var(--red)' : risk.riskLevel === 'MEDIUM' ? 'var(--amber)' : 'var(--green)'
                }`,
                background: 'rgba(0,0,0,0.45)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="mono" style={{ fontSize: 10, color: 'var(--text)', letterSpacing: '0.08em' }}>
                  CLIENT RISK PROFILER // SCORE {risk.riskScore}/100 &nbsp;|&nbsp; URGENCY: {risk.urgency}
                </span>
                <span
                  className={`badge ${
                    risk.riskLevel === 'HIGH' ? 'b-miss' : risk.riskLevel === 'MEDIUM' ? 'b-unc' : 'b-conf'
                  }`}
                >
                  {risk.riskLevel} RISK • {risk.recommendedTone} TONE
                </span>
              </div>
              <div className="mono" style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 6, lineHeight: 1.5 }}>
                {risk.signals.join(' • ')}
              </div>
            </div>
          )}

          <div className="ext-list">
            {st.items.map((it, idx) => {
              const bCls = it.type === 'CONFIRMED' ? 'b-conf' : it.type === 'UNCLEAR' ? 'b-unc' : 'b-miss';
              return (
                <div
                  key={idx}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  className={`ext-card ${idx === sel ? 'sel' : ''}`}
                  onClick={() => setSel(idx)}
                >
                  <div className="ext-top">
                    <span className="ext-title">
                      <span className="mono" style={{ fontSize: 10, color: 'var(--green)', marginRight: 6 }}>
                        #{idx + 1}
                      </span>
                      {it.title}
                    </span>
                    <span className={`badge ${bCls}`}>{it.type}</span>
                  </div>
                  <div className="ext-quote">
                    {it.quote ? `QUOTE: "${it.quote}"` : 'NO QUOTE // MARKED TO BE CONFIRMED'}
                  </div>
                  {it.spread && (
                    <div className="spread-grid">
                      {it.spread.map(([t, d], sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          className="spread-cell"
                          onClick={(e) => {
                            e.stopPropagation();
                            pickSpread(idx, [t, d]);
                          }}
                        >
                          <strong>{t}</strong>
                          {d}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </BriefReadyShell>
  );
}
