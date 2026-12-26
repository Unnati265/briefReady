'use client';

import { ArrowRight, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { RequirementBadge } from '@/components/shared/StatusBadge';
import type { UIItem } from '@/lib/briefready/clientStore';
import type { ProjectWorkspace } from '@/lib/briefready/workspaceDb';

interface RequirementInspectorProps {
  workspace: ProjectWorkspace;
  onResolveSpread: (itemIdx: number, chosen: [string, string]) => Promise<void>;
  onJumpToReplies: () => void;
}

function getExactMatchSlice(
  raw: string,
  item: UIItem | undefined
): { before: string; match: string; after: string; verified: boolean } {
  if (!raw || !item || !item.quote) {
    return { before: raw, match: '', after: '', verified: false };
  }

  // Exact UTF-16 offset verification first — never relax or fabricate slices.
  if (
    typeof item.start === 'number' &&
    typeof item.end === 'number' &&
    item.start >= 0 &&
    item.end > item.start &&
    item.end <= raw.length &&
    raw.slice(item.start, item.end) === item.quote
  ) {
    return {
      before: raw.slice(0, item.start),
      match: raw.slice(item.start, item.end),
      after: raw.slice(item.end),
      verified: true,
    };
  }

  // Exact substring lookup only (no case-folding / fuzzy repair)
  const exactIdx = raw.indexOf(item.quote);
  if (exactIdx !== -1) {
    return {
      before: raw.slice(0, exactIdx),
      match: raw.slice(exactIdx, exactIdx + item.quote.length),
      after: raw.slice(exactIdx + item.quote.length),
      verified: true,
    };
  }

  return { before: raw, match: '', after: '', verified: false };
}

export function RequirementInspector({
  workspace,
  onResolveSpread,
  onJumpToReplies,
}: RequirementInspectorProps) {
  const { items, raw } = workspace.state;
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'CONFIRMED' | 'UNCLEAR' | 'MISSING'>('ALL');
  const [search, setSearch] = useState('');

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .map((item, originalIdx) => ({ item, originalIdx }))
      .filter(({ item }) => typeFilter === 'ALL' || item.type === typeFilter)
      .filter(
        ({ item }) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.quote.toLowerCase().includes(q) ||
          item.value.toLowerCase().includes(q)
      );
  }, [items, typeFilter, search]);

  const selectedItem = items[selectedIdx];
  const trace = getExactMatchSlice(raw, selectedItem);

  const quoted = items.filter((i) => Boolean(i.quote));
  const verifiedQuotesCount = quoted.filter((i) => getExactMatchSlice(raw, i).verified).length;

  return (
    <div className="br-split-2" style={{ alignItems: 'start' }}>
      {/* LEFT: Original Client Conversation with exact highlight */}
      <section className="br-card" style={{ position: 'sticky', top: 76 }}>
        <div className="br-section-hdr">
          <div>
            <div className="br-kicker">SOURCE RECEIPT</div>
            <h2 className="br-section-title">Original Client Conversation</h2>
          </div>
          <span className="br-badge br-badge--emerald">
            <ShieldCheck size={11} /> {verifiedQuotesCount}/{quoted.length} VERIFIED
          </span>
        </div>

        <div
          style={{
            background: '#060907',
            border: '1px solid var(--br-line)',
            padding: 16,
            fontSize: 14,
            lineHeight: 1.75,
            whiteSpace: 'pre-wrap',
            color: 'var(--br-text)',
            minHeight: 180,
          }}
        >
          {!raw ? (
            <span style={{ color: 'var(--br-muted)' }}>No original client message stored in this workspace.</span>
          ) : trace.verified ? (
            <>
              {trace.before}
              <mark
                style={{
                  background:
                    selectedItem?.type === 'UNCLEAR'
                      ? 'rgba(196, 154, 83, 0.25)'
                      : 'rgba(16, 185, 129, 0.24)',
                  borderBottom: `2px solid ${
                    selectedItem?.type === 'UNCLEAR' ? '#c49a53' : '#10b981'
                  }`,
                  color: '#ffffff',
                  padding: '1px 3px',
                }}
              >
                {trace.match}
              </mark>
              {trace.after}
            </>
          ) : (
            raw
          )}
        </div>

        <div
          className="mono"
          style={{
            marginTop: 12,
            padding: '9px 11px',
            border: '1px solid var(--br-line)',
            background: 'rgba(16, 32, 25, 0.4)',
            fontSize: 10.5,
            color: trace.verified ? 'var(--br-emerald-hi)' : 'var(--br-muted)',
          }}
        >
          {selectedItem
            ? trace.verified
              ? `EXACT UTF-16 VERIFIED SLICE: "${trace.match}"`
              : selectedItem.quote
                ? `SOURCE UPDATED VIA CLARIFICATION: "${selectedItem.quote}"`
                : 'MISSING ITEM — NO CLIENT QUOTE IN ORIGINAL MESSAGE'
            : 'Click any requirement card on the right to trace its source quote.'}
        </div>
      </section>

      {/* RIGHT: Categorized Requirement Cards */}
      <section className="br-card">
        <div className="br-section-hdr">
          <div>
            <div className="br-kicker">EXACT-SUBSTRING INSPECTOR</div>
            <h2 className="br-section-title">Extracted Requirements ({filteredItems.length})</h2>
          </div>
          <button type="button" className="br-btn-secondary" style={{ padding: '6px 10px', fontSize: 10 }} onClick={onJumpToReplies}>
            <span>Client Questions</span>
            <ArrowRight size={11} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <div className="br-search-wrap" style={{ flex: 1, minWidth: 180 }}>
            <Search size={13} color="#93a199" />
            <input
              className="br-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter requirements..."
            />
          </div>
        </div>

        <div className="br-filters">
          {(['ALL', 'CONFIRMED', 'UNCLEAR', 'MISSING'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`br-filter-pill ${typeFilter === f ? 'is-active' : ''}`}
              onClick={() => setTypeFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>

        {filteredItems.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--br-muted)', padding: '16px 0' }}>
            No requirements match the current filter.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredItems.map(({ item, originalIdx }) => {
              const isSelected = originalIdx === selectedIdx;
              const isExactInRaw = getExactMatchSlice(raw, item).verified;
              return (
                <div
                  key={originalIdx}
                  onClick={() => setSelectedIdx(originalIdx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedIdx(originalIdx);
                    }
                  }}
                  style={{
                    padding: '12px 14px',
                    border: `1px solid ${isSelected ? 'var(--br-emerald-hi)' : 'var(--br-line)'}`,
                    background: isSelected ? 'rgba(16, 32, 25, 0.58)' : 'rgba(8, 11, 9, 0.72)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>{item.title}</span>
                    <RequirementBadge type={item.type} />
                  </div>

                  <div style={{ fontSize: 12.5, color: 'var(--br-beige)', marginTop: 5 }}>
                    {item.value}
                  </div>

                  <div className="mono" style={{ fontSize: 10.5, color: 'var(--br-muted)', marginTop: 6 }}>
                    {item.quote
                      ? `Quote: "${item.quote}"${isExactInRaw ? ' · Verbatim substring' : ''}`
                      : 'No quote present — marked To be confirmed'}
                  </div>

                  {item.spread && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, marginTop: 10 }}>
                      {item.spread.map(([label, desc], sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onResolveSpread(originalIdx, [label, desc]);
                          }}
                          style={{
                            padding: 7,
                            border: '1px solid var(--br-line)',
                            background: '#080b09',
                            textAlign: 'left',
                            fontSize: 11,
                            color: 'var(--br-muted)',
                          }}
                        >
                          <strong className="mono" style={{ display: 'block', fontSize: 9.5, color: 'var(--br-gold)' }}>
                            {label}
                          </strong>
                          {desc}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
