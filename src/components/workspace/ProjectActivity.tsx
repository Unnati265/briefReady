'use client';

import { Activity } from 'lucide-react';
import type { ProjectWorkspace } from '@/lib/briefready/workspaceDb';

export function ProjectActivity({ workspace }: { workspace: ProjectWorkspace }) {
  return (
    <div className="br-card">
      <div className="br-section-hdr">
        <div>
          <div className="br-kicker">AUDIT TRAIL</div>
          <h2 className="br-section-title">Project Activity ({workspace.activities.length})</h2>
        </div>
      </div>

      {workspace.activities.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--br-muted)' }}>
          No recorded events for this workspace yet.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {workspace.activities.map((act) => (
            <div
              key={act.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '10px 12px',
                border: '1px solid var(--br-line)',
                background: 'rgba(8, 11, 9, 0.72)',
              }}
            >
              <Activity size={14} color="#10b981" style={{ marginTop: 2, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: 'var(--br-text)' }}>{act.description}</div>
                <div className="mono" style={{ fontSize: 10, color: 'var(--br-muted)', marginTop: 4 }}>
                  SECTION: {act.section.toUpperCase()}
                  {act.actor ? ` · SOURCE: ${act.actor.toUpperCase()}` : ''} ·{' '}
                  {new Date(act.timestamp).toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
