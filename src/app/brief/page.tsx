'use client';

import { useEffect, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { analyzeViaBackend, loadState, saveState, type BriefReadyState } from '@/lib/briefready/clientStore';

export default function BriefPage() {
  const [st, setSt] = useState<BriefReadyState>(() => loadState());
  const [copiedQs, setCopiedQs] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);

  useEffect(() => {
    const cur = loadState();
    setSt(cur);
    if (cur.raw && cur.items.length === 0) {
      analyzeViaBackend(cur.raw).then(setSt).catch(() => {});
    }
  }, []);

  function updateLine(idx: number, val: string) {
    const nextLines = [...st.briefLines];
    nextLines[idx] = { ...nextLines[idx], value: val, tag: 'HUMAN EDITED' };
    const updated = { ...st, briefLines: nextLines };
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
    const body = st.questions.map((q, i) => `${i + 1}. ${q.q}\n${q.opts.join('  |  ')}`).join('\n\n');
    const wa = `Hi! Quick questions so we can lock scope accurately (just reply like "1A, 2B"):\n\n${body}`;
    navigator.clipboard?.writeText(wa);
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 1400);
  }

  return (
    <BriefReadyShell state={st} onStateChange={setSt} nextHref="/export" nextLabel="NEXT: REPLY & EXPORT →">
      <div className="grid-2">
        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">STEP 03 // PROJECT BRIEF</div>
              <div className="pane-title">Editable Scope (Provenance-Tagged)</div>
            </div>
          </div>

          {st.briefLines.map((ln, idx) => (
            <div key={idx} className="brief-row">
              <div className="brief-row-top">
                <span>{ln.title}</span>
                <span>{ln.tag}</span>
              </div>
              <input value={ln.value} onChange={(e) => updateLine(idx, e.target.value)} />
            </div>
          ))}
        </div>

        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">CLIENT ALIGNMENT</div>
              <div className="pane-title">Top Ranked A/B/C Questions</div>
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

          {st.questions.map((q, i) => (
            <div key={i} className="q-box">
              <div className="q-box-title">
                {i + 1}. {q.q}
              </div>
              <div className="q-chips">
                {q.opts.map((o, j) => (
                  <span key={j} className="q-chip">
                    {o}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </BriefReadyShell>
  );
}
