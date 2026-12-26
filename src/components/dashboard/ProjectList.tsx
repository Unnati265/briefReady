'use client';

import { LayoutGrid, List } from 'lucide-react';
import type { ProjectWorkspace } from '@/lib/briefready/workspaceDb';
import {
  matchesWorkspaceFilter,
  searchWorkspaces,
} from '@/lib/briefready/workspaceInsights';
import { ProjectCard } from './ProjectCard';
import type { ProjectFilterKey } from './StatsGrid';

interface ProjectListProps {
  workspaces: ProjectWorkspace[];
  filter: ProjectFilterKey;
  categoryFilter: string;
  searchQuery: string;
  viewMode: 'list' | 'grid';
  onFilterChange: (f: ProjectFilterKey) => void;
  onCategoryChange: (cat: string) => void;
  onViewModeChange: (mode: 'list' | 'grid') => void;
  onOpen: (ws: ProjectWorkspace) => void;
  onRename: (ws: ProjectWorkspace) => void;
  onArchiveToggle: (ws: ProjectWorkspace) => void;
  onDelete: (ws: ProjectWorkspace) => void;
}

const FILTER_TABS: Array<{ key: ProjectFilterKey; label: string }> = [
  { key: 'all', label: 'All Projects' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'awaiting_client', label: 'Awaiting Client' },
  { key: 'needs_attention', label: 'Needs Attention' },
  { key: 'frozen', label: 'Frozen' },
  { key: 'archived', label: 'Archived' },
];

export function ProjectList({
  workspaces,
  filter,
  categoryFilter,
  searchQuery,
  viewMode,
  onFilterChange,
  onCategoryChange,
  onViewModeChange,
  onOpen,
  onRename,
  onArchiveToggle,
  onDelete,
}: ProjectListProps) {
  const categories = Array.from(new Set(workspaces.map((w) => w.category)));

  const filtered = searchWorkspaces(workspaces, searchQuery)
    .filter((ws) => matchesWorkspaceFilter(ws, filter))
    .filter((ws) => categoryFilter === 'ALL' || ws.category === categoryFilter);

  return (
    <section className="br-card" aria-label="Projects list">
      <div className="br-section-hdr">
        <div>
          <div className="br-kicker">RECENT PROJECTS</div>
          <h2 className="br-section-title">
            Project Workspaces ({filtered.length})
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            style={{
              background: '#080b09',
              color: 'var(--br-beige)',
              border: '1px solid var(--br-line)',
              padding: '6px 10px',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 10.5,
            }}
          >
            <option value="ALL">ALL CATEGORIES</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat.toUpperCase()}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="br-icon-btn"
            style={{ height: 30 }}
            onClick={() => onViewModeChange(viewMode === 'list' ? 'grid' : 'list')}
            aria-label={viewMode === 'list' ? 'Switch to grid view' : 'Switch to list view'}
          >
            {viewMode === 'list' ? <LayoutGrid size={13} /> : <List size={13} />}
          </button>
        </div>
      </div>

      <div className="br-filters" role="tablist" aria-label="Project status filters">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={filter === tab.key}
            className={`br-filter-pill ${filter === tab.key ? 'is-active' : ''}`}
            onClick={() => onFilterChange(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div
          style={{
            padding: '28px 18px',
            border: '1px dashed var(--br-line)',
            textAlign: 'center',
            color: 'var(--br-muted)',
            fontSize: 13,
          }}
        >
          {searchQuery
            ? `No project workspaces match "${searchQuery}". Try clearing search or changing the status filter.`
            : 'No workspaces match this filter yet.'}
        </div>
      ) : (
        <div className={viewMode === 'grid' ? 'br-proj-grid' : 'br-proj-list'}>
          {filtered.map((ws) => (
            <ProjectCard
              key={ws.id}
              workspace={ws}
              onOpen={onOpen}
              onRename={onRename}
              onArchiveToggle={onArchiveToggle}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
