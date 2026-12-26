'use client';

import Link from 'next/link';
import { ArrowRight, Compass } from 'lucide-react';
import type { IntelligenceInsight } from '@/lib/briefready/workspaceInsights';

export function IntelligencePanel({ insights }: { insights: IntelligenceInsight[] }) {
  return (
    <section
      className="br-card"
      aria-label="BriefReady deterministic intelligence"
      style={{
        background:
          'linear-gradient(155deg, rgba(16, 32, 25, 0.85), rgba(10, 16, 13, 0.94))',
        borderColor: 'rgba(16, 185, 129, 0.3)',
      }}
    >
      <div className="br-section-hdr" style={{ marginBottom: 10 }}>
        <div>
          <div className="br-kicker" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Compass size={12} /> DETERMINISTIC WORKSPACE INSIGHTS
          </div>
          <h2 className="br-section-title">BriefReady Intelligence</h2>
        </div>
        <span className="br-badge br-badge--beige">RULE-DERIVED</span>
      </div>

      {insights.length === 0 ? (
        <p style={{ fontSize: 12.5, color: 'var(--br-muted)', lineHeight: 1.55 }}>
          Add or open a project brief to see deterministic scope risks, freeze readiness, and recommended next actions.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {insights.map((ins) => (
            <div
              key={ins.id}
              style={{
                padding: '11px 12px',
                border: '1px solid var(--br-line)',
                background: 'rgba(8, 11, 9, 0.65)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 9.5, color: ins.kind === 'finding' ? 'var(--br-gold)' : 'var(--br-emerald-hi)' }}>
                  {ins.kind === 'finding' ? 'OBSERVED FINDING' : 'SUGGESTED NEXT STEP'}
                </span>
                <span className="mono" style={{ fontSize: 9.5, color: 'var(--br-muted)' }}>
                  {ins.projectName}
                </span>
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--br-text)', lineHeight: 1.5 }}>
                {ins.message}
              </p>
              <Link
                href={ins.href}
                className="mono"
                style={{
                  fontSize: 10.5,
                  color: 'var(--br-emerald-hi)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                {ins.actionLabel} <ArrowRight size={11} />
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
