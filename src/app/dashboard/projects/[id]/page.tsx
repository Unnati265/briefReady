'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shared/AppShell';
import { LoadingSkeleton } from '@/components/shared/LoadingSkeleton';
import { Toast, type ToastMessage } from '@/components/shared/Toast';
import { BriefEditor } from '@/components/workspace/BriefEditor';
import { ClientReplies } from '@/components/workspace/ClientReplies';
import { FreezeVerification } from '@/components/workspace/FreezeVerification';
import { ProjectActivity } from '@/components/workspace/ProjectActivity';
import { ProjectHeader } from '@/components/workspace/ProjectHeader';
import { ProjectTabs, type WorkspaceTabKey } from '@/components/workspace/ProjectTabs';
import { RequirementInspector } from '@/components/workspace/RequirementInspector';
import { ScopeRadar } from '@/components/workspace/ScopeRadar';
import {
  activateWorkspaceInSession,
  getWorkspace,
  listWorkspaces,
  makeActivity,
  migrateLegacySessionToIndexedDB,
  putWorkspace,
  recordWorkspaceEvent,
  type ProjectWorkspace,
} from '@/lib/briefready/workspaceDb';
import '../../dashboard.css';

const VALID_TABS: WorkspaceTabKey[] = [
  'brief',
  'analysis',
  'replies',
  'radar',
  'activity',
  'freeze',
];

function WorkspaceInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = params?.id ?? '';

  const tabParam = searchParams.get('tab') as WorkspaceTabKey | null;
  const activeTab: WorkspaceTabKey =
    tabParam && VALID_TABS.includes(tabParam) ? tabParam : 'brief';

  const [workspaces, setWorkspaces] = useState<ProjectWorkspace[]>([]);
  const [workspace, setWorkspace] = useState<ProjectWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    setToast({ id: String(Date.now()), kind, text });
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const loadData = useCallback(async () => {
    try {
      await migrateLegacySessionToIndexedDB();
      const [all, current] = await Promise.all([
        listWorkspaces(),
        getWorkspace(projectId),
      ]);
      setWorkspaces(all);
      setWorkspace(current);
      if (current) {
        activateWorkspaceInSession(current);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const mutateWorkspace = useCallback(
    async (
      updater: (ws: ProjectWorkspace) => ProjectWorkspace,
      event?: {
        type:
          | 'brief_edited'
          | 'portal_shared'
          | 'client_reply_received'
          | 'scope_changed'
          | 'scope_frozen'
          | 'export_generated';
        description: string;
        section: 'brief' | 'analysis' | 'replies' | 'radar' | 'freeze' | 'export';
        actor?: string;
      }
    ) => {
      if (!workspace) return;
      setSaveStatus('saving');
      try {
        const base = updater(workspace);
        const withActivity: ProjectWorkspace = {
          ...base,
          updatedAt: new Date().toISOString(),
          activities: event
            ? [
                makeActivity(event.type, event.description, event.section, event.actor),
                ...base.activities,
              ].slice(0, 60)
            : base.activities,
        };
        const saved = await putWorkspace(withActivity);
        setWorkspace(saved);
        activateWorkspaceInSession(saved);
        const all = await listWorkspaces();
        setWorkspaces(all);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
        showToast('error', 'Failed to persist workspace update.');
      }
    },
    [workspace, showToast]
  );

  function switchTab(nextTab: WorkspaceTabKey) {
    router.replace(`/dashboard/projects/${projectId}?tab=${nextTab}`);
  }

  const sidebarNav =
    activeTab === 'analysis'
      ? 'analysis'
      : activeTab === 'radar'
        ? 'radar'
        : activeTab === 'activity'
          ? 'activity'
          : activeTab === 'freeze'
            ? 'freeze'
            : 'workspace';

  return (
    <AppShell
      workspaces={workspaces}
      activeWorkspace={workspace}
      activeNav={sidebarNav}
      breadcrumb={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: workspace?.name || 'Workspace' },
      ]}
      onRefreshWorkspaces={loadData}
    >
      {loading ? (
        <LoadingSkeleton />
      ) : !workspace ? (
        <div className="br-content">
          <div className="br-card" style={{ padding: 36, textAlign: 'center' }}>
            <div className="br-kicker" style={{ marginBottom: 8 }}>WORKSPACE NOT FOUND</div>
            <h1 className="br-h1" style={{ fontSize: 24, marginBottom: 10 }}>
              Project workspace could not be found in browser storage
            </h1>
            <p style={{ fontSize: 13.5, color: 'var(--br-muted)', marginBottom: 18 }}>
              It may have been deleted or created on a different browser profile.
            </p>
            <Link href="/dashboard" className="br-btn-primary">
              Return to Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <div className="br-content br-fade-in">
          <ProjectHeader
            workspace={workspace}
            saveStatus={saveStatus}
            onRename={async (nextName) => {
              await mutateWorkspace((ws) => ({ ...ws, name: nextName }));
              showToast('success', `Renamed to "${nextName}".`);
            }}
            onOpenInStepFlow={() => {
              activateWorkspaceInSession(workspace);
              router.push('/paste');
            }}
          />

          <ProjectTabs activeTab={activeTab} onChange={switchTab} />

          {activeTab === 'brief' && (
            <BriefEditor
              workspace={workspace}
              onEditLine={async (lineIdx, nextValue) => {
                await mutateWorkspace(
                  (ws) => {
                    const nextLines = [...ws.state.briefLines];
                    const nextItems = [...ws.state.items];
                    if (nextLines[lineIdx]) {
                      nextLines[lineIdx] = {
                        ...nextLines[lineIdx],
                        value: nextValue,
                        tag: 'EDITED BY YOU',
                      };
                    }
                    if (
                      nextItems[lineIdx] &&
                      nextValue.trim() &&
                      !/^to be confirmed$/i.test(nextValue.trim())
                    ) {
                      nextItems[lineIdx] = {
                        ...nextItems[lineIdx],
                        type: 'CONFIRMED',
                        value: nextValue,
                      };
                    }
                    return {
                      ...ws,
                      state: {
                        ...ws.state,
                        items: nextItems,
                        briefLines: nextLines,
                      },
                    };
                  },
                  {
                    type: 'brief_edited',
                    description: `Edited brief line "${workspace.state.briefLines[lineIdx]?.title || 'item'}"`,
                    section: 'brief',
                    actor: 'Developer',
                  }
                );
              }}
              onExportRecorded={async (kind) => {
                await recordWorkspaceEvent(workspace.id, {
                  type: 'export_generated',
                  description: `Exported brief as ${kind.toUpperCase()}`,
                  section: 'export',
                  actor: 'Developer',
                });
                await loadData();
                showToast('success', `Recorded ${kind.toUpperCase()} export.`);
              }}
            />
          )}

          {activeTab === 'analysis' && (
            <RequirementInspector
              workspace={workspace}
              onResolveSpread={async (itemIdx, chosen) => {
                await mutateWorkspace(
                  (ws) => {
                    const nextItems = [...ws.state.items];
                    const nextLines = [...ws.state.briefLines];
                    const target = { ...nextItems[itemIdx] };
                    target.type = 'CONFIRMED';
                    target.value = `${chosen[0]} — ${chosen[1]}`;
                    delete target.spread;
                    nextItems[itemIdx] = target;
                    if (nextLines[itemIdx]) {
                      nextLines[itemIdx] = {
                        ...nextLines[itemIdx],
                        value: target.value,
                        tag: `PICKED FROM "${target.quote}"`,
                      };
                    }
                    return {
                      ...ws,
                      state: {
                        ...ws.state,
                        items: nextItems,
                        briefLines: nextLines,
                      },
                    };
                  },
                  {
                    type: 'brief_edited',
                    description: `Clarified "${workspace.state.items[itemIdx]?.quote}" as ${chosen[0]}`,
                    section: 'analysis',
                    actor: 'Developer',
                  }
                );
                showToast('success', 'Clarification applied.');
              }}
              onJumpToReplies={() => switchTab('replies')}
            />
          )}

          {activeTab === 'replies' && (
            <ClientReplies
              workspace={workspace}
              onUpdateState={async (updater, ev) => {
                await mutateWorkspace(
                  updater,
                  ev
                    ? {
                        type: ev.type,
                        description: ev.description,
                        section: 'replies',
                        actor: ev.actor,
                      }
                    : undefined
                );
              }}
            />
          )}

          {activeTab === 'radar' && (
            <ScopeRadar
              workspace={workspace}
              onRecordDiff={async (check) => {
                await mutateWorkspace(
                  (ws) => ({ ...ws, lastScopeCheck: check }),
                  {
                    type: 'scope_changed',
                    description: check.added.length
                      ? `Scope Radar flagged ${check.added.length} new item(s): ${check.added.join(', ')}`
                      : 'Scope Radar checked follow-up message (no new scope added)',
                    section: 'radar',
                    actor: 'Developer',
                  }
                );
                showToast('info', 'Scope comparison saved.');
              }}
            />
          )}

          {activeTab === 'activity' && <ProjectActivity workspace={workspace} />}

          {activeTab === 'freeze' && (
            <FreezeVerification
              workspace={workspace}
              onFreezeBaseline={async (hash, confirmedValues) => {
                await mutateWorkspace(
                  (ws) => ({
                    ...ws,
                    frozenBaseline: {
                      hash,
                      frozenAt: new Date().toLocaleString(),
                      confirmedValues,
                    },
                  }),
                  {
                    type: 'scope_frozen',
                    description: `Scope baseline frozen (SHA-256 ${hash.slice(0, 12)})`,
                    section: 'freeze',
                    actor: 'Developer',
                  }
                );
                showToast('success', 'Baseline frozen with SHA-256 fingerprint.');
              }}
              onOpenScopeRadar={() => switchTab('radar')}
            />
          )}
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}

export default function ProjectWorkspacePage() {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <WorkspaceInner />
    </Suspense>
  );
}
