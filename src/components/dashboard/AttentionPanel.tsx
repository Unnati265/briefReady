'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import type { AttentionAlert } from '@/lib/briefready/workspaceInsights';

export function AttentionPanel({ alerts }: { alerts: AttentionAlert[] }) {
  return (
    <section className="br-card" aria-label="Needs your attention">
      <div className="br-section-hdr" style={{ marginBottom: 10 }}>
        <div>
          <div className="br-kicker">ACTION QUEUE</div>
          <h2 className="br-section-title">Needs Your Attention ({alerts.length})</h2>
        </div>
      </div>

      {alerts.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--br-muted)', lineHeight: 1.55 }}>
          No unresolved requirements, pending client clarifications, or scope conflicts across your active workspaces.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {alerts.slice(0, 6).map((alert) => {
            const borderCol =
              alert.severity === 'high'
                ? 'var(--br-red)'
                : alert.severity === 'medium'
                  ? 'var(--br-gold)'
                  : 'var(--br-emerald-hi)';
            const badgeCls =
              alert.severity === 'high'
                ? 'br-badge--red'
                : alert.severity === 'medium'
                  ? 'br-badge--gold'
                  : 'br-badge--emerald';

            return (
              <div
                key={alert.id}
                style={{
                  padding: '12px 13px',
                  border: '1px solid var(--br-line)',
                  borderLeft: `3px solid ${borderCol}`,
                  background: 'rgba(8, 11, 9, 0.72)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--br-text)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle size={13} color={borderCol} />
                    {alert.title}
                  </span>
                  <span className={`br-badge ${badgeCls}`}>{alert.severity}</span>
                </div>
                <div className="mono" style={{ fontSize: 10.5, color: 'var(--br-emerald-hi)' }}>
                  Project: {alert.projectName}
                </div>
                <p style={{ fontSize: 12, color: 'var(--br-muted)', lineHeight: 1.45 }}>
                  {alert.detail}
                </p>
                <div style={{ marginTop: 2 }}>
                  <Link
                    href={alert.href}
                    className="mono"
                    style={{
                      fontSize: 10.5,
                      color: 'var(--br-beige)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {alert.actionLabel} <ArrowRight size={11} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
