'use client';

import { FileCheck2, Plus, Sparkles } from 'lucide-react';

interface EmptyStateProps {
  onCreateFirst: () => void;
  onExploreSample: () => void;
}

export function EmptyState({ onCreateFirst, onExploreSample }: EmptyStateProps) {
  return (
    <section
      className="br-card"
      style={{
        padding: '56px 28px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
        background:
          'radial-gradient(ellipse 65% 60% at 50% 0%, rgba(8, 122, 80, 0.16), rgba(12, 20, 16, 0.94) 70%)',
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          border: '1px solid var(--br-emerald-hi)',
          background: 'var(--br-emerald-dim)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <FileCheck2 size={22} color="#10b981" />
      </div>

      <div className="br-kicker">READY FOR YOUR FIRST PROJECT</div>
      <h2
        style={{
          fontFamily: "'Sora', sans-serif",
          fontSize: 'clamp(24px, 3vw, 32px)',
          fontWeight: 300,
          color: 'var(--br-text)',
        }}
      >
        Let&apos;s make your first project clear.
      </h2>
      <p
        style={{
          fontSize: 14.5,
          color: 'var(--br-muted)',
          maxWidth: '52ch',
          lineHeight: 1.65,
        }}
      >
        Start with a client message. BriefReady will help turn scattered ideas into structured, verifiable requirements.
      </p>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
        <button type="button" className="br-btn-primary" onClick={onCreateFirst}>
          <Plus size={14} />
          <span>Create Your First Brief</span>
        </button>
        <button type="button" className="br-btn-secondary" onClick={onExploreSample}>
          <Sparkles size={14} color="#c49a53" />
          <span>Explore Sample Project</span>
        </button>
      </div>
    </section>
  );
}
