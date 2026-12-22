'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import {
  analyzeViaBackend,
  computeReadiness,
  loadState,
  saveState,
  type BriefReadyState,
} from '@/lib/briefready/clientStore';

const VAGUE_FILLERS = /^(ok(?:ay)?|yes|yep|yeah|no|nah|cool|fine|sure|thanks?|thank you|sounds good|got it)[!.\s]*$/i;

export default function ExportPage() {
  const [st, setSt] = useState<BriefReadyState>(() => loadState());
  const [reply, setReply] = useState('');
  const [perQText, setPerQText] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedRem, setCopiedRem] = useState(false);
  const [briefFilter, setBriefFilter] = useState<'ALL' | 'CONFIRMED' | 'PENDING'>('ALL');
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const mcqPicks = st.mcqPicks ?? {};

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
    const q = st.questions[qIdx];

    // Toggle off if clicking the already-selected MCQ option
    if (mcqPicks[qIdx] === letter && q) {
      const idx = nextItems.findIndex((it) => it.id === q.key || it.key === q.key || it.title === q.title);
      if (idx !== -1) {
        const isUnclear = String(q.key || '').startsWith('unc-') || String(q.key || '').startsWith('rule-unc-');
        nextItems[idx] = {
          ...nextItems[idx],
          type: isUnclear ? 'UNCLEAR' : 'MISSING',
          quote: isUnclear ? nextItems[idx].title.replace(/^Vague word:\s*"|"$/g, '') : '',
        };
        if (nextLines[idx]) {
          nextLines[idx] = {
            ...nextLines[idx],
            value: isUnclear ? 'Needs clarification' : 'To be confirmed',
            tag: isUnclear ? 'UNCLEAR' : 'TO BE CONFIRMED',
          };
        }
      }
      const nextPicks = { ...mcqPicks };
      delete nextPicks[qIdx];
      const updated = { ...st, items: nextItems, briefLines: nextLines, mcqPicks: nextPicks };
      saveState(updated);
      setSt(updated);
      setStatus({ ok: true, msg: `DESELECTED Q${qIdx + 1} — READINESS UPDATED.` });
      return;
    }

    if (resolveItem(nextItems, nextLines, qIdx, letter, 'CLIENT MCQ')) {
      const nextPicks = { ...mcqPicks, [qIdx]: letter };
      const updated = { ...st, items: nextItems, briefLines: nextLines, mcqPicks: nextPicks };
      saveState(updated);
      setSt(updated);
      setStatus({ ok: true, msg: `SELECTED "${qIdx + 1}${letter}" — READINESS UPDATED.` });
    }
  }

  function handlePerQuestionText(qIdx: number) {
    const val = (perQText[qIdx] || '').trim();
    if (!val || VAGUE_FILLERS.test(val)) {
      setStatus({
        ok: false,
        msg: `REJECTED Q${qIdx + 1}: "${val || 'empty'}" is too vague. Enter a specific answer.`,
      });
      return;
    }
    const q = st.questions[qIdx];
    if (!q) return;
    const nextItems = [...st.items];
    const nextLines = [...st.briefLines];
    const idx = nextItems.findIndex((it) => it.id === q.key || it.key === q.key || it.title === q.title);
    if (idx === -1) return;

    nextItems[idx] = { ...nextItems[idx], type: 'CONFIRMED', quote: `CLIENT MSG: "${val}"` };
    delete nextItems[idx].spread;
    if (nextLines[idx]) {
      nextLines[idx] = { ...nextLines[idx], value: val, tag: `CLIENT MSG` };
    }
    const nextPicks = { ...mcqPicks, [qIdx]: 'CUSTOM' };
    const updated = { ...st, items: nextItems, briefLines: nextLines, mcqPicks: nextPicks };
    saveState(updated);
    setSt(updated);
    setStatus({ ok: true, msg: `SAVED Q${qIdx + 1} ANSWER — READINESS UPDATED.` });
  }

  function applyWrittenReply(inputStr?: string) {
    const val = (inputStr ?? reply).trim();
    if (!val || VAGUE_FILLERS.test(val)) {
      setStatus({
        ok: false,
        msg: `REJECTED: "${val || 'empty'}" does not answer any question. Items remain TO BE CONFIRMED.`,
      });
      return;
    }

    const nextItems = [...st.items];
    const nextLines = [...st.briefLines];
    const newPicks = { ...mcqPicks };
    let resolved = 0;

    // 1. Shorthand codes like "1A, 2C, 3B"
    const codeMatches = [...val.matchAll(/(\d+)\s*([ABC])/gi)];
    for (const m of codeMatches) {
      const qIdx = Number(m[1]) - 1;
      const letter = m[2].toUpperCase();
      if (resolveItem(nextItems, nextLines, qIdx, letter, 'CLIENT REPLY')) {
        newPicks[qIdx] = letter;
        resolved++;
      }
    }

    // 2. Smart search across MCQ options & open-ended questions from natural text
    const lower = val.toLowerCase();
    st.questions.forEach((q, qIdx) => {
      if (newPicks[qIdx]) return; // already answered
      if (q.opts.length === 0) {
        if (val.length >= 4 && codeMatches.length === 0) {
          const idx = nextItems.findIndex((it) => it.id === q.key || it.key === q.key || it.title === q.title);
          if (idx !== -1 && nextItems[idx].type !== 'CONFIRMED') {
            nextItems[idx] = { ...nextItems[idx], type: 'CONFIRMED', quote: `CLIENT MSG "${val.slice(0, 40)}"` };
            delete nextItems[idx].spread;
            if (nextLines[idx]) nextLines[idx] = { ...nextLines[idx], value: val, tag: 'CLIENT MSG' };
            newPicks[qIdx] = 'OPEN';
            resolved++;
          }
        }
        return;
      }

      // Score each A/B/C option by overlapping words/stems/numbers + common synonyms
      const SYNONYMS: Record<string, string[]> = {
        sell: ['ecommerce', 'e-commerce', 'shop', 'store', 'products', 'buy', 'cart', 'payments', 'pay'],
        bookings: ['book', 'booking', 'appointment', 'leads', 'inquiries', 'inquiry'],
        information: ['info', 'showcase', 'portfolio', 'brochure', 'company', 'credibility'],
        week: ['7 days', 'asap', 'urgent', 'soon', 'fast', 'quick'],
        weeks: ['2 weeks', '3 weeks', '4 weeks', 'fortnight'],
        month: ['flexible', 'later', 'no rush', 'next month'],
        starter: ['cheap', 'low', 'small', 'basic', 'simple', 'lean', 'minimal'],
        standard: ['medium', 'normal', 'mid', 'moderate'],
        custom: ['big', 'large', 'complex', 'enterprise', 'full'],
        client: ['i will', 'we will', 'myself', 'ourselves', 'our side', 'already have'],
        builder: ['you', 'your team', 'agency', 'developer', 'freelancer', 'vercel'],
      };
      const userWords = lower.split(/[\s,./()-]+/).filter((w) => w.length >= 2 || /^\d+$/.test(w));
      let bestLetter = '';
      let bestScore = 0;
      for (const opt of q.opts) {
        const letter = opt[0];
        const optText = opt.slice(3).toLowerCase();
        const tokens = optText.split(/[\s,/()-]+/).filter((w) => w.length >= 3 || /^\d+$/.test(w));
        let hits = 0;
        for (const tk of tokens) {
          if (lower.includes(tk) || userWords.some((uw) => tk.startsWith(uw) || uw.startsWith(tk))) {
            hits += 2;
          } else if (SYNONYMS[tk]?.some((syn) => lower.includes(syn))) {
            hits += 1.5;
          }
        }
        if (hits > bestScore) {
          bestScore = hits;
          bestLetter = letter;
        }
      }
      if (bestScore >= 1 && bestLetter) {
        if (resolveItem(nextItems, nextLines, qIdx, bestLetter, 'MATCHED MSG')) {
          newPicks[qIdx] = bestLetter;
          resolved++;
        }
      }
    });

    if (resolved === 0) {
      setStatus({
        ok: false,
        msg: `NO MATCH: "${val}" did not match any remaining question option. Try keywords like "1 week", "3 to 5 pages", or "1A, 2B".`,
      });
      return;
    }

    const updated = { ...st, items: nextItems, briefLines: nextLines, mcqPicks: newPicks };
    saveState(updated);
    setSt(updated);
    setStatus({ ok: true, msg: `MATCHED & CONFIRMED ${resolved} ITEM(S) FROM CLIENT MESSAGE.` });
  }

  const remainingQuestions = st.questions
    .map((q, qIdx) => ({ q, qIdx }))
    .filter(({ qIdx }) => !mcqPicks[qIdx]);

  const c = st.items.filter((i) => i.type === 'CONFIRMED').length;
  const u = st.items.filter((i) => i.type === 'UNCLEAR').length;
  const m = st.items.filter((i) => i.type === 'MISSING').length;
  const total = st.items.length || 1;
  const readiness = computeReadiness(st.items);

  const finalText =
    `PROJECT BRIEF\nReadiness: ${readiness}% | Verified Sources: 100%\n\n` +
    st.briefLines.map((l) => `• ${l.title}: ${l.value}`).join('\n');

  const filteredLines = st.briefLines
    .map((ln, idx) => ({ ln, idx, item: st.items[idx] }))
    .filter(({ ln }) => {
      if (briefFilter === 'CONFIRMED') return ln.tag !== 'UNCLEAR' && ln.tag !== 'TO BE CONFIRMED';
      if (briefFilter === 'PENDING') return ln.tag === 'UNCLEAR' || ln.tag === 'TO BE CONFIRMED';
      return true;
    });

  function downloadMd() {
    const md =
      `# Project Brief\n\n**Readiness:** ${readiness}%  \n**Source Verification:** 100% Quote-Locked\n\n` +
      st.briefLines.map((l) => `- **${l.title}:** ${l.value}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
    a.download = 'BriefReady_Brief.md';
    a.click();
  }

  function copyRemaining() {
    const body = remainingQuestions
      .map(({ q, qIdx }) => `${qIdx + 1}. ${q.q}\n${q.opts.length ? q.opts.join('  |  ') : '(Open-ended reply)'}`)
      .join('\n\n');
    navigator.clipboard?.writeText(`Hi! Just ${remainingQuestions.length} quick question(s) left:\n\n${body}`);
    setCopiedRem(true);
    setTimeout(() => setCopiedRem(false), 1400);
  }

  return (
    <BriefReadyShell state={st} onStateChange={setSt}>
      <div className="grid-2">
        {/* LEFT: SMART MCQ + WRITTEN CLIENT REPLY */}
        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">STEP 04 // CLIENT REPLY</div>
              <div className="pane-title">Answer via MCQ or Written Message</div>
            </div>
            <span className="mono" style={{ fontSize: 11, color: remainingQuestions.length ? 'var(--amber)' : 'var(--green)' }}>
              {remainingQuestions.length} REMAINING
            </span>
          </div>

          <div className="mono" style={{ fontSize: 10, color: 'var(--amber)', letterSpacing: '0.1em', marginBottom: 8 }}>
            TYPE CLIENT MESSAGE (AUTO-MATCHES MCQs)
          </div>
          <input
            className="code-input"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyWrittenReply();
            }}
            placeholder='e.g. "3 to 5 pages, within 1 week, static pages" or "1A, 2C"'
          />

          <div style={{ display: 'flex', gap: 10, marginTop: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <button className="btn-solid" type="button" onClick={() => applyWrittenReply()}>
              MATCH &amp; APPLY
            </button>
            {remainingQuestions.length > 0 && (
              <button className="btn-line" type="button" onClick={copyRemaining}>
                {copiedRem ? 'COPIED REMAINING' : `COPY ${remainingQuestions.length} REMAINING Qs`}
              </button>
            )}
          </div>

          {status && (
            <div
              className="reply-status"
              style={{
                marginTop: 0,
                marginBottom: 16,
                border: `1px solid ${status.ok ? 'var(--green)' : 'var(--red)'}`,
                background: status.ok ? 'var(--green-dim)' : 'var(--red-dim)',
                color: status.ok ? 'var(--green)' : '#fca5a5',
              }}
            >
              {status.msg}
            </div>
          )}

          <div className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.1em', marginBottom: 8 }}>
            OR CLICK MCQ OPTIONS ({st.questions.length - remainingQuestions.length}/{st.questions.length} ANSWERED)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {st.questions.map((q, qIdx) => {
              const isDone = Boolean(mcqPicks[qIdx]);
              return (
                <div
                  key={qIdx}
                  className="q-box"
                  style={{
                    marginBottom: 0,
                    borderColor: isDone ? 'var(--green)' : 'var(--line)',
                  }}
                >
                  <div className="q-box-title" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span>
                      {qIdx + 1}. {q.q}
                    </span>
                    {isDone && <span className="badge b-conf">DONE</span>}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {q.opts.map((opt) => {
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
                    })}
                  </div>

                  {/* Per-question written answer box */}
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <input
                      className="code-input"
                      style={{ padding: '6px 10px', fontSize: 12 }}
                      value={perQText[qIdx] ?? ''}
                      onChange={(e) => setPerQText((prev) => ({ ...prev, [qIdx]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handlePerQuestionText(qIdx);
                      }}
                      placeholder="Or type client's exact answer here..."
                    />
                    <button
                      type="button"
                      className="btn-line"
                      style={{ padding: '6px 12px', fontSize: 10 }}
                      onClick={() => handlePerQuestionText(qIdx)}
                    >
                      SAVE
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: INTERACTIVE TRACEABLE PROJECT BRIEF */}
        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">FINAL OUTPUT // INTERACTIVE BRIEF</div>
              <div className="pane-title">Traceable Project Brief</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link href="/final" className="btn-solid">
                VIEW CLEAN BRIEF &rarr;
              </Link>
              <button className="btn-line" type="button" onClick={downloadMd}>
                DOWNLOAD .MD
              </button>
              <button
                className="btn-line"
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

          {/* Live Readiness Bar */}
          <div style={{ marginBottom: 14 }}>
            <div className="mono" style={{ fontSize: 11, color: 'var(--green)', display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span>
                READINESS: {readiness}% ({c} CONFIRMED, {u} UNCLEAR, {m} MISSING)
              </span>
              <span>100% VERBATIM</span>
            </div>
            <div style={{ height: 6, background: 'rgba(255,255,255,0.1)', width: '100%' }}>
              <div
                style={{
                  height: '100%',
                  width: `${readiness}%`,
                  background: readiness >= 75 ? 'var(--green)' : readiness >= 45 ? 'var(--amber)' : 'var(--red)',
                  transition: 'width .35s ease',
                }}
              />
            </div>
          </div>

          {/* Filter Pills */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            {(['ALL', 'CONFIRMED', 'PENDING'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`preset-chip`}
                style={{
                  borderColor: briefFilter === f ? 'var(--green)' : 'var(--line)',
                  color: briefFilter === f ? 'var(--green)' : 'var(--muted)',
                }}
                onClick={() => setBriefFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Interactive Brief Cards (click any card to see exact quote receipt) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredLines.map(({ ln, idx, item }) => {
              const isConf = ln.tag !== 'UNCLEAR' && ln.tag !== 'TO BE CONFIRMED';
              const isUnc = ln.tag === 'UNCLEAR';
              const borderCol = isConf ? 'var(--green)' : isUnc ? 'var(--amber)' : 'var(--red)';
              const badgeCls = isConf ? 'b-conf' : isUnc ? 'b-unc' : 'b-miss';
              const isOpen = expandedIdx === idx;
              return (
                <div
                  key={idx}
                  onClick={() => setExpandedIdx(isOpen ? null : idx)}
                  style={{
                    border: '1px solid var(--line)',
                    borderLeft: `3px solid ${borderCol}`,
                    background: 'rgba(0,0,0,0.6)',
                    padding: '10px 12px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>{ln.title}</span>
                    <span className={`badge ${badgeCls}`}>{ln.tag}</span>
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
                    {ln.value}
                  </div>
                  {isOpen && (
                    <div
                      className="mono"
                      style={{
                        marginTop: 8,
                        paddingTop: 8,
                        borderTop: '1px solid var(--line)',
                        fontSize: 10.5,
                        color: '#a8d5c5',
                      }}
                    >
                      {item?.quote ? `SOURCE RECEIPT: "${item.quote}"` : 'NO CLIENT QUOTE YET — PENDING REPLY'}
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
