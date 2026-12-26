'use client';

import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="br-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="br-modal br-fade-in">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid var(--br-line)',
            paddingBottom: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={16} color={destructive ? '#dc6868' : '#c49a53'} />
            <h3 id="confirm-title" style={{ fontSize: 16, fontWeight: 500 }}>
              {title}
            </h3>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close dialog">
            <X size={16} color="#93a199" />
          </button>
        </div>
        <p style={{ fontSize: 13.5, lineHeight: 1.6, color: 'var(--br-muted)', marginBottom: 20 }}>
          {description}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="br-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={destructive ? 'br-btn-danger' : 'br-btn-primary'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
