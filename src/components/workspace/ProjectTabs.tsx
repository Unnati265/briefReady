'use client';

import {
  Activity,
  FileText,
  Lock,
  MessageSquare,
  Radar,
  ShieldCheck,
} from 'lucide-react';

export type WorkspaceTabKey =
  | 'brief'
  | 'analysis'
  | 'replies'
  | 'radar'
  | 'activity'
  | 'freeze';

const TABS: Array<{ key: WorkspaceTabKey; label: string; icon: typeof FileText }> = [
  { key: 'brief', label: 'Project Brief', icon: FileText },
  { key: 'analysis', label: 'Requirement Analysis', icon: ShieldCheck },
  { key: 'replies', label: 'Client Replies', icon: MessageSquare },
  { key: 'radar', label: 'Scope Radar', icon: Radar },
  { key: 'activity', label: 'Activity', icon: Activity },
  { key: 'freeze', label: 'Freeze & Verification', icon: Lock },
];

export function ProjectTabs({
  activeTab,
  onChange,
}: {
  activeTab: WorkspaceTabKey;
  onChange: (tab: WorkspaceTabKey) => void;
}) {
  return (
    <div className="br-tabs-bar" role="tablist" aria-label="Workspace sections">
      {TABS.map((t) => {
        const Icon = t.icon;
        const active = activeTab === t.key;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active}
            className={`br-tab-btn ${active ? 'is-active' : ''}`}
            onClick={() => onChange(t.key)}
          >
            <Icon size={13} color={active ? '#10b981' : undefined} />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
