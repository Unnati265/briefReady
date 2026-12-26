'use client';

import { Copy, Download, Printer } from 'lucide-react';
import { useState } from 'react';
import { computeReadiness } from '@/lib/briefready/clientStore';
import { computeScopeRadar } from '@/lib/briefready/scopeRadar';
import type { ProjectWorkspace } from '@/lib/briefready/workspaceDb';

interface BriefEditorProps {
  workspace: ProjectWorkspace;
  onEditLine: (lineIdx: number, nextValue: string) => Promise<void>;
  onExportRecorded: (kind: 'pdf' | 'markdown') => Promise<void>;
}

function provenanceLabel(tag: string): { text: string; cls: string } {
  if (tag === 'EDITED BY YOU') {
    return { text: 'Manually edited', cls: 'br-badge--gold' };
  }
  if (tag === 'UNCLEAR') {
    return { text: 'Requires clarification', cls: 'br-badge--gold' };
  }
  if (tag === 'TO BE CONFIRMED') {
    return { text: 'To be confirmed', cls: 'br-badge--red' };
  }
  if (tag.startsWith('CLIENT PORTAL') || tag.startsWith('CLIENT MCQ') || tag.startsWith('CLIENT REPLY') || tag.startsWith('CLIENT MSG') || tag.startsWith('MATCHED MSG') || tag.startsWith('PICKED FROM')) {
    return { text: 'Client clarification', cls: 'br-badge--emerald' };
  }
  return { text: 'Extracted from client', cls: 'br-badge--emerald' };
}

export function BriefEditor({
  workspace,
  onEditLine,
  onExportRecorded,
}: BriefEditorProps) {
  const [copied, setCopied] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const { state } = workspace;

  const readiness = computeReadiness(state.items);
  const radar = computeScopeRadar(state.raw, state.items, state.briefLines);

  const confirmedLines = state.briefLines
    .map((ln, idx) => ({ ln, idx, item: state.items[idx] }))
    .filter(({ ln }) => ln.tag !== 'UNCLEAR' && ln.tag !== 'TO BE CONFIRMED');
  const unclearLines = state.briefLines
    .map((ln, idx) => ({ ln, idx, item: state.items[idx] }))
    .filter(({ ln }) => ln.tag === 'UNCLEAR');
  const missingLines = state.briefLines
    .map((ln, idx) => ({ ln, idx, item: state.items[idx] }))
    .filter(({ ln }) => ln.tag === 'TO BE CONFIRMED');

  const timelineOrBudget = confirmedLines.filter(({ ln }) =>
    /timeline|budget|deadline|launch/i.test(ln.title)
  );
  const functionalLines = confirmedLines.filter(
    ({ ln }) => !/timeline|budget|deadline|launch/i.test(ln.title)
  );

  const plainBrief =
    `# ${workspace.name}\n\n` +
    `**Category:** ${workspace.category}  \n` +
    `**Readiness:** ${readiness}%  \n` +
    `**Estimated Scope:** ~${radar.estimatedDaysMin}-${radar.estimatedDaysMax} days (${radar.complexity})\n\n` +
    `## Functional & Project Scope\n` +
    (confirmedLines.length
      ? confirmedLines.map(({ ln }) => `- **${ln.title}:** ${ln.value}`).join('\n')
      : `- No confirmed requirements yet.`) +
    (unclearLines.length
      ? `\n\n## Requires Clarification\n` + unclearLines.map(({ ln }) => `- **${ln.title}:** ${ln.value}`).join('\n')
      : '') +
    (missingLines.length
      ? `\n\n## Missing Decisions (To Be Confirmed)\n` + missingLines.map(({ ln }) => `- **${ln.title}:** To be confirmed`).join('\n')
      : '') +
    (state.questions.length
      ? `\n\n## Open Questions\n` + state.questions.map((q, i) => `${i + 1}. ${q.q}`).join('\n')
      : '') +
    `\n\n## Original Client Message\n> ${state.raw || 'No client message captured yet.'}\n`;

  async function handleDownloadMd() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([plainBrief], { type: 'text/markdown' }));
    a.download = `${workspace.name.replace(/[^a-z0-9]+/gi, '_')}_Brief.md`;
    a.click();
    await onExportRecorded('markdown');
  }

  async function handlePrintPdf() {
    await onExportRecorded('pdf');
    window.print();
  }

  const versionEvents = workspace.activities.filter(
    (a) => a.type === 'scope_frozen' || a.type === 'brief_edited' || a.type === 'requirements_extracted'
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Action Bar */}
      <div className="br-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="br-kicker">EDITABLE DELIVERABLE</div>
          <h2 className="br-section-title">Structured Project Brief</h2>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="br-btn-secondary"
            onClick={() => setShowVersions((v) => !v)}
          >
            History ({versionEvents.length})
          </button>
          <button type="button" className="br-btn-secondary" onClick={handlePrintPdf}>
            <Printer size={13} />
            <span>Export PDF</span>
          </button>
          <button type="button" className="br-btn-secondary" onClick={handleDownloadMd}>
            <Download size={13} />
            <span>Export Markdown</span>
          </button>
          <button
            type="button"
            className="br-btn-primary"
            onClick={() => {
              navigator.clipboard?.writeText(plainBrief);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            <Copy size={13} />
            <span>{copied ? 'Copied Brief' : 'Copy Brief'}</span>
          </button>
        </div>
      </div>

      {showVersions && (
        <div className="br-card">
          <div className="br-kicker" style={{ marginBottom: 8 }}>RECORDED BRIEF MILESTONES</div>
          {versionEvents.length === 0 ? (
            <p style={{ fontSize: 12.5, color: 'var(--br-muted)' }}>No saved revisions recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {versionEvents.map((ev) => (
                <div key={ev.id} className="mono" style={{ fontSize: 11, color: 'var(--br-beige)' }}>
                  [{new Date(ev.timestamp).toLocaleString()}] {ev.description}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Overview & Objectives */}
      <div className="br-split-2">
        <div className="br-card">
          <div className="br-kicker" style={{ marginBottom: 6 }}>PROJECT OVERVIEW</div>
          <p style={{ fontSize: 13.5, lineHeight: 1.6, color: 'var(--br-text)' }}>
            {state.raw.trim()
              ? `${workspace.category} brief derived from verified client communication (${confirmedLines.length} confirmed, ${unclearLines.length} unclear, ${missingLines.length} missing).`
              : 'No client message submitted yet. Open /paste to analyze a client request.'}
          </p>
          <div className="mono" style={{ fontSize: 11, color: 'var(--br-muted)', marginTop: 10 }}>
            EST. EFFORT: ~{radar.estimatedDaysMin}–{radar.estimatedDaysMax} DAYS ({radar.complexity}) · MODE: {state.apiMode.toUpperCase()}
          </div>
        </div>

        <div className="br-card">
          <div className="br-kicker" style={{ marginBottom: 6 }}>TIMELINE, BUDGET &amp; CONSTRAINTS</div>
          {timelineOrBudget.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--br-muted)', lineHeight: 1.55 }}>
              Timeline and budget were not confirmed in the message — listed under Missing Decisions below.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {timelineOrBudget.map(({ ln, idx }) => {
                const prov = provenanceLabel(ln.tag);
                return (
                  <div key={idx} style={{ border: '1px solid var(--br-line)', padding: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 500 }}>{ln.title}</span>
                      <span className={`br-badge ${prov.cls}`}>{prov.text}</span>
                    </div>
                    <input
                      value={ln.value}
                      onChange={(e) => onEditLine(idx, e.target.value)}
                      style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', color: 'var(--br-beige)', fontSize: 13 }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Functional Requirements & Deliverables */}
      <div className="br-card">
        <div className="br-kicker" style={{ marginBottom: 10 }}>
          FUNCTIONAL REQUIREMENTS &amp; DELIVERABLES ({functionalLines.length})
        </div>
        {functionalLines.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--br-muted)' }}>
            No confirmed requirements yet. Review unclear items or paste a client request.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {functionalLines.map(({ ln, idx, item }) => {
              const prov = provenanceLabel(ln.tag);
              return (
                <div
                  key={idx}
                  style={{
                    border: '1px solid var(--br-line)',
                    borderLeft: '3px solid var(--br-emerald-hi)',
                    padding: '10px 12px',
                    background: 'rgba(8, 11, 9, 0.72)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>{ln.title}</span>
                    <span className={`br-badge ${prov.cls}`}>{prov.text}</span>
                  </div>
                  <input
                    value={ln.value}
                    onChange={(e) => onEditLine(idx, e.target.value)}
                    aria-label={`Edit ${ln.title}`}
                    style={{
                      width: '100%',
                      background: 'rgba(16, 32, 25, 0.35)',
                      border: '1px solid var(--br-line)',
                      padding: '7px 10px',
                      color: 'var(--br-text)',
                      fontSize: 13,
                    }}
                  />
                  {item?.quote && ln.tag !== 'EDITED BY YOU' && (
                    <div className="mono" style={{ fontSize: 10.5, color: 'var(--br-muted)', marginTop: 5 }}>
                      Source quote: &ldquo;{item.quote}&rdquo;
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Unclear & Missing Decisions + Risks */}
      <div className="br-split-2">
        <div className="br-card">
          <div className="br-kicker" style={{ marginBottom: 10, color: 'var(--br-gold)' }}>
            REQUIRES CLARIFICATION &amp; MISSING DECISIONS ({unclearLines.length + missingLines.length})
          </div>
          {unclearLines.length + missingLines.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--br-muted)' }}>
              All extracted items and checklist decisions are confirmed.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[...unclearLines, ...missingLines].map(({ ln, idx }) => {
                const prov = provenanceLabel(ln.tag);
                return (
                  <div
                    key={idx}
                    style={{
                      border: '1px solid var(--br-line)',
                      borderLeft: `3px solid ${ln.tag === 'UNCLEAR' ? 'var(--br-gold)' : 'var(--br-red)'}`,
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 500 }}>{ln.title}</span>
                      <span className={`br-badge ${prov.cls}`}>{prov.text}</span>
                    </div>
                    <input
                      value={ln.value}
                      onChange={(e) => onEditLine(idx, e.target.value)}
                      style={{
                        width: '100%',
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: 'var(--br-muted)',
                        fontSize: 12.5,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="br-card">
          <div className="br-kicker" style={{ marginBottom: 10 }}>
            OPEN QUESTIONS &amp; ASSUMPTION RISKS
          </div>
          {state.alarms.length > 0 && (
            <div style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {state.alarms.map((al, i) => (
                <div
                  key={i}
                  className="mono"
                  style={{
                    fontSize: 11,
                    padding: '8px 10px',
                    border: '1px solid rgba(220, 104, 104, 0.45)',
                    background: 'var(--br-red-dim)',
                    color: '#fca5a5',
                  }}
                >
                  {al}
                </div>
              ))}
            </div>
          )}

          {radar.warnings.length > 0 && (
            <div style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {radar.warnings.map((w, i) => (
                <div
                  key={i}
                  className="mono"
                  style={{
                    fontSize: 11,
                    padding: '8px 10px',
                    border: '1px solid rgba(196, 154, 83, 0.45)',
                    background: 'var(--br-gold-dim)',
                    color: 'var(--br-gold)',
                  }}
                >
                  {w}
                </div>
              ))}
            </div>
          )}

          {state.questions.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--br-muted)' }}>No open clarification questions.</p>
          ) : (
            <ol style={{ paddingLeft: 18, fontSize: 12.5, color: 'var(--br-beige)', lineHeight: 1.6 }}>
              {state.questions.map((q, i) => (
                <li key={i} style={{ marginBottom: 4 }}>
                  {q.q}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
