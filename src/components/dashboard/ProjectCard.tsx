'use client';

import Link from 'next/link';
import { Archive, ArrowUpRight, Edit3, Lock, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { computeScopeRadar } from '@/lib/briefready/scopeRadar';
import {
  getWorkspaceMetrics,
  hasPostFreezeChanges,
  type ProjectWorkspace,
} from '@/lib/briefready/workspaceDb';

interface ProjectCardProps {
  workspace: ProjectWorkspace;
  onOpen: (ws: ProjectWorkspace) => void;
  onRename: (ws: ProjectWorkspace) => void;
  onArchiveToggle: (ws: ProjectWorkspace) => void;
  onDelete: (ws: ProjectWorkspace) => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function ProjectCard({
  workspace,
  onOpen,
  onRename,
  onArchiveToggle,
  onDelete,
}: ProjectCardProps) {
  const m = getWorkspaceMetrics(workspace);
  const radar = computeScopeRadar(
    workspace.state.raw,
    workspace.state.items,
    workspace.state.briefLines
  );
  const drifted = hasPostFreezeChanges(workspace);

  return (
    <article className="br-proj-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Link
              href={`/dashboard/projects/${workspace.id}`}
              onClick={() => onOpen(workspace)}
              style={{ fontSize: 15.5, fontWeight: 500, color: 'var(--br-text)' }}
            >
              {workspace.name}
            </Link>
            {workspace.isSample && (
              <span className="br-badge br-badge--gold">SAMPLE DATA</span>
            )}
          </div>
          <div className="mono" style={{ fontSize: 10.5, color: 'var(--br-muted)', marginTop: 4 }}>
            {workspace.category} · Created {formatDate(workspace.createdAt)} · Updated {formatDate(workspace.updatedAt)}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <StatusBadge status={m.status} />
          {drifted && <span className="br-badge br-badge--red">POST-FREEZE DIFF</span>}
        </div>
      </div>

      {/* Metrics row */}
      <div
        className="mono"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          fontSize: 11,
          color: 'var(--br-beige)',
          padding: '8px 10px',
          background: 'rgba(16, 32, 25, 0.42)',
          border: '1px solid var(--br-line)',
        }}
      >
        <span style={{ color: 'var(--br-emerald-hi)' }}>CONFIRMED: {m.confirmed}</span>
        <span style={{ color: 'var(--br-gold)' }}>UNCLEAR: {m.unclear}</span>
        <span style={{ color: '#f4a4a4' }}>MISSING: {m.missing}</span>
        <span>
          PORTAL:{' '}
          {m.totalQuestions > 0
            ? `${m.answeredQuestions}/${m.totalQuestions} answered`
            : workspace.portalSharedAt
              ? 'Shared'
              : 'Not shared'}
        </span>
        <span>
          FREEZE:{' '}
          {workspace.frozenBaseline ? (
            <span style={{ color: 'var(--br-emerald-hi)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Lock size={10} /> {workspace.frozenBaseline.hash.slice(0, 8)}
            </span>
          ) : (
            'Unlocked'
          )}
        </span>
        <span>
          EST: ~{radar.estimatedDaysMin}–{radar.estimatedDaysMax}d
        </span>
      </div>

      {/* Readiness progress bar + actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 160, flex: 1 }}>
          <div style={{ flex: 1, height: 4, background: 'rgba(215, 205, 183, 0.12)' }}>
            <div
              style={{
                width: `${m.readiness}%`,
                height: '100%',
                background:
                  m.readiness >= 75
                    ? 'var(--br-emerald-hi)'
                    : m.readiness >= 45
                      ? 'var(--br-gold)'
                      : 'var(--br-red)',
              }}
            />
          </div>
          <span className="mono" style={{ fontSize: 10.5, color: 'var(--br-muted)' }}>
            {m.readiness}% READY
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Link
            href={`/dashboard/projects/${workspace.id}`}
            className="br-btn-secondary"
            style={{ padding: '6px 11px', fontSize: 10 }}
            onClick={() => onOpen(workspace)}
          >
            <span>Open</span>
            <ArrowUpRight size={12} />
          </Link>
          <button
            type="button"
            className="br-icon-btn"
            style={{ height: 28, padding: '0 8px' }}
            onClick={() => onRename(workspace)}
            title="Rename project"
            aria-label={`Rename ${workspace.name}`}
          >
            <Edit3 size={12} />
          </button>
          <button
            type="button"
            className="br-icon-btn"
            style={{ height: 28, padding: '0 8px' }}
            onClick={() => onArchiveToggle(workspace)}
            title={workspace.archived ? 'Restore from archive' : 'Archive project'}
            aria-label={workspace.archived ? `Restore ${workspace.name}` : `Archive ${workspace.name}`}
          >
            <Archive size={12} />
          </button>
          <button
            type="button"
            className="br-icon-btn"
            style={{ height: 28, padding: '0 8px', color: '#f4a4a4' }}
            onClick={() => onDelete(workspace)}
            title="Delete project"
            aria-label={`Delete ${workspace.name}`}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </article>
  );
}
