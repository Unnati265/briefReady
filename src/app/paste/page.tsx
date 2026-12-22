'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import {
  analyzeViaBackend,
  loadState,
  maskPIIPreview,
  PRESETS,
  type BriefReadyState,
} from '@/lib/briefready/clientStore';

export default function PastePage() {
  const router = useRouter();
  const [st, setSt] = useState<BriefReadyState>(() => loadState());
  const [running, setRunning] = useState(false);
  const reqSeq = useRef(0);

  useEffect(() => {
    const cur = loadState();
    setSt(cur);
    if (cur.raw && cur.items.length === 0) {
      analyzeViaBackend(cur.raw).then(setSt).catch(() => {});
    }
  }, []);

  async function handleTextChange(val: string) {
    const id = ++reqSeq.current;
    setSt((prev) => ({ ...prev, raw: val }));
    try {
      const next = await analyzeViaBackend(val);
      if (reqSeq.current === id) setSt(next);
    } catch {}
  }

  async function handleRunVerify() {
    setRunning(true);
    try {
      const next = await analyzeViaBackend(st.raw);
      setSt(next);
      router.push('/verify');
    } finally {
      setRunning(false);
    }
  }

  const masked = maskPIIPreview(st.raw);
  const parts = masked.split(/(\[(?:EMAIL|PHONE|ID)_MASKED\])/g);

  return (
    <BriefReadyShell state={st} onStateChange={setSt} nextHref="/verify" nextLabel="NEXT: VERIFY & TRACE →">
      <div className="grid-2">
        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">STEP 01 // CLIENT MESSAGE</div>
              <div className="pane-title">Paste Client WhatsApp or Email Request</div>
            </div>
            <span className="mono" style={{ fontSize: 10, color: 'var(--green)' }}>
              PRIVATE // NO SIGN-UP
            </span>
          </div>

          <textarea
            className="code-input"
            value={st.raw}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="Paste any messy client message here..."
          />

          <div className="preset-strip">
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[0])}>
              01: Vague Bakery
            </button>
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[1])}>
              02: Scope Creep
            </button>
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[2])}>
              03: Detailed Studio
            </button>
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[3])}>
              04: 2D Game
            </button>
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[4])}>
              05: AI Chatbot
            </button>
          </div>

          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn-solid" type="button" onClick={handleRunVerify} disabled={running}>
              {running ? 'VERIFYING...' : 'RUN VERIFIER GATE →'}
            </button>
          </div>
        </div>

        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">PRIVACY CHECK</div>
              <div className="pane-title">Personal Info Masked Automatically</div>
            </div>
            <span className="mono" style={{ fontSize: 10, color: 'var(--amber)' }}>
              AUTO-MASKED
            </span>
          </div>

          <div className="pii-terminal">
            {st.raw ? (
              parts.map((p, i) =>
                /^\[(?:EMAIL|PHONE|ID)_MASKED\]$/.test(p) ? (
                  <span key={i} className="pii-tag">
                    {p}
                  </span>
                ) : (
                  <span key={i}>{p}</span>
                )
              )
            ) : (
              <span style={{ color: 'var(--muted)' }}>Awaiting input...</span>
            )}
          </div>

          <div className="legend-grid">
            <div className="leg-card">
              <span className="badge b-conf">CONFIRMED</span>
              <p>Exact substring verified word-for-word in source.</p>
            </div>
            <div className="leg-card">
              <span className="badge b-unc">UNCLEAR</span>
              <p>Vague term; 3 concrete readings offered, never assumed.</p>
            </div>
            <div className="leg-card">
              <span className="badge b-miss">MISSING</span>
              <p>Marked &quot;To be confirmed&quot; and ranked into A/B/C questions.</p>
            </div>
          </div>
        </div>
      </div>
    </BriefReadyShell>
  );
}
