'use client';

import { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { buildWireframeBlocks, type WireframeBlock } from '@/lib/briefready/wireframeBuilder';

interface LiveWireframePreviewProps {
  confirmed: Array<{ title: string; value: string }>;
  pending: Array<{ title: string; value: string }>;
  rawText: string;
}

export function LiveWireframePreview({
  confirmed,
  pending,
  rawText,
}: LiveWireframePreviewProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [selectedId, setSelectedId] = useState<string>('wf-hero');

  const blocks = buildWireframeBlocks({ confirmed, pending, rawText });
  const selected: WireframeBlock =
    blocks.find((b) => b.id === selectedId) ?? blocks[0];

  const hasAuth = blocks.find((b) => b.kind === 'auth');
  const bodyBlocks = blocks.filter((b) => b.kind !== 'auth' && b.kind !== 'chatbot');
  const chatbot = blocks.find((b) => b.kind === 'chatbot');

  return (
    <div
      className="print-card"
      style={{
        border: '1px solid var(--line)',
        background: 'rgba(0,0,0,0.42)',
        padding: '14px 16px',
        marginBottom: 22,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
          marginBottom: 12,
        }}
      >
        <div>
          <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--green)', letterSpacing: '0.1em' }}>
            AI LIVE MINI-WIREFRAME PREVIEW // CLICK ANY BLOCK TO TRACE QUOTE
          </div>
          <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>
            Solid green = verified scope • Dashed amber = missing gap awaiting client answer
          </div>
        </div>

        <div className="no-print" style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="preset-chip"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              borderColor: viewport === 'desktop' ? 'var(--green)' : 'var(--line)',
              color: viewport === 'desktop' ? 'var(--green)' : 'var(--muted)',
            }}
            onClick={() => setViewport('desktop')}
          >
            <Monitor size={11} /> DESKTOP
          </button>
          <button
            type="button"
            className="preset-chip"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              borderColor: viewport === 'mobile' ? 'var(--green)' : 'var(--line)',
              color: viewport === 'mobile' ? 'var(--green)' : 'var(--muted)',
            }}
            onClick={() => setViewport('mobile')}
          >
            <Smartphone size={11} /> MOBILE
          </button>
        </div>
      </div>

      {/* Interactive Wireframe Frame */}
      <div
        style={{
          maxWidth: viewport === 'mobile' ? 340 : '100%',
          margin: '0 auto',
          border: '1px solid rgba(215, 205, 183, 0.25)',
          borderRadius: 6,
          background: '#090e0b',
          overflow: 'hidden',
          position: 'relative',
          transition: 'max-width 0.25s ease',
        }}
      >
        {/* Browser Chrome */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '7px 12px',
            borderBottom: '1px solid var(--line)',
            background: 'rgba(255,255,255,0.03)',
          }}
        >
          <div style={{ display: 'flex', gap: 5 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#ef4444' }} />
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#f59e0b' }} />
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981' }} />
          </div>
          <span className="mono" style={{ fontSize: 9.5, color: 'var(--muted)' }}>
            app.preview // {blocks.length} blocks
          </span>
          {hasAuth ? (
            <button
              type="button"
              onClick={() => setSelectedId(hasAuth.id)}
              className="mono"
              style={{
                fontSize: 9,
                padding: '2px 7px',
                border: `1px ${hasAuth.status === 'PENDING' ? 'dashed var(--amber)' : 'solid var(--green)'}`,
                color: hasAuth.status === 'PENDING' ? 'var(--amber)' : '#a7f3d0',
                background: 'rgba(16, 185, 129, 0.1)',
                cursor: 'pointer',
              }}
            >
              SIGN IN / PROFILE
            </button>
          ) : (
            <span className="mono" style={{ fontSize: 9, color: 'var(--muted)' }}>PUBLIC</span>
          )}
        </div>

        {/* Wireframe Body Blocks */}
        <div
          style={{
            padding: 12,
            display: 'grid',
            gridTemplateColumns:
              viewport === 'mobile' ? '1fr' : 'repeat(auto-fit, minmax(185px, 1fr))',
            gap: 8,
          }}
        >
          {bodyBlocks.map((b) => {
            const isSel = b.id === selected.id;
            const isPending = b.status === 'PENDING';
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedId(b.id)}
                style={{
                  textAlign: 'left',
                  padding: '10px 11px',
                  gridColumn: b.kind === 'hero' && viewport === 'desktop' ? '1 / -1' : undefined,
                  border: isPending
                    ? `1.5px dashed ${isSel ? '#fbbf24' : 'rgba(251, 191, 36, 0.55)'}`
                    : `1px solid ${isSel ? '#34d399' : 'rgba(16, 185, 129, 0.35)'}`,
                  background: isPending
                    ? 'rgba(251, 191, 36, 0.06)'
                    : isSel
                      ? 'rgba(16, 185, 129, 0.14)'
                      : 'rgba(16, 185, 129, 0.05)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: isPending ? 'var(--amber)' : '#a7f3d0' }}>
                    {b.label}
                  </span>
                  <span className={`badge ${isPending ? 'b-unc' : 'b-conf'}`} style={{ fontSize: 8.5 }}>
                    {b.status}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--muted)', lineHeight: 1.35 }}>{b.detail}</div>
              </button>
            );
          })}
        </div>

        {/* Optional Floating Chatbot Bubble */}
        {chatbot && (
          <button
            type="button"
            onClick={() => setSelectedId(chatbot.id)}
            className="mono"
            style={{
              position: 'absolute',
              right: 10,
              bottom: 10,
              fontSize: 9.5,
              fontWeight: 700,
              padding: '5px 9px',
              borderRadius: 99,
              border: `1px ${chatbot.status === 'PENDING' ? 'dashed var(--amber)' : 'solid var(--green)'}`,
              background: '#0b1913',
              color: chatbot.status === 'PENDING' ? 'var(--amber)' : '#a7f3d0',
              cursor: 'pointer',
            }}
          >
            💬 {chatbot.status === 'PENDING' ? 'AI CHAT (PENDING)' : 'AI CHAT'}
          </button>
        )}
      </div>

      {/* Selected Block Source Proof */}
      {selected && (
        <div
          className="mono"
          style={{
            marginTop: 10,
            padding: '8px 10px',
            border: '1px solid var(--line)',
            background: 'rgba(0,0,0,0.3)',
            fontSize: 10.5,
            color: selected.status === 'PENDING' ? 'var(--amber)' : '#a7f3d0',
          }}
        >
          BLOCK PROOF [{selected.label}]: {selected.sourceProof}
        </div>
      )}
    </div>
  );
}
