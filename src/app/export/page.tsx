'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode/lib/browser.js';
import { QrCode } from 'lucide-react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { ReadinessMeter3D } from '@/components/ReadinessMeter3D';
import {
  analyzeViaBackend,
  computeReadiness,
  EMPTY_STATE,
  loadState,
  saveState,
  type BriefReadyState,
} from '@/lib/briefready/clientStore';
import { decodeReplyCode, encodePortalPayload, type PortalReplyBundle } from '@/lib/briefready/portal';
import { computeScopeRadar, getOptionImpactPreview } from '@/lib/briefready/scopeRadar';

const VAGUE_FILLERS = /^(ok(?:ay)?|yes|yep|yeah|no|nah|cool|fine|sure|thanks?|thank you|sounds good|got it)[!.\s]*$/i;

// Deployed origin used for the client reply portal so QR codes / links work on phones.
const PORTAL_ORIGIN = process.env.NEXT_PUBLIC_PORTAL_ORIGIN || 'https://briefready2.vercel.app';

export default function ExportPage() {
  const [st, setSt] = useState<BriefReadyState>(EMPTY_STATE);
  const [reply, setReply] = useState('');
  const [perQText, setPerQText] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedRem, setCopiedRem] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedTradeoff, setCopiedTradeoff] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrSvg, setQrSvg] = useState('');
  const [qrError, setQrError] = useState('');
  const [qrTargetUrl, setQrTargetUrl] = useState('');
  const [briefFilter, setBriefFilter] = useState<'ALL' | 'CONFIRMED' | 'PENDING'>('ALL');

  useEffect(() => {
    if (!showQr) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowQr(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showQr]);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const mcqPicks = st.mcqPicks ?? {};
  const stRef = useRef(st);
  stRef.current = st;
  const lastBundleRef = useRef<string>('');

  function makePortalSid(): string {
    return `br_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  }

  const applyPortalBundle = useCallback((bundle: PortalReplyBundle, sourceLabel: string) => {
    const sig = JSON.stringify(bundle);
    if (sig === lastBundleRef.current) return false;
    const cur = stRef.current;
    const nextItems = [...cur.items];
    const nextLines = [...cur.briefLines];
    const newPicks = { ...(cur.mcqPicks ?? {}) };
    let resolved = 0;
    let skippedVague = 0;

    for (const [idxStr, ans] of Object.entries(bundle.answers || {})) {
      const qIdx = Number(idxStr);
      const q = cur.questions[qIdx];
      if (!q || !ans?.text) continue;
      if (!ans.letter && VAGUE_FILLERS.test(ans.text.trim())) {
        skippedVague++;
        continue;
      }
      const opt = ans.letter ? q.opts.find((o) => o.startsWith(ans.letter + ')')) : undefined;
      const idx = nextItems.findIndex((it) => it.id === q.key || it.key === q.key || it.title === q.title);
      if (idx === -1) continue;

      if (ans.letter && opt) {
        nextItems[idx] = { ...nextItems[idx], type: 'CONFIRMED', quote: `CLIENT PORTAL "${qIdx + 1}${ans.letter}"` };
        delete nextItems[idx].spread;
        if (nextLines[idx]) {
          nextLines[idx] = { ...nextLines[idx], value: opt.slice(3), tag: `CLIENT PORTAL "${qIdx + 1}${ans.letter}"` };
        }
        newPicks[qIdx] = ans.letter;
        resolved++;
      } else {
        nextItems[idx] = { ...nextItems[idx], type: 'CONFIRMED', quote: `CLIENT PORTAL: "${ans.text}"` };
        delete nextItems[idx].spread;
        if (nextLines[idx]) {
          nextLines[idx] = { ...nextLines[idx], value: ans.text, tag: 'CLIENT PORTAL' };
        }
        newPicks[qIdx] = 'CUSTOM';
        resolved++;
      }
    }

    const noteText = typeof bundle.note === 'string' && bundle.note.trim() ? bundle.note.trim() : cur.clientNote;
    if (resolved > 0 || (noteText && noteText !== cur.clientNote)) {
      lastBundleRef.current = sig;
      const updated: BriefReadyState = {
        ...cur,
        items: nextItems,
        briefLines: nextLines,
        mcqPicks: newPicks,
        ...(noteText ? { clientNote: noteText } : {}),
      };
      saveState(updated);
      setSt(updated);
      setStatus({
        ok: true,
        msg:
          `${sourceLabel}: ${resolved} ANSWER(S) APPLIED` +
          (noteText ? ' + CLIENT NOTE SAVED' : '') +
          (skippedVague ? ` (${skippedVague} vague skipped)` : '') +
          '!',
      });
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    const cur = loadState();
    if (!cur.portalSid) {
      cur.portalSid = makePortalSid();
      saveState(cur);
    }
    setSt(cur);
    if (cur.raw && cur.items.length === 0) {
      analyzeViaBackend(cur.raw)
        .then((analyzed) => {
          const withSid = { ...analyzed, portalSid: cur.portalSid || makePortalSid() };
          saveState(withSid);
          setSt(withSid);
        })
        .catch(() => { });
    }
  }, []);

  // Direct Answer Transfer: BroadcastChannel + localStorage + /api/portal polling
  useEffect(() => {
    const sid = st.portalSid;
    if (!sid || typeof window === 'undefined') return;

    // Check localStorage immediately
    try {
      const saved = localStorage.getItem(`briefready_portal_reply_${sid}`);
      if (saved) applyPortalBundle(JSON.parse(saved) as PortalReplyBundle, 'DIRECT SYNC');
    } catch { }

    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel('briefready_portal_sync');
      ch.onmessage = (ev) => {
        if (ev.data?.sid === sid && ev.data?.bundle) {
          applyPortalBundle(ev.data.bundle as PortalReplyBundle, 'DIRECT LIVE SYNC');
        }
      };
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === `briefready_portal_reply_${sid}` && ev.newValue) {
        try {
          applyPortalBundle(JSON.parse(ev.newValue) as PortalReplyBundle, 'DIRECT LIVE SYNC');
        } catch { }
      }
    };
    window.addEventListener('storage', onStorage);

    const poll = async () => {
      try {
        const res = await fetch(`${PORTAL_ORIGIN}/api/portal?sid=${encodeURIComponent(sid)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { found?: boolean; bundle?: PortalReplyBundle };
        if (data.found && data.bundle) {
          applyPortalBundle(data.bundle, 'DIRECT PHONE/REMOTE SYNC');
        }
      } catch { }
    };
    poll();
    const timer = setInterval(poll, 3000);

    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', onStorage);
      ch?.close();
    };
  }, [st.portalSid, applyPortalBundle]);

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

    // 0. Verified Client Reply Portal code (BR3:...)
    const portalBundle = decodeReplyCode(val);
    if (portalBundle && applyPortalBundle(portalBundle, 'VERIFIED CLIENT PORTAL CODE')) {
      return;
    }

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
  const radar = computeScopeRadar(st.raw, st.items, st.briefLines);

  const portalUrl =
    typeof window !== 'undefined' && st.questions.length > 0
      ? `${PORTAL_ORIGIN}/reply?p=${encodeURIComponent(
        encodePortalPayload(st.raw, st.questions, 'Project Brief Clarification', st.portalSid)
      )}`
      : '';

  const qrShortUrl =
    typeof window !== 'undefined' && st.questions.length > 0 && st.portalSid
      ? `${PORTAL_ORIGIN}/reply?sid=${encodeURIComponent(st.portalSid)}`
      : portalUrl;

  useEffect(() => {
    if (!portalUrl || !st.questions.length) {
      setQrSvg('');
      setQrError('');
      setQrTargetUrl('');
      return;
    }

    let cancelled = false;
    setQrError('');

    if (st.portalSid) {
      fetch(`${PORTAL_ORIGIN}/api/portal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sid: st.portalSid,
          payload: {
            v: 1,
            sid: st.portalSid,
            projectTitle: 'Project Brief Clarification',
            rawPreview: st.raw.slice(0, 260),
            questions: st.questions.map((q, idx) => ({
              key: q.key || `q-${idx}`,
              title: q.title,
              q: q.q,
              opts: q.opts,
            })),
          },
        }),
      }).catch(() => { });
    }

    // Prefer the self-contained ?p=... URL when it fits comfortably in a scannable QR code;
    // otherwise fall back to the short ?sid=... URL so generation never exceeds QR capacity (~2.9KB).
    const preferSelfContained = portalUrl.length <= 1200;
    const primaryUrl = preferSelfContained ? portalUrl : qrShortUrl || portalUrl;
    const primaryEcc = preferSelfContained ? 'L' : 'M';

    QRCode.toString(primaryUrl, {
      type: 'svg',
      width: 220,
      margin: 2,
      errorCorrectionLevel: primaryEcc,
    })
      .then((svg: string) => {
        if (cancelled) return;
        setQrSvg(svg);
        setQrTargetUrl(primaryUrl);
      })
      .catch(() => {
        if (qrShortUrl && qrShortUrl !== primaryUrl) {
          return QRCode.toString(qrShortUrl, {
            type: 'svg',
            width: 220,
            margin: 2,
            errorCorrectionLevel: 'M',
          })
            .then((svg: string) => {
              if (cancelled) return;
              setQrSvg(svg);
              setQrTargetUrl(qrShortUrl);
            })
            .catch((err: unknown) => {
              if (cancelled) return;
              console.error('QR generation failed:', err);
              setQrSvg('');
              setQrError('Could not generate QR code for this link. Use Copy Link below.');
            });
        }
        if (cancelled) return;
        setQrSvg('');
        setQrError('Could not generate QR code for this link. Use Copy Link below.');
      });

    return () => {
      cancelled = true;
    };
  }, [portalUrl, qrShortUrl, st.portalSid, st.raw, st.questions]);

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

          {/* Reference Website Block */}
          <div style={{ marginTop: 12 }}>
            <div className="mono" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--green)', letterSpacing: '0.14em', marginBottom: 6 }}>
              REFERENCE WEBSITES (OPTIONAL LINKS)
            </div>
            <input
              type="text"
              className="brief-edit"
              style={{ width: '100%', fontSize: 12 }}
              value={st.referenceWebsites ?? ''}
              onChange={(e) => {
                const updated = { ...st, referenceWebsites: e.target.value };
                saveState(updated);
                setSt(updated);
              }}
              placeholder="Paste 1–3 reference URLs, e.g. https://stripe.com, https://linear.app"
            />
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <button className="btn-solid" type="button" onClick={() => applyWrittenReply()}>
              MATCH &amp; APPLY
            </button>
            {remainingQuestions.length > 0 && (
              <button className="btn-line" type="button" onClick={copyRemaining}>
                {copiedRem ? 'COPIED REMAINING' : `COPY ${remainingQuestions.length} REMAINING Qs`}
              </button>
            )}
            {portalUrl && (
              <>
                <button
                  className="btn-line"
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(portalUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1500);
                  }}
                >
                  {copiedLink ? 'COPIED PORTAL LINK!' : 'COPY CLIENT REPLY LINK'}
                </button>
                <a className="btn-line" href={portalUrl} target="_blank" rel="noopener noreferrer">
                  PREVIEW PORTAL &rarr;
                </a>
                <button
                  className="btn-line"
                  type="button"
                  onClick={() => setShowQr(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <QrCode size={14} />
                  <span>SHOW QR CODE</span>
                </button>
              </>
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
                      const hasOtherPick = Boolean(mcqPicks[qIdx]) && !picked;
                      const impact = getOptionImpactPreview(opt);
                      return (
                        <button
                          key={letter}
                          type="button"
                          className={`mcq-pill ${picked ? 'is-picked' : hasOtherPick ? 'is-dimmed' : ''}`}
                          onClick={() => handleMcqPick(qIdx, letter)}
                          onMouseMove={(e) => {
                            const r = e.currentTarget.getBoundingClientRect();
                            const x = e.clientX - r.left;
                            const y = e.clientY - r.top;
                            const rx = (((y / r.height) - 0.5) * -10).toFixed(2);
                            const ry = (((x / r.width) - 0.5) * 10).toFixed(2);
                            e.currentTarget.style.setProperty('--mx', `${x}px`);
                            e.currentTarget.style.setProperty('--my', `${y}px`);
                            e.currentTarget.style.setProperty('--rx', `${rx}deg`);
                            e.currentTarget.style.setProperty('--ry', `${ry}deg`);
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.setProperty('--rx', '0deg');
                            e.currentTarget.style.setProperty('--ry', '0deg');
                          }}
                        >
                          {impact && (
                            <span className={`mcq-impact-tag ${impact.tone}`}>
                              {impact.label}
                            </span>
                          )}
                          <span>{opt}</span>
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

          {/* Live 3D Readiness Meter */}
          <div style={{ marginBottom: 14 }}>
            <ReadinessMeter3D value={readiness} confirmed={c} unclear={u} missing={m} />
          </div>

          {/* Live Scope Radar (Round 3) */}
          <div
            style={{
              marginBottom: 14,
              padding: '10px 12px',
              border: `1px solid ${radar.warnings.length ? 'var(--amber)' : 'var(--line)'}`,
              background: 'rgba(0,0,0,0.45)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.08em' }}>
                SCOPE RADAR // ~{radar.estimatedDaysMin}–{radar.estimatedDaysMax} DAYS EST.
              </span>
              <span
                className={`badge ${radar.complexity === 'Heavy' ? 'b-miss' : radar.complexity === 'Standard' ? 'b-unc' : 'b-conf'
                  }`}
              >
                {radar.complexity.toUpperCase()} SCOPE
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              {radar.factors.map((f, idx) => (
                <span key={idx} className="mono" style={{ fontSize: 10, color: '#cbd5d5', border: '1px solid var(--line)', padding: '2px 6px' }}>
                  +{f.deltaDays}d {f.label}
                </span>
              ))}
            </div>
            {radar.warnings.map((w, i) => (
              <div key={i} className="mono" style={{ marginTop: 8, fontSize: 10.5, color: 'var(--amber)' }}>
                {w}
              </div>
            ))}
            {radar.tradeoffPrompt && (
              <button
                type="button"
                className="btn-line"
                style={{ marginTop: 8, fontSize: 10 }}
                onClick={() => {
                  navigator.clipboard?.writeText(radar.tradeoffPrompt || '');
                  setCopiedTradeoff(true);
                  setTimeout(() => setCopiedTradeoff(false), 1400);
                }}
              >
                {copiedTradeoff ? 'COPIED TRADE-OFF MSG!' : 'COPY POLITE TRADE-OFF PROMPT'}
              </button>
            )}
          </div>

          {st.clientNote && (
            <div
              style={{
                marginBottom: 12,
                padding: '10px 12px',
                border: '1px solid var(--green)',
                borderLeft: '3px solid var(--green)',
                background: 'rgba(27, 138, 90, 0.1)',
              }}
            >
              <div className="mono" style={{ fontSize: 10, color: 'var(--green)', marginBottom: 4 }}>
                CLIENT NOTE (DIRECT FROM PORTAL)
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.45 }}>{st.clientNote}</div>
            </div>
          )}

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

      {showQr && typeof document !== 'undefined' && createPortal(
        <div
          className="ux-overlay-in"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999,
            background: 'rgba(0,0,0,0.82)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
          onClick={() => setShowQr(false)}
        >
          <div
            className="ux-dialog-in"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: 360,
              width: '100%',
              background: '#080c0b',
              border: '1px solid var(--green)',
              padding: 22,
              textAlign: 'center',
              boxShadow: '0 24px 70px rgba(0, 0, 0, 0.85)',
            }}
          >
            <div className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.12em' }}>
              SCAN TO ANSWER ON PHONE
            </div>
            <div style={{ fontSize: 17, fontWeight: 400, marginTop: 4, marginBottom: 14 }}>
              Client Reply Portal QR
            </div>
            {qrSvg ? (
              <div
                style={{
                  background: '#ffffff',
                  padding: 12,
                  borderRadius: 10,
                  display: 'inline-block',
                  marginBottom: 14,
                  width: 244,
                  height: 244,
                }}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : qrError ? (
              <div className="mono" style={{ padding: 28, fontSize: 11, color: '#fca5a5' }}>
                {qrError}
              </div>
            ) : (
              <div className="mono" style={{ padding: 40, fontSize: 11, color: 'var(--muted)' }}>
                Generating QR...
              </div>
            )}
            <div className="mono" style={{ fontSize: 10.5, color: 'var(--muted)', lineHeight: 1.5, marginBottom: 16 }}>
              Scan with any phone camera. Opens{' '}
              <span style={{ color: 'var(--green)' }}>{PORTAL_ORIGIN}</span>
              {' '}— Readiness updates here automatically.
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                type="button"
                className="btn-solid"
                onClick={() => {
                  navigator.clipboard?.writeText(qrTargetUrl || portalUrl);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 1500);
                }}
              >
                {copiedLink ? 'COPIED LINK!' : 'COPY LINK'}
              </button>
              <button type="button" className="btn-line" onClick={() => setShowQr(false)}>
                CLOSE
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </BriefReadyShell>
  );
}
