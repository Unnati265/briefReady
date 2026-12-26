'use client';

import Link from 'next/link';
import { Copy, ExternalLink, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { encodePortalPayload } from '@/lib/briefready/portal';
import {
  getWorkspaceMetrics,
  type ProjectWorkspace,
} from '@/lib/briefready/workspaceDb';

export function ClientPortalsPanel({
  workspaces,
  onPortalShared,
}: {
  workspaces: ProjectWorkspace[];
  onPortalShared: (wsId: string) => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const eligible = workspaces.filter((w) => !w.archived && w.state.questions.length > 0);

  return (
    <section className="br-card" aria-label="Client reply portals">
      <div className="br-section-hdr">
        <div>
          <div className="br-kicker">CLIENT CLARIFICATION LINKS</div>
          <h2 className="br-section-title">Client Portals ({eligible.length})</h2>
        </div>
      </div>

      {eligible.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--br-muted)', lineHeight: 1.6 }}>
          No projects have clarification questions yet. Analyze a client message in <Link href="/paste" style={{ color: 'var(--br-emerald-hi)' }}>/paste</Link> to generate a shareable Client Reply Portal link.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {eligible.map((ws) => {
            const m = getWorkspaceMetrics(ws);
            const url =
              typeof window !== 'undefined'
                ? `${window.location.origin}/reply?p=${encodeURIComponent(
                    encodePortalPayload(
                      ws.state.raw,
                      ws.state.questions,
                      ws.name,
                      ws.state.portalSid
                    )
                  )}`
                : '';

            return (
              <div
                key={ws.id}
                style={{
                  padding: 14,
                  border: '1px solid var(--br-line)',
                  background: 'rgba(8, 11, 9, 0.72)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 14,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 220 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <MessageSquare size={14} color="#10b981" />
                    <Link href={`/dashboard/projects/${ws.id}?tab=replies`} style={{ fontSize: 14.5, fontWeight: 500 }}>
                      {ws.name}
                    </Link>
                    {ws.isSample && <span className="br-badge br-badge--gold">SAMPLE DATA</span>}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: 'var(--br-muted)', marginTop: 4 }}>
                    {m.answeredQuestions}/{m.totalQuestions} questions answered ·{' '}
                    {ws.portalSharedAt
                      ? `Shared ${new Date(ws.portalSharedAt).toLocaleDateString()}`
                      : 'Link ready to share'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {url && (
                    <>
                      <button
                        type="button"
                        className="br-btn-secondary"
                        style={{ padding: '7px 12px', fontSize: 10.5 }}
                        onClick={() => {
                          navigator.clipboard?.writeText(url);
                          setCopiedId(ws.id);
                          onPortalShared(ws.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                      >
                        <Copy size={12} />
                        <span>{copiedId === ws.id ? 'Copied Link!' : 'Copy Portal Link'}</span>
                      </button>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="br-btn-secondary"
                        style={{ padding: '7px 12px', fontSize: 10.5 }}
                        onClick={() => onPortalShared(ws.id)}
                      >
                        <span>Open Portal</span>
                        <ExternalLink size={12} />
                      </a>
                    </>
                  )}
                  <Link
                    href={`/dashboard/projects/${ws.id}?tab=replies`}
                    className="br-btn-primary"
                    style={{ padding: '7px 12px', fontSize: 10.5 }}
                  >
                    Manage Replies
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
