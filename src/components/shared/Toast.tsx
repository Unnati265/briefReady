'use client';

import { CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'info' | 'error';
  text: string;
}

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;

  const borderColor =
    toast.kind === 'error'
      ? 'rgba(220, 104, 104, 0.55)'
      : toast.kind === 'success'
        ? 'rgba(16, 185, 129, 0.55)'
        : 'var(--br-line-strong)';

  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        right: 22,
        bottom: 22,
        zIndex: 95,
        background: '#0c1410',
        border: `1px solid ${borderColor}`,
        padding: '11px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        boxShadow: '0 16px 40px rgba(0,0,0,0.65)',
        maxWidth: 380,
      }}
    >
      {toast.kind === 'success' ? (
        <CheckCircle2 size={16} color="#10b981" />
      ) : (
        <Info size={16} color={toast.kind === 'error' ? '#dc6868' : '#d7cdb7'} />
      )}
      <span style={{ fontSize: 12.5, color: 'var(--br-text)' }}>{toast.text}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss message" style={{ marginLeft: 'auto' }}>
        <X size={14} color="#93a199" />
      </button>
    </div>
  );
}
