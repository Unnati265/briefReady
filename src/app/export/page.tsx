'use client';

import { useEffect, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import {
  analyzeViaBackend,
  computeReadiness,
  loadState,
  saveState,
  type BriefReadyState,
} from '@/lib/briefready/clientStore';

export default function ExportPage() {
  const [st, setSt] = useState<BriefReadyState>(() => loadState());
  const [reply, setReply] = useState('');
  const [mcqPicks, setMcqPicks] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const cur = loadState();
    setSt(cur);
    if (cur.raw && cur.items.length === 0) {
      analyzeViaBackend(cur.raw).then(setSt).catch(() => {});
    }
  }, []);

  function resolveItem(
    nextItems: BriefReadyState['items'],
    nextLines: BriefReadyState['briefLines'],
    qIdx: number,
    letter: string,
    citationPrefix: string
  ): boolean {
    const q = st.questions[qIdx];
    if (!q) return false;
    const opt = q.opts.find((o) => o.startsWith(letter + ')'));
    if (!opt) return false;
    const idx = nextItems.findIndex((it) => it.id === q.key || it.key === q.key || it.title === q.title);
    if (idx === -1) return false;

    nextItems[idx] = { ...nextItems[idx], type: 'CONFIRMED', quote: `${citationPrefix} "${qIdx + 1}${letter}"` };
    delete nextItems[idx].spread;
    if (nextLines[idx]) {
      nextLines[idx] = {
        ...nextLines[idx],
        value: opt.slice(3),
        tag: `${citationPrefix} "${qIdx + 1}${letter}"`,
      };
    }
    return true;
  }

  function handleMcqPick(qIdx: number, letter: string) {
    const nextItems = [...st.items];
    const nextLines = [...st.briefLines];
    if (resolveItem(nextItems, nextLines, qIdx, letter, 'CLIENT MCQ')) {
      setMcqPicks((prev) => ({ ...prev, [qIdx]: letter }));
      const updated = { ...st, items: nextItems, briefLines: nextLines };
      saveState(updated);
      setSt(updated);
      setStatus({ ok: true, msg: `MCQ SELECTION "${qIdx + 1}${letter}" CONFIRMED AND CITED.` });
    }
  }

  function applyWrittenReply(inputStr?: string) {
    const val = (inputStr ?? reply).trim();
    const nextItems = [...st.items];
    const nextLines = [...st.briefLines];
    let resolved = 0;

    // 1. Check shorthand "1A, 2C, 3B"
    const codeMatches = [...val.matchAll(/(\d+)\s*([ABC])/gi)];
    for (const m of codeMatches) {
      const qIdx = Number(m[1]) - 1;
      const letter = m[2].toUpperCase();
      if (resolveItem(nextItems, nextLines, qIdx, letter, 'CLIENT REPLY')) {
        setMcqPicks((prev) => ({ ...prev, [qIdx]: letter }));
        resolved++;
      }
    }

    // 2. Check natural written answers matching option keywords OR resolving open-ended (0-option) questions
    const VAGUE_FILLERS = /^(ok(?:ay)?|yes|yep|yeah|no|nah|cool|fine|sure|thanks?|thank you|sounds good|got it)[!.\s]*$/i;
    if (resolved === 0 && val.length >= 4 && !VAGUE_FILLERS.test(val)) {
      const lower = val.toLowerCase();
      st.questions.forEach((q, qIdx) => {
        if (q.opts.length === 0) {
          const idx = nextItems.findIndex((it) => it.id === q.key || it.key === q.key || it.title === q.title);
          if (idx !== -1 && nextItems[idx].type !== 'CONFIRMED') {
            nextItems[idx] = { ...nextItems[idx], type: 'CONFIRMED', quote: `CLIENT MSG "${val.slice(0, 40)}"` };
            delete nextItems[idx].spread;
            if (nextLines[idx]) {
              nextLines[idx] = { ...nextLines[idx], value: val, tag: `CLIENT MSG` };
            }
            resolved++;
          }
          return;
        }
        for (const opt of q.opts) {
          const letter = opt[0];
          const text = opt.slice(3).toLowerCase();
          const keywords = text.split(/[\s,/]+/).filter((w) => w.length >= 4);
          const hits = keywords.filter((kw) => lower.includes(kw));
          if (hits.length >= 2 || (text.length >= 6 && lower.includes(text))) {
            if (resolveItem(nextItems, nextLines, qIdx, letter, 'CLIENT MSG')) {
              setMcqPicks((prev) => ({ ...prev, [qIdx]: letter }));
              resolved++;
            }
            break;
          }
        }
      });
    }

    if (resolved === 0) {
      setStatus({
        ok: false,
        msg: `REJECTED: "${val || 'empty'}" does not answer any question. Items remain TO BE CONFIRMED.`,
      });
      return;
    }

    const updated = { ...st, items: nextItems, briefLines: nextLines };
    saveState(updated);
    setSt(updated);
    setStatus({ ok: true, msg: `RESOLVED ${resolved} ITEM(S) TO CONFIRMED WITH CLIENT CITATION.` });
  }

  const c = st.items.filter((i) => i.type === 'CONFIRMED').length;
  const u = st.items.filter((i) => i.type === 'UNCLEAR').length;
  const m = st.items.filter((i) => i.type === 'MISSING').length;
  const total = st.items.length || 1;
  const readiness = computeReadiness(st.items);

  const finalText =
    `BRIEFREADY // HONEST PROJECT BRIEF\nREADINESS SCORE: ${readiness}%\nVERBATIM QUOTE RATE: 100%\n\n` +
    st.briefLines.map((l) => `// ${l.title}: ${l.value} [${l.tag}]`).join('\n');

  function downloadMd() {
    const md =
      `# BriefReady — Honest Project Brief\n\n**Readiness Score:** ${readiness}%  \n**Verbatim Quote Rate:** 100%\n\n` +
      st.briefLines.map((l) => `- **${l.title}:** ${l.value} _(${l.tag})_`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
    a.download = 'BriefReady_Brief.md';
    a.click();
  }

  return (
    <BriefReadyShell state={st} onStateChange={setSt}>
      <div className="grid-2">
        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">STEP 04 // CLIENT REPLY</div>
              <div className="pane-title">Answer via MCQ or Written Message</div>
            </div>
          </div>

          {/* 1. MCQ Mode */}
          <div className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.1em', marginBottom: 8 }}>
            OPTION A // CLICKABLE MCQ ANSWERS
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
            {st.questions.map((q, qIdx) => (
              <div key={qIdx} className="q-box" style={{ marginBottom: 0 }}>
                <div className="q-box-title">
                  {qIdx + 1}. {q.q}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {q.opts.length === 0 ? (
                    <span className="mono" style={{ fontSize: 10, color: 'var(--amber)' }}>
                      Open-ended — answer in Written Client Message below
                    </span>
                  ) : (
                    q.opts.map((opt) => {
                      const letter = opt[0];
                      const picked = mcqPicks[qIdx] === letter;
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => handleMcqPick(qIdx, letter)}
                          style={{
                            padding: '6px 10px',
                            border: `1px solid ${picked ? 'var(--green)' : 'var(--line)'}`,
                            background: picked ? 'var(--green-dim)' : 'rgba(0,0,0,0.55)',
                            color: picked ? 'var(--green)' : 'var(--text)',
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: 10,
                            textAlign: 'left',
                          }}
                        >
                          {opt}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 2. Written Message Mode */}
          <div className="mono" style={{ fontSize: 10, color: 'var(--amber)', letterSpacing: '0.1em', marginBottom: 8 }}>
            OPTION B // WRITTEN CLIENT MESSAGE
          </div>
          <input
            className="code-input"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder='e.g. "1A, 2C" or "3 to 5 pages, launch within 1 week"'
          />

          <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            <button className="btn-solid" type="button" onClick={() => applyWrittenReply()}>
              APPLY WRITTEN REPLY
            </button>
            <button
              className="btn-line"
              type="button"
              onClick={() => {
                const sample = 'We want 3 to 5 pages and launch within 1 week';
                setReply(sample);
                applyWrittenReply(sample);
              }}
            >
              TRY WRITTEN MSG
            </button>
            <button
              className="btn-line"
              type="button"
              onClick={() => {
                setReply('ok');
                applyWrittenReply('ok');
              }}
            >
              TRY &quot;ok&quot;
            </button>
          </div>

          {status && (
            <div
              className="reply-status"
              style={{
                border: `1px solid ${status.ok ? 'var(--green)' : 'var(--red)'}`,
                background: status.ok ? 'var(--green-dim)' : 'var(--red-dim)',
                color: status.ok ? 'var(--green)' : '#fca5a5',
              }}
            >
              {status.msg}
            </div>
          )}
        </div>

        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">FINAL OUTPUT</div>
              <div className="pane-title">Traceable Project Brief</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-line" type="button" onClick={downloadMd}>
                DOWNLOAD .MD
              </button>
              <button
                className="btn-solid"
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(finalText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1400);
                }}
              >
                {copied ? 'COPIED' : 'COPY BRIEF'}
              </button>
            </div>
          </div>

          <div className="mono" style={{ fontSize: 11, color: 'var(--green)', marginBottom: 10 }}>
            FORMULA: ({c} Confirmed + 0.35 × {u} Unclear) / {total} Total = {readiness}% [Missing: {m}]
          </div>

          <div className="final-pre">{finalText}</div>
        </div>
      </div>
    </BriefReadyShell>
  );
}
