import { describe, expect, it } from 'vitest';
import { analyzeInstantPreview } from '@/lib/briefready/clientStore';
import {
  createBlankWorkspace,
  createDemoWorkspace,
  deleteWorkspace,
  deriveWorkspaceStatus,
  getWorkspace,
  listWorkspaces,
  putWorkspace,
  type ProjectWorkspace,
} from '@/lib/briefready/workspaceDb';
import {
  collectRecentActivity,
  computeAttentionAlerts,
  computeDashboardStats,
  computeIntelligenceInsights,
  matchesWorkspaceFilter,
  searchWorkspaces,
} from '@/lib/briefready/workspaceInsights';

describe('Dashboard IndexedDB workspace & deterministic insights', () => {
  it('creates, persists, reads, and deletes workspaces cleanly via fallback store', async () => {
    const ws = await createBlankWorkspace({ name: 'Bakery Redesign', clientLabel: 'Sweet Oven' });
    expect(ws.id).toMatch(/^proj_/);
    expect(deriveWorkspaceStatus(ws)).toBe('draft');

    const fetched = await getWorkspace(ws.id);
    expect(fetched?.name).toBe('Bakery Redesign');

    const analyzed = analyzeInstantPreview(
      'Build a modern website for my bakery quickly.'
    );
    const updated = await putWorkspace({
      ...ws,
      state: analyzed,
      updatedAt: new Date().toISOString(),
    });
    expect(deriveWorkspaceStatus(updated)).toBe('in_progress');
    expect(updated.lastScopeHash).toBeTruthy();

    const list = await listWorkspaces();
    expect(list.some((item) => item.id === ws.id)).toBe(true);

    await deleteWorkspace(ws.id);
    expect(await getWorkspace(ws.id)).toBeNull();
  });

  it('derives awaiting_client, ready_to_freeze, frozen, and archived statuses accurately', async () => {
    const analyzed = analyzeInstantPreview(
      'Build a 5-page portfolio website for an architecture studio. We will provide all photos and text. Launch deadline is 25 Dec.'
    );
    const base: ProjectWorkspace = {
      id: 'proj_status_test',
      name: 'Studio Site',
      clientLabel: 'Studio',
      projectType: 'website',
      category: 'Website',
      createdAt: '2026-12-26T10:00:00.000Z',
      updatedAt: '2026-12-26T10:05:00.000Z',
      archived: false,
      isSample: false,
      state: analyzed,
      activities: [],
    };

    // With pending missing fields + portalSharedAt -> awaiting_client
    expect(
      deriveWorkspaceStatus({ ...base, portalSharedAt: '2026-12-26T10:02:00.000Z' })
    ).toBe('awaiting_client');

    // Clear all unclear & missing -> ready_to_freeze
    const allConfirmedItems = base.state.items.map((it) => ({
      ...it,
      type: 'CONFIRMED' as const,
      value: it.value || 'Confirmed',
    }));
    expect(
      deriveWorkspaceStatus({
        ...base,
        state: { ...base.state, items: allConfirmedItems },
      })
    ).toBe('ready_to_freeze');

    // Frozen baseline -> frozen
    expect(
      deriveWorkspaceStatus({
        ...base,
        frozenBaseline: {
          hash: 'abc123',
          frozenAt: '2026-12-26T10:10:00.000Z',
          confirmedValues: ['What to Build: portfolio website'],
        },
      })
    ).toBe('frozen');

    // Archived overrides other flags
    expect(deriveWorkspaceStatus({ ...base, archived: true })).toBe('archived');
  });

  it('computes real stats excluding sample/archived projects, generates alerts, insights, and supports search', async () => {
    const sample = await createDemoWorkspace();
    expect(sample.isSample).toBe(true);

    const realState = analyzeInstantPreview(
      'Need a simple 1-page site with blog, user login, payment gateway ASAP.'
    );
    const realWs: ProjectWorkspace = {
      id: 'proj_real_1',
      name: 'Startup Portal',
      clientLabel: 'Founder',
      projectType: 'website',
      category: 'Website',
      createdAt: '2026-12-26T11:00:00.000Z',
      updatedAt: '2026-12-26T11:05:00.000Z',
      archived: false,
      isSample: false,
      state: realState,
      activities: [
        {
          id: 'act-1',
          type: 'project_created',
          description: 'Workspace created',
          section: 'intake',
          timestamp: '2026-12-26T11:00:00.000Z',
        },
      ],
    };

    const stats = computeDashboardStats([sample, realWs]);
    // Sample project is excluded from real KPI counts
    expect(stats.total).toBe(1);
    expect(stats.inProgress).toBe(1);
    expect(stats.needsAttention).toBe(1);
    expect(stats.frozen).toBe(0);

    const alerts = computeAttentionAlerts([realWs]);
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts.some((a) => a.href.includes('/dashboard/projects/proj_real_1'))).toBe(true);

    const insights = computeIntelligenceInsights([realWs]);
    expect(insights.length).toBeGreaterThan(0);

    const timeline = collectRecentActivity([realWs]);
    expect(timeline).toHaveLength(1);
    expect(timeline[0].projectName).toBe('Startup Portal');

    expect(searchWorkspaces([realWs], 'payment gateway')).toHaveLength(1);
    expect(searchWorkspaces([realWs], 'Startup Portal')).toHaveLength(1);
    expect(searchWorkspaces([realWs], 'nonexistent-keyword')).toHaveLength(0);

    expect(matchesWorkspaceFilter(realWs, 'needs_attention')).toBe(true);
    expect(matchesWorkspaceFilter(realWs, 'frozen')).toBe(false);

    await deleteWorkspace(sample.id);
  });
});
