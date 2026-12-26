import { computeScopeRadar } from './scopeRadar';
import {
  deriveWorkspaceStatus,
  getWorkspaceMetrics,
  hasPostFreezeChanges,
  type ProjectWorkspace,
  type WorkspaceActivity,
} from './workspaceDb';

export interface DashboardStats {
  total: number;
  inProgress: number;
  needsAttention: number;
  frozen: number;
  awaitingClient: number;
}

export type AlertSeverity = 'high' | 'medium' | 'low';

export interface AttentionAlert {
  id: string;
  workspaceId: string;
  projectName: string;
  title: string;
  detail: string;
  severity: AlertSeverity;
  actionLabel: string;
  href: string;
}

export interface IntelligenceInsight {
  id: string;
  workspaceId: string;
  projectName: string;
  kind: 'finding' | 'suggestion';
  message: string;
  href: string;
  actionLabel: string;
}

export interface TimelineEntry extends WorkspaceActivity {
  workspaceId: string;
  projectName: string;
}

export function computeDashboardStats(workspaces: ProjectWorkspace[]): DashboardStats {
  const nonSample = workspaces.filter((w) => !w.isSample && !w.archived);
  let inProgress = 0;
  let needsAttention = 0;
  let frozen = 0;
  let awaitingClient = 0;

  for (const ws of nonSample) {
    const m = getWorkspaceMetrics(ws);
    if (m.status === 'frozen') frozen++;
    if (m.status === 'awaiting_client') awaitingClient++;
    if (m.status === 'in_progress' || m.status === 'awaiting_client' || m.status === 'ready_to_freeze') {
      inProgress++;
    }

    const radar = computeScopeRadar(ws.state.raw, ws.state.items, ws.state.briefLines);
    const hasActionableGap =
      m.unclear > 0 ||
      m.missing > 0 ||
      radar.warnings.length > 0 ||
      hasPostFreezeChanges(ws) ||
      Boolean(ws.lastScopeCheck?.added.length);

    if (hasActionableGap) needsAttention++;
  }

  return {
    total: nonSample.length,
    inProgress,
    needsAttention,
    frozen,
    awaitingClient,
  };
}

export function computeAttentionAlerts(workspaces: ProjectWorkspace[]): AttentionAlert[] {
  const alerts: AttentionAlert[] = [];

  for (const ws of workspaces) {
    if (ws.archived) continue;
    const m = getWorkspaceMetrics(ws);
    const radar = computeScopeRadar(ws.state.raw, ws.state.items, ws.state.briefLines);

    if (hasPostFreezeChanges(ws) || (ws.lastScopeCheck?.added.length ?? 0) > 0) {
      alerts.push({
        id: `alert-drift-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        title: 'Scope change detected after baseline lock',
        detail: ws.lastScopeCheck?.added.length
          ? `New scope items: ${ws.lastScopeCheck.added.join(', ')}.`
          : 'Current brief content differs from the frozen SHA-256 snapshot.',
        severity: 'high',
        actionLabel: 'Inspect Scope Radar',
        href: `/dashboard/projects/${ws.id}?tab=radar`,
      });
    }

    if (radar.warnings.length > 0) {
      alerts.push({
        id: `alert-radar-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        title: 'Scope or timeline conflict detected',
        detail: radar.warnings[0],
        severity: 'high',
        actionLabel: 'Open Scope Radar',
        href: `/dashboard/projects/${ws.id}?tab=radar`,
      });
    }

    if (m.unclear > 0) {
      const firstUnclear = ws.state.items.find((i) => i.type === 'UNCLEAR');
      alerts.push({
        id: `alert-unclear-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        title: `${m.unclear} unclear requirement${m.unclear > 1 ? 's' : ''} need clarification`,
        detail: firstUnclear
          ? `Vague quote "${firstUnclear.quote}" has not been resolved.`
          : 'Review ambiguous wording with the client.',
        severity: 'medium',
        actionLabel: 'Review Requirements',
        href: `/dashboard/projects/${ws.id}?tab=analysis`,
      });
    }

    if (m.status === 'awaiting_client') {
      alerts.push({
        id: `alert-client-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        title: 'Client response pending',
        detail: `${m.answeredQuestions}/${m.totalQuestions} clarification questions answered via portal.`,
        severity: 'medium',
        actionLabel: 'Open Client Replies',
        href: `/dashboard/projects/${ws.id}?tab=replies`,
      });
    } else if (m.missing > 0 && ws.state.items.length > 0) {
      alerts.push({
        id: `alert-missing-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        title: `${m.missing} missing decision${m.missing > 1 ? 's' : ''} marked To be confirmed`,
        detail: 'Share clarification questions before locking the final project brief.',
        severity: 'low',
        actionLabel: 'Send Questions',
        href: `/dashboard/projects/${ws.id}?tab=replies`,
      });
    }
  }

  const sevRank: Record<AlertSeverity, number> = { high: 0, medium: 1, low: 2 };
  return alerts.sort((a, b) => sevRank[a.severity] - sevRank[b.severity]);
}

/**
 * Deterministic frontend-only intelligence panel.
 * Computes actionable observations strictly from structured project state,
 * without inventing facts or simulating an AI call.
 */
export function computeIntelligenceInsights(
  workspaces: ProjectWorkspace[]
): IntelligenceInsight[] {
  const insights: IntelligenceInsight[] = [];
  const active = workspaces.filter((w) => !w.archived);

  for (const ws of active) {
    const m = getWorkspaceMetrics(ws);
    const radar = computeScopeRadar(ws.state.raw, ws.state.items, ws.state.briefLines);

    if (ws.frozenBaseline && hasPostFreezeChanges(ws)) {
      insights.push({
        id: `ins-freeze-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        kind: 'finding',
        message: `${ws.name} has been edited since its baseline was frozen (${ws.frozenBaseline.hash.slice(0, 12)}). Review Scope Radar before accepting new work.`,
        href: `/dashboard/projects/${ws.id}?tab=freeze`,
        actionLabel: 'Verify Baseline',
      });
    } else if (m.status === 'ready_to_freeze') {
      insights.push({
        id: `ins-ready-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        kind: 'suggestion',
        message: `${ws.name} has 0 unresolved items (${m.readiness}% readiness). Consider freezing a SHA-256 baseline before starting build work.`,
        href: `/dashboard/projects/${ws.id}?tab=freeze`,
        actionLabel: 'Freeze Scope',
      });
    } else if (radar.warnings.length > 0) {
      insights.push({
        id: `ins-clash-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        kind: 'finding',
        message: `${ws.name} estimates ~${radar.estimatedDaysMin}–${radar.estimatedDaysMax} days (${radar.complexity} complexity). ${radar.warnings[0]}`,
        href: `/dashboard/projects/${ws.id}?tab=radar`,
        actionLabel: 'Inspect Trade-Offs',
      });
    } else if (m.unclear > 0) {
      const unclearTerms = ws.state.items
        .filter((i) => i.type === 'UNCLEAR')
        .slice(0, 2)
        .map((i) => `"${i.quote}"`)
        .join(', ');
      insights.push({
        id: `ins-unc-${ws.id}`,
        workspaceId: ws.id,
        projectName: ws.name,
        kind: 'suggestion',
        message: `${ws.name} still has ${m.unclear} unclear item(s) (${unclearTerms}). Share the Client Reply Portal to lock exact expectations before freezing.`,
        href: `/dashboard/projects/${ws.id}?tab=replies`,
        actionLabel: 'Clarify Now',
      });
    }
  }

  return insights.slice(0, 5);
}

export function collectRecentActivity(
  workspaces: ProjectWorkspace[],
  limit = 20
): TimelineEntry[] {
  const entries: TimelineEntry[] = [];
  for (const ws of workspaces) {
    for (const act of ws.activities) {
      entries.push({
        ...act,
        workspaceId: ws.id,
        projectName: ws.name,
      });
    }
  }
  return entries
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, limit);
}

export function searchWorkspaces(
  workspaces: ProjectWorkspace[],
  query: string
): ProjectWorkspace[] {
  const q = query.trim().toLowerCase();
  if (!q) return workspaces;

  return workspaces.filter((ws) => {
    if (ws.name.toLowerCase().includes(q)) return true;
    if (ws.clientLabel.toLowerCase().includes(q)) return true;
    if (ws.category.toLowerCase().includes(q)) return true;
    if (ws.state.raw.toLowerCase().includes(q)) return true;
    if (
      ws.state.items.some(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.quote.toLowerCase().includes(q) ||
          it.value.toLowerCase().includes(q)
      )
    ) {
      return true;
    }
    if (
      ws.state.briefLines.some(
        (ln) =>
          ln.title.toLowerCase().includes(q) ||
          ln.value.toLowerCase().includes(q)
      )
    ) {
      return true;
    }
    return false;
  });
}

export function matchesWorkspaceFilter(
  ws: ProjectWorkspace,
  filter: 'all' | 'in_progress' | 'awaiting_client' | 'needs_attention' | 'frozen' | 'archived'
): boolean {
  const status = deriveWorkspaceStatus(ws);
  if (filter === 'archived') return status === 'archived';
  if (status === 'archived') return false;
  if (filter === 'all') return true;
  if (filter === 'frozen') return status === 'frozen';
  if (filter === 'awaiting_client') return status === 'awaiting_client';
  if (filter === 'in_progress') {
    return status === 'in_progress' || status === 'awaiting_client' || status === 'ready_to_freeze';
  }
  if (filter === 'needs_attention') {
    const m = getWorkspaceMetrics(ws);
    const radar = computeScopeRadar(ws.state.raw, ws.state.items, ws.state.briefLines);
    return (
      m.unclear > 0 ||
      m.missing > 0 ||
      radar.warnings.length > 0 ||
      hasPostFreezeChanges(ws)
    );
  }
  return true;
}
