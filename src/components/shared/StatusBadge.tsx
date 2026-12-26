'use client';

import { PROJECT_STATUS_LABELS, type ProjectStatus } from '@/lib/briefready/workspaceDb';

export function StatusBadge({
  status,
  sample = false,
}: {
  status: ProjectStatus;
  sample?: boolean;
}) {
  if (sample) {
    return <span className="br-badge br-badge--gold">SAMPLE DATA</span>;
  }
  const cls =
    status === 'frozen' || status === 'ready_to_freeze'
      ? 'br-badge--emerald'
      : status === 'awaiting_client' || status === 'in_progress'
        ? 'br-badge--gold'
        : 'br-badge--beige';

  return <span className={`br-badge ${cls}`}>{PROJECT_STATUS_LABELS[status]}</span>;
}

export function RequirementBadge({
  type,
}: {
  type: 'CONFIRMED' | 'UNCLEAR' | 'MISSING';
}) {
  const cls =
    type === 'CONFIRMED'
      ? 'br-badge--emerald'
      : type === 'UNCLEAR'
        ? 'br-badge--gold'
        : 'br-badge--red';
  return <span className={`br-badge ${cls}`}>{type}</span>;
}
