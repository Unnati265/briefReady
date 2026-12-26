'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { AttentionPanel } from '@/components/dashboard/AttentionPanel';
import { ClientPortalsPanel } from '@/components/dashboard/ClientPortalsPanel';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { IntelligencePanel } from '@/components/dashboard/IntelligencePanel';
import { ProjectList } from '@/components/dashboard/ProjectList';
import { StatsGrid, type ProjectFilterKey } from '@/components/dashboard/StatsGrid';
import { WelcomeSection } from '@/components/dashboard/WelcomeSection';
import { AppShell } from '@/components/shared/AppShell';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { LoadingSkeleton } from '@/components/shared/LoadingSkeleton';
import { Toast, type ToastMessage } from '@/components/shared/Toast';
import {
  activateWorkspaceInSession,
  createBlankWorkspace,
  createDemoWorkspace,
  deleteWorkspace,
  listWorkspaces,
  loadPreferences,
  migrateLegacySessionToIndexedDB,
  putWorkspace,
  recordWorkspaceEvent,
  savePreferences,
  type ProjectWorkspace,
} from '@/lib/briefready/workspaceDb';
import {
  collectRecentActivity,
  computeAttentionAlerts,
  computeDashboardStats,
  computeIntelligenceInsights,
} from '@/lib/briefready/workspaceInsights';
import './dashboard.css';

function DashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialView = (searchParams.get('view') as 'overview' | 'projects' | 'portals' | 'activity') || 'overview';

  const [workspaces, setWorkspaces] = useState<ProjectWorkspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'overview' | 'projects' | 'portals' | 'activity'>(initialView);
  const [filter, setFilter] = useState<ProjectFilterKey>('all');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  const [deleteTarget, setDeleteTarget] = useState<ProjectWorkspace | null>(null);
  const [renameTarget, setRenameTarget] = useState<ProjectWorkspace | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    setToast({ id: String(Date.now()), kind, text });
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const refresh = useCallback(async () => {
    try {
      await migrateLegacySessionToIndexedDB();
      const items = await listWorkspaces();
      setWorkspaces(items);
      setError(null);
    } catch {
      setError('Unable to read local browser storage.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setViewMode(loadPreferences().viewMode);
    refresh();
  }, [refresh]);

  useEffect(() => {
    const paramView = searchParams.get('view');
    if (
      paramView === 'overview' ||
      paramView === 'projects' ||
      paramView === 'portals' ||
      paramView === 'activity'
    ) {
      setView(paramView);
    } else if (!paramView) {
      setView('overview');
    }
  }, [searchParams]);

  async function handleCreateNewBrief() {
    await createBlankWorkspace();
    router.push('/paste');
  }

  async function handleExploreDemo() {
    const demo = await createDemoWorkspace();
    await refresh();
    showToast('info', 'Sample demo project opened (SAMPLE DATA).');
    router.push(`/dashboard/projects/${demo.id}`);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const targetName = deleteTarget.name;
    await deleteWorkspace(deleteTarget.id);
    setDeleteTarget(null);
    await refresh();
    showToast('success', `Deleted "${targetName}".`);
  }

  async function handleSaveRename() {
    if (!renameTarget || !renameDraft.trim()) return;
    await putWorkspace({
      ...renameTarget,
      name: renameDraft.trim(),
      updatedAt: new Date().toISOString(),
    });
    setRenameTarget(null);
    await refresh();
    showToast('success', 'Project renamed.');
  }

  async function handleArchiveToggle(ws: ProjectWorkspace) {
    await putWorkspace({
      ...ws,
      archived: !ws.archived,
      updatedAt: new Date().toISOString(),
    });
    await refresh();
    showToast('info', ws.archived ? `Restored "${ws.name}".` : `Archived "${ws.name}".`);
  }

  const stats = computeDashboardStats(workspaces);
  const alerts = computeAttentionAlerts(workspaces);
  const insights = computeIntelligenceInsights(workspaces);
  const recentActivity = collectRecentActivity(workspaces, 14);
  const hasAnyProjects = workspaces.length > 0;

  return (
    <AppShell
      workspaces={workspaces}
      activeNav={view}
      breadcrumb={[
        { label: 'Dashboard', href: '/dashboard' },
        {
          label:
            view === 'projects'
              ? 'All Projects'
              : view === 'portals'
                ? 'Client Portals'
                : view === 'activity'
                  ? 'Activity History'
                  : 'Overview',
        },
      ]}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onNavigateView={(nextView) => {
        setView(nextView);
        router.replace(nextView === 'overview' ? '/dashboard' : `/dashboard?view=${nextView}`);
      }}
      onRefreshWorkspaces={refresh}
    >
      {loading ? (
        <LoadingSkeleton />
      ) : (
        <div className="br-content br-fade-in">
          <WelcomeSection
            onCreateNew={handleCreateNewBrief}
            onExploreDemo={handleExploreDemo}
          />

          {error && (
            <div className="br-card" style={{ borderColor: 'var(--br-red)', color: '#fca5a5', fontSize: 13 }}>
              {error}
            </div>
          )}

          {!hasAnyProjects ? (
            <EmptyState
              onCreateFirst={handleCreateNewBrief}
              onExploreSample={handleExploreDemo}
            />
          ) : view === 'portals' ? (
            <ClientPortalsPanel
              workspaces={workspaces}
              onPortalShared={async (wsId) => {
                await recordWorkspaceEvent(
                  wsId,
                  {
                    type: 'portal_shared',
                    description: 'Client Reply Portal link copied/opened',
                    section: 'replies',
                    actor: 'Developer',
                  },
                  { portalSharedAt: new Date().toISOString() }
                );
                await refresh();
              }}
            />
          ) : view === 'activity' ? (
            <ActivityFeed entries={collectRecentActivity(workspaces, 40)} title="All Workspace Activity" />
          ) : view === 'projects' ? (
            <ProjectList
              workspaces={workspaces}
              filter={filter}
              categoryFilter={categoryFilter}
              searchQuery={searchQuery}
              viewMode={viewMode}
              onFilterChange={setFilter}
              onCategoryChange={setCategoryFilter}
              onViewModeChange={(mode) => {
                setViewMode(mode);
                savePreferences({ viewMode: mode });
              }}
              onOpen={activateWorkspaceInSession}
              onRename={(ws) => {
                setRenameTarget(ws);
                setRenameDraft(ws.name);
              }}
              onArchiveToggle={handleArchiveToggle}
              onDelete={setDeleteTarget}
            />
          ) : (
            <>
              <StatsGrid
                stats={stats}
                activeFilter={filter}
                onSelectFilter={(nextFilter) => setFilter(nextFilter)}
              />

              <div className="br-dash-grid">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <ProjectList
                    workspaces={workspaces}
                    filter={filter}
                    categoryFilter={categoryFilter}
                    searchQuery={searchQuery}
                    viewMode={viewMode}
                    onFilterChange={setFilter}
                    onCategoryChange={setCategoryFilter}
                    onViewModeChange={(mode) => {
                      setViewMode(mode);
                      savePreferences({ viewMode: mode });
                    }}
                    onOpen={activateWorkspaceInSession}
                    onRename={(ws) => {
                      setRenameTarget(ws);
                      setRenameDraft(ws.name);
                    }}
                    onArchiveToggle={handleArchiveToggle}
                    onDelete={setDeleteTarget}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <AttentionPanel alerts={alerts} />
                  <IntelligencePanel insights={insights} />
                  <ActivityFeed entries={recentActivity} />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project Workspace"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}" from this browser's IndexedDB workspace storage? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Workspace"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {renameTarget && (
        <div className="br-modal-backdrop" role="dialog" aria-modal="true" aria-label="Rename project">
          <div className="br-modal br-fade-in">
            <div className="br-kicker" style={{ marginBottom: 8 }}>RENAME WORKSPACE</div>
            <input
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRename();
                if (e.key === 'Escape') setRenameTarget(null);
              }}
              style={{
                width: '100%',
                background: '#080b09',
                border: '1px solid var(--br-line-strong)',
                padding: '10px 12px',
                color: 'var(--br-text)',
                fontSize: 14,
                marginBottom: 16,
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="br-btn-secondary" onClick={() => setRenameTarget(null)}>
                Cancel
              </button>
              <button type="button" className="br-btn-primary" onClick={handleSaveRename}>
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <DashboardInner />
    </Suspense>
  );
}
