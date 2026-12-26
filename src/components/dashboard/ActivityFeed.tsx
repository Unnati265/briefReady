'use client';

import Link from 'next/link';
import {
  Activity,
  Download,
  Edit3,
  FileText,
  Lock,
  MessageSquare,
  PlusCircle,
  Radar,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { TimelineEntry } from '@/lib/briefready/workspaceInsights';

function iconFor(type: TimelineEntry['type']) {
  switch (type) {
    case 'project_created':
      return <PlusCircle size={13} color="#10b981" />;
    case 'message_submitted':
      return <FileText size={13} color="#d7cdb7" />;
    case 'requirements_extracted':
      return <ShieldCheck size={13} color="#10b981" />;
    case 'brief_edited':
      return <Edit3 size={13} color="#c49a53" />;
    case 'portal_shared':
      return <Send size={13} color="#10b981" />;
    case 'client_reply_received':
      return <MessageSquare size={13} color="#10b981" />;
    case 'scope_changed':
      return <Radar size={13} color="#c49a53" />;
    case 'scope_frozen':
      return <Lock size={13} color="#10b981" />;
    case 'export_generated':
      return <Download size={13} color="#d7cdb7" />;
    default:
      return <Activity size={13} color="#93a199" />;
  }
}

export function ActivityFeed({
  entries,
  title = 'Recent Activity',
}: {
  entries: TimelineEntry[];
  title?: string;
}) {
  return (
    <section className="br-card" aria-label={title}>
      <div className="br-section-hdr" style={{ marginBottom: 10 }}>
        <div>
          <div className="br-kicker">CHRONOLOGICAL LOG</div>
          <h2 className="br-section-title">{title}</h2>
        </div>
      </div>

      {entries.length === 0 ? (
        <p style={{ fontSize: 12.5, color: 'var(--br-muted)' }}>
          No recorded events yet. Actions inside a workspace appear here automatically.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {entries.map((ev) => (
            <Link
              key={ev.id}
              href={`/dashboard/projects/${ev.workspaceId}?tab=${ev.section === 'intake' ? 'brief' : ev.section}`}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                paddingBottom: 10,
                borderBottom: '1px solid var(--br-line)',
              }}
            >
              <span style={{ marginTop: 2, flexShrink: 0 }}>{iconFor(ev.type)}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 12.5, color: 'var(--br-text)', lineHeight: 1.45 }}>
                  {ev.description}
                </div>
                <div className="mono" style={{ fontSize: 10, color: 'var(--br-muted)', marginTop: 3 }}>
                  <span style={{ color: 'var(--br-emerald-hi)' }}>{ev.projectName}</span> ·{' '}
                  {new Date(ev.timestamp).toLocaleString()}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
