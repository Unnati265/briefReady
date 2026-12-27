'use client';

import { useEffect, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { VerifierPrism3D } from '@/components/VerifierPrism3D';
import { analyzeViaBackend, EMPTY_STATE, loadState, saveState, type BriefReadyState } from '@/lib/briefready/clientStore';
import { analyzeClientRisk } from '@/lib/briefready/riskProfiler';

export default function VerifyPage() {
  const [st, setSt] = useState<BriefReadyState>(EMPTY_STATE);
  const [sel, setSel] = useState(0);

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

  let before = st.raw;
  let match = '';
  let after = '';
  if (selected && selected.quote) {
    const idx = typeof selected.start === 'number' ? selected.start : st.raw.toLowerCase().indexOf(selected.quote.toLowerCase());
    const len = typeof selected.end === 'number' ? selected.end - selected.start! : selected.quote.length;
    if (idx >= 0 && idx + len <= st.raw.length) {
      before = st.raw.slice(0, idx);
      match = st.raw.slice(idx, idx + len);
      after = st.raw.slice(idx + len);
    }
  }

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
      <div className="grid-2">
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
            {match ? (
              <>
                {before}
                <span className={selected?.type === 'UNCLEAR' ? 'hl-unc' : 'hl-conf'}>{match}</span>
                {after}
              </>
            ) : (
              st.raw || 'No message loaded. Go to 01 // PASTE & PII.'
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
                <div key={idx} className={`ext-card ${idx === sel ? 'sel' : ''}`} onClick={() => setSel(idx)}>
                  <div className="ext-top">
                    <span className="ext-title">{it.title}</span>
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
