'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Command,
  FolderOpen,
  LayoutDashboard,
  Lock,
  Plus,
  Radar,
  Search,
  X,
} from 'lucide-react';
import type { ProjectWorkspace } from '@/lib/briefready/workspaceDb';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  workspaces: ProjectWorkspace[];
  onCreateNew: () => void;
}

interface ActionItem {
  id: string;
  label: string;
  hint: string;
  icon: 'dashboard' | 'new' | 'project' | 'radar' | 'freeze';
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  workspaces,
  onCreateNew,
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
    }
  }, [open]);

  const actions = useMemo<ActionItem[]>(() => {
    const latest = workspaces[0];
    const base: ActionItem[] = [
      {
        id: 'go-dashboard',
        label: 'Open Dashboard Overview',
        hint: '/dashboard',
        icon: 'dashboard',
        run: () => router.push('/dashboard'),
      },
      {
        id: 'create-new',
        label: 'Create New Brief',
        hint: 'Start in /paste',
        icon: 'new',
        run: onCreateNew,
      },
    ];

    if (latest) {
      base.push(
        {
          id: 'open-radar',
          label: `Open Scope Radar · ${latest.name}`,
          hint: 'Scope & effort',
          icon: 'radar',
          run: () => router.push(`/dashboard/projects/${latest.id}?tab=radar`),
        },
        {
          id: 'open-freeze',
          label: `Freeze & Verification · ${latest.name}`,
          hint: 'SHA-256 baseline',
          icon: 'freeze',
          run: () => router.push(`/dashboard/projects/${latest.id}?tab=freeze`),
        }
      );
    }

    for (const ws of workspaces) {
      base.push({
        id: `ws-${ws.id}`,
        label: ws.name,
        hint: `${ws.category}${ws.isSample ? ' · SAMPLE' : ''}`,
        icon: 'project',
        run: () => router.push(`/dashboard/projects/${ws.id}`),
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return base.slice(0, 10);
    return base
      .filter(
        (a) =>
          a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [workspaces, query, router, onCreateNew]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!open) return null;

  const renderIcon = (kind: ActionItem['icon']) => {
    switch (kind) {
      case 'dashboard':
        return <LayoutDashboard size={15} color="#10b981" />;
      case 'new':
        return <Plus size={15} color="#10b981" />;
      case 'radar':
        return <Radar size={15} color="#c49a53" />;
      case 'freeze':
        return <Lock size={15} color="#10b981" />;
      default:
        return <FolderOpen size={15} color="#d7cdb7" />;
    }
  };

  return (
    <div
      className="br-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="br-modal br-fade-in"
        style={{ padding: 0, maxWidth: 580 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 16px',
            borderBottom: '1px solid var(--br-line)',
          }}
        >
          <Search size={15} color="#93a199" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(actions.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && actions[selectedIdx]) {
                e.preventDefault();
                actions[selectedIdx].run();
                onClose();
              }
            }}
            placeholder="Jump to workspace, Scope Radar, or create a new brief..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--br-text)',
              fontSize: 13.5,
            }}
          />
          <button type="button" onClick={onClose} aria-label="Close command palette">
            <X size={15} color="#93a199" />
          </button>
        </div>

        <div style={{ maxHeight: 340, overflowY: 'auto', padding: 8 }}>
          {actions.length === 0 ? (
            <div style={{ padding: 18, fontSize: 12.5, color: 'var(--br-muted)', textAlign: 'center' }}>
              No matching commands or projects found.
            </div>
          ) : (
            actions.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  onClose();
                }}
                onMouseEnter={() => setSelectedIdx(idx)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  textAlign: 'left',
                  background: idx === selectedIdx ? 'var(--br-forest)' : 'transparent',
                  borderLeft:
                    idx === selectedIdx
                      ? '2px solid var(--br-emerald-hi)'
                      : '2px solid transparent',
                }}
              >
                {renderIcon(item.icon)}
                <span style={{ fontSize: 13, color: 'var(--br-text)', flex: 1 }}>
                  {item.label}
                </span>
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--br-muted)' }}>
                  {item.hint}
                </span>
              </button>
            ))
          )}
        </div>

        <div
          style={{
            padding: '8px 14px',
            borderTop: '1px solid var(--br-line)',
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10,
            color: 'var(--br-muted)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Command size={11} /> CTRL+K / CMD+K
          </span>
          <span>↑↓ NAVIGATE · ENTER OPEN · ESC CLOSE</span>
        </div>
      </div>
    </div>
  );
}
