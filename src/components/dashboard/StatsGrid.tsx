'use client';

import { AlertCircle, Clock, FolderKanban, Lock } from 'lucide-react';
import type { DashboardStats } from '@/lib/briefready/workspaceInsights';

export type ProjectFilterKey =
  | 'all'
  | 'in_progress'
  | 'awaiting_client'
  | 'needs_attention'
  | 'frozen'
  | 'archived';

interface StatsGridProps {
  stats: DashboardStats;
  activeFilter: ProjectFilterKey;
  onSelectFilter: (filter: ProjectFilterKey) => void;
}

export function StatsGrid({ stats, activeFilter, onSelectFilter }: StatsGridProps) {
  const cards: Array<{
    key: ProjectFilterKey;
    label: string;
    value: number;
    sub: string;
    icon: typeof FolderKanban;
    accent: string;
  }> = [
    {
      key: 'all',
      label: 'TOTAL PROJECTS',
      value: stats.total,
      sub: 'Active non-archived workspaces',
      icon: FolderKanban,
      accent: '#d7cdb7',
    },
    {
      key: 'in_progress',
      label: 'IN PROGRESS',
      value: stats.inProgress,
      sub: `${stats.awaitingClient} awaiting client reply`,
      icon: Clock,
      accent: '#10b981',
    },
    {
      key: 'needs_attention',
      label: 'NEEDS ATTENTION',
      value: stats.needsAttention,
      sub: 'Unresolved items or scope alerts',
      icon: AlertCircle,
      accent: '#c49a53',
    },
    {
      key: 'frozen',
      label: 'FROZEN BRIEFS',
      value: stats.frozen,
      sub: 'Locked with SHA-256 baseline',
      icon: Lock,
      accent: '#10b981',
    },
  ];

  return (
    <section className="br-stats-grid" aria-label="Workspace statistics">
      {cards.map((c) => {
        const Icon = c.icon;
        const selected = activeFilter === c.key;
        return (
          <button
            key={c.key}
            type="button"
            className="br-stat-card"
            onClick={() => onSelectFilter(c.key)}
            style={{
              borderColor: selected ? 'var(--br-emerald-hi)' : undefined,
              background: selected ? 'var(--br-forest)' : undefined,
            }}
          >
            <div className="br-stat-top">
              <span>{c.label}</span>
              <Icon size={15} color={c.accent} />
            </div>
            <div className="br-stat-num">{c.value}</div>
            <div className="br-stat-sub">{c.sub}</div>
          </button>
        );
      })}
    </section>
  );
}
