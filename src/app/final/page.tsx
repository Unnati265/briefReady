'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { computeReadiness, loadState, type BriefReadyState } from '@/lib/briefready/clientStore';

export default function FinalBriefPage() {
  const [st, setSt] = useState<BriefReadyState>(() => loadState());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSt(loadState());
  }, []);

  const readiness = computeReadiness(st.items);
  const confirmed = st.briefLines.filter((l) => l.tag !== 'UNCLEAR' && l.tag !== 'TO BE CONFIRMED');
  const pending = st.briefLines.filter((l) => l.tag === 'UNCLEAR' || l.tag === 'TO BE CONFIRMED');

  const cleanText =
    `PROJECT BRIEF — BRIEFREADY\n` +
    `Readiness: ${readiness}% | Verified Sources: 100%\n` +
    `========================================\n\n` +
    `CONFIRMED SCOPE\n` +
    (confirmed.length
      ? confirmed.map((l) => `• ${l.title}: ${l.value}`).join('\n')
      : '• No confirmed items yet.') +
    (pending.length
      ? `\n\nOPEN DECISIONS (TO BE CONFIRMED)\n` + pending.map((l) => `• ${l.title}: ${l.value}`).join('\n')
      : '') +
    `\n\nORIGINAL CLIENT REQUEST\n"${st.raw || 'No message provided'}"\n`;

  function downloadCleanMd() {
    const md =
      `# Project Brief\n\n` +
      `**Readiness:** ${readiness}%  \n` +
      `**Source Verification:** 100% Quote-Locked\n\n` +
      `## Confirmed Scope\n` +
      (confirmed.length
        ? confirmed.map((l) => `- **${l.title}:** ${l.value}`).join('\n')
        : `- No confirmed items yet.`) +
      (pending.length
        ? `\n\n## Open Decisions (To Be Confirmed)\n` + pending.map((l) => `- **${l.title}:** ${l.value}`).join('\n')
        : '') +
      `\n\n## Original Client Message\n> ${st.raw || 'No message provided'}\n`;

    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
    a.download = 'BriefReady_Project_Brief.md';
    a.click();
  }

  return (
    <BriefReadyShell state={st} onStateChange={setSt}>
      <div style={{ maxWidth: 920, margin: '0 auto' }}>
        <div className="pane" style={{ padding: 28, position: 'relative', overflow: 'hidden' }}>
          {/* Subtle BR Logo Watermark */}
          <img
            src="/br-logo.png"
            alt=""
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: 28,
              bottom: 24,
              width: 240,
              opacity: 0.06,
              pointerEvents: 'none',
              userSelect: 'none',
              zIndex: 0,
            }}
          />
          <div style={{ position: 'relative', zIndex: 1 }}>
          {/* Brief Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 16,
              flexWrap: 'wrap',
              borderBottom: '1px solid var(--line)',
              paddingBottom: 18,
              marginBottom: 22,
            }}
          >
            <div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--green)', letterSpacing: '0.14em' }}>
                FINAL PROJECT BRIEF // CLIENT-READY
              </div>
              <h1 style={{ fontSize: 28, fontWeight: 300, marginTop: 4 }}>Agreed Project Scope</h1>
              <div className="mono" style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>
                READINESS: <strong style={{ color: 'var(--green)' }}>{readiness}%</strong> &nbsp;|&nbsp; CONFIRMED:{' '}
                {confirmed.length} &nbsp;|&nbsp; OPEN: {pending.length}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/export" className="btn-line">
                &larr; BACK TO REPLY
              </Link>
              <button className="btn-line" type="button" onClick={() => window.print()}>
                PRINT / PDF
              </button>
              <button className="btn-line" type="button" onClick={downloadCleanMd}>
                DOWNLOAD .MD
              </button>
              <button
                className="btn-solid"
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(cleanText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1400);
                }}
              >
                {copied ? 'COPIED!' : 'COPY CLEAN BRIEF'}
              </button>
            </div>
          </div>

          {/* Confirmed Scope Cards */}
          <div style={{ marginBottom: 24 }}>
            <div className="mono" style={{ fontSize: 11, color: 'var(--green)', letterSpacing: '0.12em', marginBottom: 12 }}>
              CONFIRMED SCOPE &amp; DECISIONS ({confirmed.length})
            </div>

            {confirmed.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                No confirmed items yet. Answer questions in Step 04 first.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                {confirmed.map((ln, i) => (
                  <div
                    key={i}
                    style={{
                      border: '1px solid var(--line)',
                      borderLeft: '3px solid var(--green)',
                      background: 'rgba(0,0,0,0.55)',
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{ln.title}</div>
                    <div style={{ fontSize: 15, fontWeight: 400, color: 'var(--text)', lineHeight: 1.45 }}>
                      {ln.value}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Open Decisions (if any) */}
          {pending.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div className="mono" style={{ fontSize: 11, color: 'var(--amber)', letterSpacing: '0.12em', marginBottom: 12 }}>
                STILL TO BE CONFIRMED ({pending.length})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                {pending.map((ln, i) => (
                  <div
                    key={i}
                    style={{
                      border: '1px solid var(--line)',
                      borderLeft: '3px solid var(--amber)',
                      background: 'rgba(0,0,0,0.45)',
                      padding: '12px 14px',
                    }}
                  >
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{ln.title}</div>
                    <div className="mono" style={{ fontSize: 12, color: 'var(--amber)' }}>
                      {ln.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Original Client Message Receipt */}
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
            <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: '0.12em', marginBottom: 8 }}>
              ORIGINAL CLIENT MESSAGE
            </div>
            <div style={{ fontSize: 13, color: '#cbd5d5', lineHeight: 1.6, fontStyle: 'italic' }}>
              &ldquo;{st.raw || 'No message provided'}&rdquo;
            </div>
          </div>
          </div>
        </div>
      </div>
    </BriefReadyShell>
  );
}
