'use client';

import { Copy, ExternalLink, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  decodeReplyCode,
  encodePortalPayload,
  type PortalReplyBundle,
} from '@/lib/briefready/portal';
import type { ProjectWorkspace } from '@/lib/briefready/workspaceDb';

const VAGUE_FILLERS =
  /^(ok(?:ay)?|yes|yep|yeah|no|nah|cool|fine|sure|thanks?|thank you|sounds good|got it)[!.\s]*$/i;

interface ClientRepliesProps {
  workspace: ProjectWorkspace;
  onUpdateState: (
    updater: (ws: ProjectWorkspace) => ProjectWorkspace,
    event?: {
      type: 'portal_shared' | 'client_reply_received';
      description: string;
      actor?: string;
    }
  ) => Promise<void>;
}

export function ClientReplies({ workspace, onUpdateState }: ClientRepliesProps) {
  const { state } = workspace;
  const mcqPicks = state.mcqPicks ?? {};
  const [replyInput, setReplyInput] = useState('');
  const [perQText, setPerQText] = useState<Record<number, string>>({});
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const applyPortalBundle = useCallback(
    async (bundle: PortalReplyBundle, sourceLabel: string) => {
      const nextItems = [...state.items];
      const nextLines = [...state.briefLines];
      const nextPicks = { ...(state.mcqPicks ?? {}) };
      let resolved = 0;

      for (const [idxStr, ans] of Object.entries(bundle.answers || {})) {
        const qIdx = Number(idxStr);
        const q = state.questions[qIdx];
        if (!q || !ans?.text) continue;
        if (!ans.letter && VAGUE_FILLERS.test(ans.text.trim())) continue;

        const opt = ans.letter
          ? q.opts.find((o) => o.startsWith(ans.letter + ')'))
          : undefined;
        const idx = nextItems.findIndex(
          (it) => it.id === q.key || it.key === q.key || it.title === q.title
        );
        if (idx === -1) continue;

        if (ans.letter && opt) {
          nextItems[idx] = {
            ...nextItems[idx],
            type: 'CONFIRMED',
            quote: `CLIENT PORTAL "${qIdx + 1}${ans.letter}"`,
          };
          delete nextItems[idx].spread;
          if (nextLines[idx]) {
            nextLines[idx] = {
              ...nextLines[idx],
              value: opt.slice(3),
              tag: `CLIENT PORTAL "${qIdx + 1}${ans.letter}"`,
            };
          }
          nextPicks[qIdx] = ans.letter;
          resolved++;
        } else {
          nextItems[idx] = {
            ...nextItems[idx],
            type: 'CONFIRMED',
            quote: `CLIENT PORTAL: "${ans.text}"`,
          };
          delete nextItems[idx].spread;
          if (nextLines[idx]) {
            nextLines[idx] = {
              ...nextLines[idx],
              value: ans.text,
              tag: 'CLIENT PORTAL',
            };
          }
          nextPicks[qIdx] = 'CUSTOM';
          resolved++;
        }
      }

      const noteText =
        typeof bundle.note === 'string' && bundle.note.trim()
          ? bundle.note.trim()
          : state.clientNote;

      if (resolved > 0 || (noteText && noteText !== state.clientNote)) {
        await onUpdateState(
          (ws) => ({
            ...ws,
            state: {
              ...ws.state,
              items: nextItems,
              briefLines: nextLines,
              mcqPicks: nextPicks,
              ...(noteText ? { clientNote: noteText } : {}),
            },
          }),
          {
            type: 'client_reply_received',
            description: `${sourceLabel}: applied ${resolved} client answer(s)`,
            actor: 'Client Portal',
          }
        );
        setStatusMsg({
          ok: true,
          text: `${sourceLabel}: ${resolved} answer(s) applied.`,
        });
      }
    },
    [state, onUpdateState]
  );

  // Listen for live portal updates using existing /api/portal & BroadcastChannel
  useEffect(() => {
    const sid = state.portalSid;
    if (!sid || typeof window === 'undefined') return;

    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel('briefready_portal_sync');
      ch.onmessage = (ev) => {
        if (ev.data?.sid === sid && ev.data?.bundle) {
          applyPortalBundle(ev.data.bundle as PortalReplyBundle, 'DIRECT LIVE SYNC');
        }
      };
    }

    const poll = async () => {
      try {
        const res = await fetch(`/api/portal?sid=${encodeURIComponent(sid)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as { found?: boolean; bundle?: PortalReplyBundle };
        if (data.found && data.bundle) {
          applyPortalBundle(data.bundle, 'REMOTE PORTAL SYNC');
        }
      } catch {}
    };
    const timer = window.setInterval(poll, 5000);
    return () => {
      window.clearInterval(timer);
      ch?.close();
    };
  }, [state.portalSid, applyPortalBundle]);

  const portalUrl =
    typeof window !== 'undefined' && state.questions.length > 0
      ? `${window.location.origin}/reply?p=${encodeURIComponent(
          encodePortalPayload(state.raw, state.questions, workspace.name, state.portalSid)
        )}`
      : '';

  async function handleMcqPick(qIdx: number, letter: string) {
    const q = state.questions[qIdx];
    if (!q) return;
    const opt = q.opts.find((o) => o.startsWith(letter + ')'));
    if (!opt) return;

    const nextItems = [...state.items];
    const nextLines = [...state.briefLines];
    const idx = nextItems.findIndex(
      (it) => it.id === q.key || it.key === q.key || it.title === q.title
    );
    if (idx === -1) return;

    nextItems[idx] = {
      ...nextItems[idx],
      type: 'CONFIRMED',
      quote: `CLIENT MCQ "${qIdx + 1}${letter}"`,
    };
    delete nextItems[idx].spread;
    if (nextLines[idx]) {
      nextLines[idx] = {
        ...nextLines[idx],
        value: opt.slice(3),
        tag: `CLIENT MCQ "${qIdx + 1}${letter}"`,
      };
    }

    await onUpdateState(
      (ws) => ({
        ...ws,
        state: {
          ...ws.state,
          items: nextItems,
          briefLines: nextLines,
          mcqPicks: { ...(ws.state.mcqPicks ?? {}), [qIdx]: letter },
        },
      }),
      {
        type: 'client_reply_received',
        description: `Clarification Q${qIdx + 1} answered (${letter})`,
        actor: 'Developer',
      }
    );
    setStatusMsg({ ok: true, text: `Saved answer ${qIdx + 1}${letter}.` });
  }

  async function handlePerQuestionCustom(qIdx: number) {
    const val = (perQText[qIdx] || '').trim();
    if (!val || VAGUE_FILLERS.test(val)) {
      setStatusMsg({
        ok: false,
        text: `Rejected Q${qIdx + 1}: "${val || 'empty'}" is too vague. Provide a concrete answer.`,
      });
      return;
    }
    const q = state.questions[qIdx];
    if (!q) return;
    const nextItems = [...state.items];
    const nextLines = [...state.briefLines];
    const idx = nextItems.findIndex(
      (it) => it.id === q.key || it.key === q.key || it.title === q.title
    );
    if (idx === -1) return;

    nextItems[idx] = {
      ...nextItems[idx],
      type: 'CONFIRMED',
      quote: `CLIENT MSG: "${val}"`,
    };
    delete nextItems[idx].spread;
    if (nextLines[idx]) {
      nextLines[idx] = { ...nextLines[idx], value: val, tag: 'CLIENT MSG' };
    }

    await onUpdateState(
      (ws) => ({
        ...ws,
        state: {
          ...ws.state,
          items: nextItems,
          briefLines: nextLines,
          mcqPicks: { ...(ws.state.mcqPicks ?? {}), [qIdx]: 'CUSTOM' },
        },
      }),
      {
        type: 'client_reply_received',
        description: `Recorded written answer for Q${qIdx + 1}`,
        actor: 'Developer',
      }
    );
    setStatusMsg({ ok: true, text: `Saved written answer for Q${qIdx + 1}.` });
  }

  async function handleApplyReplyCode() {
    const val = replyInput.trim();
    if (!val || VAGUE_FILLERS.test(val)) {
      setStatusMsg({
        ok: false,
        text: `Rejected: "${val || 'empty'}" does not answer any question.`,
      });
      return;
    }

    const decoded = decodeReplyCode(val);
    if (decoded) {
      await applyPortalBundle(decoded, 'PORTAL REPLY CODE');
      setReplyInput('');
      return;
    }

    // Letter codes like "1A, 2B"
    const matches = [...val.matchAll(/(\d+)\s*([ABC])/gi)];
    if (!matches.length) {
      setStatusMsg({
        ok: false,
        text: 'Paste a BR3:... portal code or letter choices like "1A, 2B".',
      });
      return;
    }

    const nextItems = [...state.items];
    const nextLines = [...state.briefLines];
    const nextPicks = { ...mcqPicks };
    let count = 0;

    for (const m of matches) {
      const qIdx = Number(m[1]) - 1;
      const letter = m[2].toUpperCase();
      const q = state.questions[qIdx];
      const opt = q?.opts.find((o) => o.startsWith(letter + ')'));
      if (!q || !opt) continue;
      const idx = nextItems.findIndex(
        (it) => it.id === q.key || it.key === q.key || it.title === q.title
      );
      if (idx === -1) continue;
      nextItems[idx] = {
        ...nextItems[idx],
        type: 'CONFIRMED',
        quote: `CLIENT REPLY "${qIdx + 1}${letter}"`,
      };
      delete nextItems[idx].spread;
      if (nextLines[idx]) {
        nextLines[idx] = {
          ...nextLines[idx],
          value: opt.slice(3),
          tag: `CLIENT REPLY "${qIdx + 1}${letter}"`,
        };
      }
      nextPicks[qIdx] = letter;
      count++;
    }

    if (count > 0) {
      await onUpdateState(
        (ws) => ({
          ...ws,
          state: { ...ws.state, items: nextItems, briefLines: nextLines, mcqPicks: nextPicks },
        }),
        {
          type: 'client_reply_received',
          description: `Applied ${count} reply choice(s)`,
          actor: 'Client',
        }
      );
      setStatusMsg({ ok: true, text: `Applied ${count} answer(s).` });
      setReplyInput('');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Portal Link & Sync Card */}
      <div className="br-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <div>
          <div className="br-kicker">CLIENT CLARIFICATION PORTAL</div>
          <h2 className="br-section-title">
            {Object.keys(mcqPicks).length}/{state.questions.length} Questions Resolved
          </h2>
          <div className="mono" style={{ fontSize: 10.5, color: 'var(--br-muted)', marginTop: 4 }}>
            {workspace.portalSharedAt
              ? `Shared on ${new Date(workspace.portalSharedAt).toLocaleString()}`
              : 'Share the portal link so your client can pick A/B/C options without logging in.'}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {portalUrl && (
            <>
              <button
                type="button"
                className="br-btn-primary"
                onClick={async () => {
                  navigator.clipboard?.writeText(portalUrl);
                  setCopiedLink(true);
                  await onUpdateState(
                    (ws) => ({ ...ws, portalSharedAt: new Date().toISOString() }),
                    {
                      type: 'portal_shared',
                      description: 'Shareable Client Reply Portal link copied',
                      actor: 'Developer',
                    }
                  );
                  setTimeout(() => setCopiedLink(false), 1500);
                }}
              >
                <Copy size={13} />
                <span>{copiedLink ? 'Copied Portal Link!' : 'Copy Client Portal Link'}</span>
              </button>
              <a
                href={portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="br-btn-secondary"
              >
                <span>Open Client Portal</span>
                <ExternalLink size={13} />
              </a>
            </>
          )}
          {state.portalSid && (
            <button
              type="button"
              className="br-btn-secondary"
              onClick={async () => {
                const res = await fetch(`/api/portal?sid=${encodeURIComponent(state.portalSid!)}`, {
                  cache: 'no-store',
                });
                const data = (await res.json()) as { found?: boolean; bundle?: PortalReplyBundle };
                if (data.found && data.bundle) {
                  await applyPortalBundle(data.bundle, 'MANUAL PORTAL SYNC');
                } else {
                  setStatusMsg({ ok: false, text: 'No remote client reply received yet for this session.' });
                }
              }}
            >
              <RefreshCw size={13} />
              <span>Sync Now</span>
            </button>
          )}
        </div>
      </div>

      {/* Paste Reply Code / Shorthand */}
      <div className="br-card">
        <div className="br-kicker" style={{ marginBottom: 8 }}>APPLY REPLY CODE OR LETTER ANSWERS</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            value={replyInput}
            onChange={(e) => setReplyInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleApplyReplyCode();
            }}
            placeholder='Paste BR3:... reply code or shorthand like "1A, 2C"'
            style={{
              flex: 1,
              minWidth: 240,
              background: '#080b09',
              border: '1px solid var(--br-line)',
              padding: '9px 12px',
              color: 'var(--br-text)',
              fontSize: 13,
            }}
          />
          <button type="button" className="br-btn-primary" onClick={handleApplyReplyCode}>
            Apply Reply
          </button>
        </div>
        {statusMsg && (
          <div
            className="mono"
            style={{
              marginTop: 10,
              fontSize: 11,
              color: statusMsg.ok ? 'var(--br-emerald-hi)' : '#f4a4a4',
            }}
          >
            {statusMsg.text}
          </div>
        )}
      </div>

      {state.clientNote && (
        <div className="br-card" style={{ borderColor: 'var(--br-emerald-hi)' }}>
          <div className="br-kicker" style={{ marginBottom: 4 }}>CLIENT NOTE</div>
          <p style={{ fontSize: 13.5, color: 'var(--br-text)', lineHeight: 1.5 }}>{state.clientNote}</p>
        </div>
      )}

      {/* Question list */}
      <div className="br-card">
        <div className="br-kicker" style={{ marginBottom: 12 }}>CLARIFICATION QUESTIONS ({state.questions.length})</div>
        {state.questions.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--br-muted)' }}>
            No clarification questions in this workspace yet.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {state.questions.map((q, qIdx) => {
              const picked = mcqPicks[qIdx];
              return (
                <div
                  key={qIdx}
                  style={{
                    padding: 14,
                    border: `1px solid ${picked ? 'var(--br-emerald)' : 'var(--br-line)'}`,
                    background: 'rgba(8, 11, 9, 0.72)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>
                      {qIdx + 1}. {q.q}
                    </span>
                    <span className={`br-badge ${picked ? 'br-badge--emerald' : 'br-badge--gold'}`}>
                      {picked ? `ANSWERED (${picked})` : 'PENDING'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                    {q.opts.map((opt) => {
                      const letter = opt[0];
                      const active = picked === letter;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleMcqPick(qIdx, letter)}
                          style={{
                            padding: '6px 10px',
                            border: `1px solid ${active ? 'var(--br-emerald-hi)' : 'var(--br-line)'}`,
                            background: active ? 'var(--br-emerald-dim)' : '#080b09',
                            color: active ? 'var(--br-emerald-hi)' : 'var(--br-text)',
                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                            fontSize: 11.5,
                            fontWeight: 500,
                          }}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      value={perQText[qIdx] ?? ''}
                      onChange={(e) => setPerQText((p) => ({ ...p, [qIdx]: e.target.value }))}
                      placeholder="Or enter client's exact answer..."
                      style={{
                        flex: 1,
                        background: '#080b09',
                        border: '1px solid var(--br-line)',
                        padding: '7px 10px',
                        color: 'var(--br-text)',
                        fontSize: 12,
                      }}
                    />
                    <button
                      type="button"
                      className="br-btn-secondary"
                      style={{ padding: '6px 12px', fontSize: 10 }}
                      onClick={() => handlePerQuestionCustom(qIdx)}
                    >
                      Save
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
