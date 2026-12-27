'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  Bell,
  ChevronRight,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Lock,
  Menu,
  MessageSquare,
  Plus,
  Radar,
  Search,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  createBlankWorkspace,
  loadPreferences,
  savePreferences,
  type ProjectWorkspace,
} from '@/lib/briefready/workspaceDb';
import { computeAttentionAlerts } from '@/lib/briefready/workspaceInsights';
import { CommandPalette } from './CommandPalette';
import { NotificationPanel } from './NotificationPanel';

interface AppShellProps {
  workspaces: ProjectWorkspace[];
  activeWorkspace?: ProjectWorkspace | null;
  activeNav?:
    | 'overview'
    | 'projects'
    | 'portals'
    | 'analysis'
    | 'radar'
    | 'activity'
    | 'freeze'
    | 'workspace';
  breadcrumb: Array<{ label: string; href?: string }>;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onNavigateView?: (view: 'overview' | 'projects' | 'portals' | 'activity') => void;
  onRefreshWorkspaces?: () => void;
  children: ReactNode;
}

export function AppShell({
  workspaces,
  activeWorkspace,
  activeNav = 'overview',
  breadcrumb,
  searchQuery = '',
  onSearchChange,
  onNavigateView,
  onRefreshWorkspaces,
  children,
}: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifReadAt, setNotifReadAt] = useState<string | undefined>(undefined);

  useEffect(() => {
    const prefs = loadPreferences();
    setNotifReadAt(prefs.notificationsReadAt);
    if (typeof prefs.sidebarCollapsed === 'boolean') {
      setCollapsed(prefs.sidebarCollapsed);
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      savePreferences({ sidebarCollapsed: next });
      return next;
    });
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const alerts = computeAttentionAlerts(workspaces);
  const hasUnread =
    alerts.length > 0 &&
    (!notifReadAt ||
      workspaces.some((w) => w.updatedAt > notifReadAt));

  const targetWs = activeWorkspace ?? workspaces[0];
  const frozenCount = workspaces.filter((w) => Boolean(w.frozenBaseline) && !w.archived).length;

  async function handleCreateNewBrief() {
    await createBlankWorkspace();
    onRefreshWorkspaces?.();
    router.push('/paste');
  }

  function openWorkspaceTab(tab: 'analysis' | 'radar' | 'activity' | 'freeze') {
    setMobileOpen(false);
    if (targetWs) {
      router.push(`/dashboard/projects/${targetWs.id}?tab=${tab}`);
    } else {
      router.push('/dashboard');
    }
  }

  function goDashboardView(view: 'overview' | 'projects' | 'portals' | 'activity') {
    setMobileOpen(false);
    if (pathname === '/dashboard' && onNavigateView) {
      onNavigateView(view);
      return;
    }
    router.push(view === 'overview' ? '/dashboard' : `/dashboard?view=${view}`);
  }

  return (
    <div className={`br-app ${collapsed ? 'is-collapsed' : ''}`}>
      {/* Mobile Drawer Backdrop */}
      <div
        className={`br-drawer-backdrop ${mobileOpen ? 'is-open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      {/* Persistent Sidebar */}
      <aside className={`br-sidebar ${mobileOpen ? 'is-mobile-open' : ''}`} aria-label="Workspace navigation">
        <div>
          <div className="br-side-brand">
            <Link href="/" className="br-side-brand-link" onClick={() => setMobileOpen(false)}>
              <img src="/br-logo.png" alt="BriefReady" style={{ height: 26, width: 'auto', display: 'block' }} />
              <div>
                <div className="br-side-wordmark">BRIEFREADY</div>
                <div className="br-side-sub">BROWSER WORKSPACE</div>
              </div>
            </Link>
            {mobileOpen && (
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close sidebar">
                <X size={16} color="#93a199" />
              </button>
            )}
          </div>

          <div className="br-side-group">
            <div className="br-side-label">Workspace</div>
            <button
              type="button"
              className={`br-nav-item ${activeNav === 'overview' ? 'is-active' : ''}`}
              onClick={() => goDashboardView('overview')}
            >
              <LayoutDashboard size={15} />
              <span>Overview</span>
            </button>
            <button
              type="button"
              className={`br-nav-item ${activeNav === 'projects' ? 'is-active' : ''}`}
              onClick={() => goDashboardView('projects')}
            >
              <FolderKanban size={15} />
              <span>All Projects</span>
              <span className="br-nav-pill">{workspaces.filter((w) => !w.archived).length}</span>
            </button>
            <button
              type="button"
              className="br-nav-item"
              onClick={handleCreateNewBrief}
            >
              <Plus size={15} color="#10b981" />
              <span>Create New Brief</span>
            </button>
            <button
              type="button"
              className={`br-nav-item ${activeNav === 'portals' ? 'is-active' : ''}`}
              onClick={() => goDashboardView('portals')}
            >
              <MessageSquare size={15} />
              <span>Client Portals</span>
            </button>
          </div>

          <div className="br-side-group">
            <div className="br-side-label">Project Management</div>
            <button
              type="button"
              className={`br-nav-item ${activeNav === 'analysis' ? 'is-active' : ''}`}
              onClick={() => openWorkspaceTab('analysis')}
              title={targetWs ? `Inspect ${targetWs.name}` : 'Create a project first'}
            >
              <ShieldCheck size={15} />
              <span>Requirement Analysis</span>
            </button>
            <button
              type="button"
              className={`br-nav-item ${activeNav === 'radar' ? 'is-active' : ''}`}
              onClick={() => openWorkspaceTab('radar')}
            >
              <Radar size={15} />
              <span>Scope Radar</span>
            </button>
            <button
              type="button"
              className={`br-nav-item ${activeNav === 'activity' ? 'is-active' : ''}`}
              onClick={() =>
                activeWorkspace
                  ? openWorkspaceTab('activity')
                  : goDashboardView('activity')
              }
            >
              <Activity size={15} />
              <span>Activity History</span>
            </button>
            <button
              type="button"
              className={`br-nav-item ${activeNav === 'freeze' ? 'is-active' : ''}`}
              onClick={() => openWorkspaceTab('freeze')}
            >
              <Lock size={15} />
              <span>Frozen Briefs</span>
              {frozenCount > 0 && <span className="br-nav-pill">{frozenCount}</span>}
            </button>
          </div>
        </div>

        <div className="br-side-footer">
          <button
            type="button"
            className="br-nav-item"
            onClick={() => {
              setMobileOpen(false);
              setSettingsOpen(true);
            }}
          >
            <Settings size={15} />
            <span>Settings</span>
          </button>
          <button
            type="button"
            className="br-nav-item"
            onClick={() => {
              setMobileOpen(false);
              setHelpOpen(true);
            }}
          >
            <HelpCircle size={15} />
            <span>Help / About</span>
          </button>

          <div className="br-profile-card">
            <div className="br-avatar">BR</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--br-text)' }}>
                Local Workspace
              </div>
              <div className="mono" style={{ fontSize: 9.5, color: 'var(--br-muted)' }}>
                INDEXEDDB · DEVICE ONLY
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="br-main-col">
        <header className="br-topbar">
          <div className="br-topbar-left">
            <button
              type="button"
              className="br-collapse-btn"
              onClick={toggleCollapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <Menu size={18} />
            </button>
            <button
              type="button"
              className="br-mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>

            <nav className="br-breadcrumb" aria-label="Breadcrumb">
              {breadcrumb.map((item, idx) => (
                <span key={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {idx > 0 && <ChevronRight size={12} color="#93a199" />}
                  {item.href ? (
                    <Link href={item.href} style={{ color: 'var(--br-muted)' }}>
                      {item.label}
                    </Link>
                  ) : (
                    <strong>{item.label}</strong>
                  )}
                </span>
              ))}
            </nav>
          </div>

          <div className="br-topbar-right">
            {onSearchChange ? (
              <div className="br-search-wrap">
                <Search size={13} color="#93a199" />
                <input
                  className="br-search-input"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search projects, quotes..."
                  aria-label="Search projects"
                />
                <button
                  type="button"
                  className="br-kbd"
                  onClick={() => setCmdOpen(true)}
                  title="Open command palette"
                >
                  ⌘K
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="br-icon-btn"
                onClick={() => setCmdOpen(true)}
              >
                <Search size={13} />
                <span>SEARCH</span>
                <span className="br-kbd">⌘K</span>
              </button>
            )}

            <button
              type="button"
              className="br-icon-btn"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Open notifications"
            >
              <Bell size={14} />
              {hasUnread && <span className="br-unread-dot" aria-label="Unread alerts" />}
            </button>

            <button
              type="button"
              className="br-icon-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="Workspace settings"
            >
              <span className="mono" style={{ color: 'var(--br-emerald-hi)' }}>LOCAL</span>
            </button>
          </div>
        </header>

        {children}
      </div>

      <NotificationPanel
        open={notifOpen}
        alerts={alerts}
        onClose={() => setNotifOpen(false)}
        onMarkAllRead={() => {
          const now = new Date().toISOString();
          savePreferences({ notificationsReadAt: now });
          setNotifReadAt(now);
          setNotifOpen(false);
        }}
      />

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        workspaces={workspaces}
        onCreateNew={handleCreateNewBrief}
      />

      {/* Settings Dialog */}
      {settingsOpen && (
        <div className="br-modal-backdrop" role="dialog" aria-modal="true" aria-label="Workspace settings">
          <div className="br-modal br-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--br-line)', paddingBottom: 12, marginBottom: 14 }}>
              <span className="mono" style={{ fontSize: 11, color: 'var(--br-emerald-hi)', letterSpacing: '0.12em' }}>
                WORKSPACE SETTINGS
              </span>
              <button type="button" onClick={() => setSettingsOpen(false)} aria-label="Close settings">
                <X size={16} color="#93a199" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13, color: 'var(--br-muted)', lineHeight: 1.6 }}>
              <div className="br-card" style={{ padding: 14 }}>
                <div style={{ color: 'var(--br-text)', fontWeight: 500, marginBottom: 4 }}>
                  Browser-Local IndexedDB Storage
                </div>
                <p>
                  Project workspaces ({workspaces.length} stored) persist locally in your browser&apos;s IndexedDB (<code className="mono">briefready_db</code>). Data stays on this device and does not sync across browsers or devices, except temporary Client Reply Portal relays (<code className="mono">/api/portal</code>, 24h TTL).
                </p>
              </div>
              <div className="br-card" style={{ padding: 14 }}>
                <div style={{ color: 'var(--br-text)', fontWeight: 500, marginBottom: 4 }}>
                  Privacy &amp; Third-Party AI Notice
                </div>
                <p>
                  BriefReady masks detected emails, phone numbers, and IDs before calling Gemini, and rejects unverified quotes. Free-tier AI requests may be processed by the model provider — avoid pasting confidential secrets.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Help / About Dialog */}
      {helpOpen && (
        <div className="br-modal-backdrop" role="dialog" aria-modal="true" aria-label="About BriefReady">
          <div className="br-modal br-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--br-line)', paddingBottom: 12, marginBottom: 14 }}>
              <span className="mono" style={{ fontSize: 11, color: 'var(--br-emerald-hi)', letterSpacing: '0.12em' }}>
                ABOUT BRIEFREADY
              </span>
              <button type="button" onClick={() => setHelpOpen(false)} aria-label="Close help">
                <X size={16} color="#93a199" />
              </button>
            </div>
            <div style={{ fontSize: 13, color: 'var(--br-muted)', lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ color: 'var(--br-text)' }}>
                <strong>BriefReady</strong> — Quote-locked project brief extraction, client clarification, and scope protection.
              </p>
              <p>
                Every confirmed item is backed by an exact verbatim substring quote verified in UTF-16 offsets. Unclear terms show 3 concrete readings instead of guessing, and missing fields remain marked <strong>To be confirmed</strong>.
              </p>
              <p>
                Use <code className="mono">Ctrl+K</code> / <code className="mono">Cmd+K</code> anywhere in the workspace to search projects or jump between Scope Radar and Frozen Briefs.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
