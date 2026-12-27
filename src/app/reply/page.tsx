'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { decodePortalPayload, encodeReplyCode, type PortalPayload, type PortalReplyBundle } from '@/lib/briefready/portal';

function ReplyPortalInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('p') || '';
  const sidParam = searchParams.get('sid') || '';
  const decodedPayload = useMemo(() => (token ? decodePortalPayload(token) : null), [token]);
  const [remotePayload, setRemotePayload] = useState<PortalPayload | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(Boolean(!token && sidParam));
  const payload = decodedPayload ?? remotePayload;

  useEffect(() => {
    if (decodedPayload || !sidParam) return;
    setLoadingRemote(true);
    fetch(`/api/portal?sid=${encodeURIComponent(sidParam)}&kind=questions`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.found && d.payload) setRemotePayload(d.payload as PortalPayload);
      })
      .catch(() => {})
      .finally(() => setLoadingRemote(false));
  }, [decodedPayload, sidParam]);

  const [picks, setPicks] = useState<Record<number, { letter?: string; text: string }>>({});
  const [customInputs, setCustomInputs] = useState<Record<number, string>>({});
  const [note, setNote] = useState('');
  const [replyCode, setReplyCode] = useState('');
  const [sending, setSending] = useState(false);
  const [directStatus, setDirectStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (loadingRemote) {
    return (
      <div className="br-shell" style={{ maxWidth: 680, margin: '40px auto', padding: '0 16px' }}>
        <div className="pane" style={{ padding: 28, textAlign: 'center' }}>
          Loading questions...
        </div>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="br-shell" style={{ maxWidth: 680, margin: '40px auto', padding: '0 16px' }}>
        <div className="pane" style={{ padding: 28, textAlign: 'center' }}>
          <img src="/br-logo.png" alt="BriefReady" style={{ height: 34, margin: '0 auto 14px', display: 'block' }} />
          <div className="mono" style={{ fontSize: 11, color: 'var(--red)', letterSpacing: '0.12em' }}>
            INVALID OR EXPIRED REPLY LINK
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 400, marginTop: 8 }}>Could not load clarification questions</h1>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 8 }}>
            Ask your freelancer to regenerate a Client Reply Link from Step 04 of BriefReady.
          </p>
          <div style={{ marginTop: 18 }}>
            <Link href="/paste" className="btn-solid">
              OPEN BRIEFREADY &rarr;
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const answeredCount = Object.keys(picks).length;
  const totalCount = payload.questions.length;

  function toggleOption(qIdx: number, opt: string) {
    const letter = opt.slice(0, 1);
    const text = opt.slice(3);
    setPicks((prev) => {
      if (prev[qIdx]?.letter === letter) {
        const next = { ...prev };
        delete next[qIdx];
        return next;
      }
      return { ...prev, [qIdx]: { letter, text } };
    });
    setReplyCode('');
  }

  const VAGUE_FILLERS = /^(ok(?:ay)?|yes|yep|yeah|no|nah|cool|fine|sure|thanks?|thank you|sounds good|got it)[!.\s]*$/i;

  function setCustomAnswer(qIdx: number, text: string) {
    setCustomInputs((prev) => ({ ...prev, [qIdx]: text }));
    setPicks((prev) => {
      const trimmed = text.trim();
      if (!trimmed || VAGUE_FILLERS.test(trimmed)) {
        const next = { ...prev };
        delete next[qIdx];
        return next;
      }
      return { ...prev, [qIdx]: { text: trimmed } };
    });
    setReplyCode('');
  }

  async function sendAnswers() {
    if (!payload) return;
    setSending(true);
    setDirectStatus(null);
    const bundle: PortalReplyBundle = {
      v: 1,
      answers: picks,
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    const code = encodeReplyCode(bundle);
    setReplyCode(code);

    // 1. Instant same-browser sync (BroadcastChannel + localStorage)
    try {
      if (payload.sid) {
        localStorage.setItem(`briefready_portal_reply_${payload.sid}`, JSON.stringify(bundle));
      }
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('briefready_portal_sync');
        ch.postMessage({ sid: payload.sid, bundle });
        ch.close();
      }
    } catch {}

    // 2. Cross-device relay via /api/portal
    if (payload.sid) {
      try {
        const res = await fetch('/api/portal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sid: payload.sid, bundle }),
        });
        if (res.ok) {
          setDirectStatus('Sent directly to your freelancer\'s BriefReady page! (Backup code also ready below.)');
        } else {
          setDirectStatus('Direct transfer unavailable — please copy the backup code or send via WhatsApp below.');
        }
      } catch {
        setDirectStatus('Offline/network issue — please copy the backup code or send via WhatsApp below.');
      }
    } else {
      setDirectStatus('Backup code ready — send it to your freelancer below.');
    }
    setSending(false);
  }

  const whatsappText = replyCode
    ? `Hi! Here are my BriefReady answers (${answeredCount}/${totalCount}):\n\n` +
      payload.questions
        .map((q, i) => (picks[i] ? `${i + 1}. ${picks[i].letter ? picks[i].letter + ') ' : ''}${picks[i].text}` : null))
        .filter(Boolean)
        .join('\n') +
      (note.trim() ? `\n\nNote: ${note.trim()}` : '') +
      `\n\nVerified BriefReady Code:\n${replyCode}`
    : '';

  return (
    <div style={{ maxWidth: 760, margin: '24px auto', padding: '0 16px 60px' }}>
      <div className="pane" style={{ padding: 24 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            borderBottom: '1px solid var(--line)',
            paddingBottom: 14,
            marginBottom: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/br-logo.png" alt="BriefReady" style={{ height: 28, width: 'auto' }} />
            <div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--green)', letterSpacing: '0.12em' }}>
                CLIENT REPLY PORTAL // ZERO LOGIN
              </div>
              <div style={{ fontSize: 17, fontWeight: 500 }}>{payload.projectTitle}</div>
            </div>
          </div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--green)' }}>
            {answeredCount} / {totalCount} ANSWERED
          </div>
        </div>

        {payload.rawPreview && (
          <div
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--line)',
              padding: '10px 12px',
              marginBottom: 18,
              fontSize: 12,
              color: '#cbd5d5',
            }}
          >
            <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 4 }}>
              YOUR ORIGINAL REQUEST
            </div>
            &ldquo;{payload.rawPreview}
            {payload.rawPreview.length >= 260 ? '...' : ''}&rdquo;
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {payload.questions.map((q, qIdx) => {
            const picked = picks[qIdx];
            return (
              <div
                key={q.key}
                style={{
                  border: '1px solid var(--line)',
                  borderLeft: picked ? '3px solid var(--green)' : '3px solid var(--amber)',
                  padding: 14,
                  background: 'rgba(0,0,0,0.45)',
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 10 }}>
                  {qIdx + 1}. {q.q}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {q.opts.map((opt) => {
                    const letter = opt.slice(0, 1);
                    const isPicked = picked?.letter === letter;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleOption(qIdx, opt)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          border: isPicked ? '1px solid var(--green)' : '1px solid var(--line)',
                          background: isPicked ? 'rgba(27, 138, 90, 0.22)' : 'rgba(255,255,255,0.03)',
                          color: 'var(--text)',
                          cursor: 'pointer',
                          fontSize: 13,
                        }}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  className="brief-edit"
                  style={{ width: '100%', marginTop: 10, fontSize: 12 }}
                  placeholder="Or type your own short answer..."
                  value={customInputs[qIdx] ?? ''}
                  onChange={(e) => setCustomAnswer(qIdx, e.target.value)}
                />
                {customInputs[qIdx] && VAGUE_FILLERS.test(customInputs[qIdx].trim()) && (
                  <div className="mono" style={{ fontSize: 10, color: 'var(--amber)', marginTop: 4 }}>
                    Too vague (&ldquo;{customInputs[qIdx].trim()}&rdquo;) — please enter a specific answer.
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 16 }}>
          <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 6 }}>
            CLIENT NOTE FOR FREELANCER (OPTIONAL)
          </div>
          <textarea
            className="brief-edit"
            style={{ width: '100%', minHeight: 68, fontSize: 12.5, resize: 'vertical' }}
            placeholder="Add any extra instructions, preferences, or notes for the freelancer..."
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setReplyCode('');
              setDirectStatus(null);
            }}
          />
        </div>

        <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-solid"
            onClick={sendAnswers}
            disabled={(answeredCount === 0 && !note.trim()) || sending}
          >
            {sending ? 'SENDING ANSWERS...' : `SEND ANSWERS TO FREELANCER (${answeredCount}/${totalCount})`}
          </button>
        </div>

        {directStatus && (
          <div
            className="mono"
            style={{
              marginTop: 12,
              padding: '10px 12px',
              border: '1px solid var(--green)',
              background: 'rgba(27, 138, 90, 0.14)',
              fontSize: 11,
              color: 'var(--green)',
            }}
          >
            {directStatus}
          </div>
        )}

        {replyCode && (
          <div
            style={{
              marginTop: 14,
              border: '1px solid var(--line)',
              background: 'rgba(0,0,0,0.45)',
              padding: 14,
            }}
          >
            <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 6 }}>
              BACKUP REPLY CODE (IF DIRECT TRANSFER DID NOT ARRIVE)
            </div>
            <div
              className="mono"
              style={{
                fontSize: 11,
                wordBreak: 'break-all',
                background: 'rgba(0,0,0,0.45)',
                padding: 10,
                border: '1px solid var(--line)',
              }}
            >
              {replyCode}
            </div>
            <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-solid"
                onClick={() => {
                  navigator.clipboard?.writeText(replyCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? 'COPIED CODE!' : 'COPY REPLY CODE'}
              </button>
              <a
                className="btn-line"
                href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                SEND VIA WHATSAPP &rarr;
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReplyPortalPage() {
  return (
    <Suspense
      fallback={
        <div style={{ maxWidth: 680, margin: '40px auto', padding: 24, textAlign: 'center', color: 'var(--muted)' }}>
          Loading Client Reply Portal...
        </div>
      }
    >
      <ReplyPortalInner />
    </Suspense>
  );
}
