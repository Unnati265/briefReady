'use client';

import Link from 'next/link';
import { ArrowLeft, Check, Edit3, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import {
  getWorkspaceMetrics,
  hasPostFreezeChanges,
  type ProjectWorkspace,
} from '@/lib/briefready/workspaceDb';

interface ProjectHeaderProps {
  workspace: ProjectWorkspace;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  onRename: (nextName: string) => Promise<void>;
  onOpenInStepFlow: () => void;
}

export function ProjectHeader({
  workspace,
  saveStatus,
  onRename,
  onOpenInStepFlow,
}: ProjectHeaderProps) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(workspace.name);
  const m = getWorkspaceMetrics(workspace);
  const drifted = hasPostFreezeChanges(workspace);

  async function commitRename() {
    const trimmed = nameDraft.trim();
    setEditingName(false);
    if (trimmed && trimmed !== workspace.name) {
      await onRename(trimmed);
    } else {
      setNameDraft(workspace.name);
    }
  }

  return (
    <header
      className="br-card"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 16,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ minWidth: 240 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
          <Link
            href="/dashboard"
            className="mono"
            style={{
              fontSize: 10.5,
              color: 'var(--br-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <ArrowLeft size={12} /> BACK TO DASHBOARD
          </Link>
          <span className="br-badge br-badge--beige">{workspace.category}</span>
          <StatusBadge status={m.status} />
          {workspace.isSample && <span className="br-badge br-badge--gold">SAMPLE DATA</span>}
          {drifted && <span className="br-badge br-badge--red">CHANGES SINCE FREEZE</span>}
        </div>

        {editingName ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              autoFocus
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') {
                  setNameDraft(workspace.name);
                  setEditingName(false);
                }
              }}
              style={{
                background: '#080b09',
                border: '1px solid var(--br-emerald-hi)',
                padding: '6px 10px',
                color: 'var(--br-text)',
                fontSize: 20,
                fontFamily: "'Sora', sans-serif",
              }}
            />
            <button type="button" className="br-btn-primary" style={{ padding: '7px 11px' }} onClick={commitRename}>
              <Check size={14} />
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="br-h1" style={{ fontSize: 'clamp(22px, 2.6vw, 30px)' }}>
              {workspace.name}
            </h1>
            <button
              type="button"
              onClick={() => {
                setNameDraft(workspace.name);
                setEditingName(true);
              }}
              aria-label="Rename project"
              title="Rename project"
              style={{ color: 'var(--br-muted)' }}
            >
              <Edit3 size={14} />
            </button>
          </div>
        )}

        <div className="mono" style={{ fontSize: 11, color: 'var(--br-muted)', marginTop: 6 }}>
          READINESS: <strong style={{ color: 'var(--br-emerald-hi)' }}>{m.readiness}%</strong> ·{' '}
          UPDATED: {new Date(workspace.updatedAt).toLocaleString()} ·{' '}
          {saveStatus === 'saving' ? (
            <span style={{ color: 'var(--br-gold)' }}>SAVING TO INDEXEDDB...</span>
          ) : saveStatus === 'error' ? (
            <span style={{ color: 'var(--br-red)' }}>SAVE FAILED</span>
          ) : (
            <span style={{ color: 'var(--br-emerald-hi)' }}>SAVED LOCALLY</span>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="br-btn-secondary" onClick={onOpenInStepFlow}>
          <ExternalLink size={13} />
          <span>Edit Original Intake (/paste)</span>
        </button>
      </div>
    </header>
  );
}
