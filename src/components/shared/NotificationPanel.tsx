'use client';

import Link from 'next/link';
import { AlertTriangle, Bell, CheckCheck, X } from 'lucide-react';
import type { AttentionAlert } from '@/lib/briefready/workspaceInsights';

interface NotificationPanelProps {
  open: boolean;
  alerts: AttentionAlert[];
  onClose: () => void;
  onMarkAllRead: () => void;
}

export function NotificationPanel({
  open,
  alerts,
  onClose,
  onMarkAllRead,
}: NotificationPanelProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Notifications"
      style={{
        position: 'fixed',
        top: 64,
        right: 24,
        zIndex: 75,
        width: 'min(400px, calc(100vw - 32px))',
        maxHeight: '72vh',
        overflowY: 'auto',
        background: '#0b130f',
        border: '1px solid var(--br-line-strong)',
        boxShadow: '0 24px 60px rgba(0,0,0,0.75)',
        padding: 16,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: 10,
          marginBottom: 12,
          borderBottom: '1px solid var(--br-line)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Bell size={14} color="#10b981" />
          <span className="mono" style={{ fontSize: 11, letterSpacing: '0.1em' }}>
            WORKSPACE ALERTS ({alerts.length})
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {alerts.length > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="mono"
              style={{
                fontSize: 10,
                color: 'var(--br-emerald-hi)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <CheckCheck size={12} /> MARK READ
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close notifications">
            <X size={15} color="#93a199" />
          </button>
        </div>
      </div>

      {alerts.length === 0 ? (
        <p style={{ fontSize: 12.5, color: 'var(--br-muted)', padding: '12px 0' }}>
          All active workspaces are clear — no pending alerts.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {alerts.slice(0, 10).map((alert) => (
            <Link
              key={alert.id}
              href={alert.href}
              onClick={onClose}
              style={{
                display: 'block',
                padding: '10px 12px',
                border: '1px solid var(--br-line)',
                borderLeft: `3px solid ${
                  alert.severity === 'high'
                    ? '#dc6868'
                    : alert.severity === 'medium'
                      ? '#c49a53'
                      : '#10b981'
                }`,
                background: 'rgba(16, 32, 25, 0.35)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--br-text)' }}>
                  {alert.title}
                </span>
                <AlertTriangle
                  size={13}
                  color={alert.severity === 'high' ? '#dc6868' : '#c49a53'}
                />
              </div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--br-emerald-hi)', marginTop: 3 }}>
                {alert.projectName}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--br-muted)', marginTop: 4 }}>
                {alert.detail}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
