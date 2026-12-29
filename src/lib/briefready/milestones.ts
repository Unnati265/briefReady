import type { UIBriefLine, UIItem } from './clientStore';
import type { ScopeRadarResult } from './scopeRadar';

export interface MilestonePhase {
  phase: string;
  title: string;
  daysMin: number;
  daysMax: number;
  status: 'VERIFIED' | 'NEEDS CLARITY';
  deliverables: string[];
}

export interface HonestMilestonePlan {
  phases: MilestonePhase[];
  openGapCount: number;
  uncertaintyBufferDays: number;
  totalDaysMin: number;
  totalDaysMax: number;
  claritySavingsNote: string;
}

export function buildHonestMilestones(
  items: UIItem[],
  briefLines: UIBriefLine[],
  radar: ScopeRadarResult
): HonestMilestonePlan {
  const confirmed = briefLines
    .filter((l) => l.tag !== 'UNCLEAR' && l.tag !== 'TO BE CONFIRMED' && l.value.trim())
    .map((l) => l.value.trim());

  const openGaps = items.filter((i) => i.type === 'UNCLEAR' || i.type === 'MISSING');
  const openGapCount = openGaps.length;
  const uncertaintyBufferDays = openGapCount * 2;

  const p1Min = Math.max(2, Math.round(radar.estimatedDaysMin * 0.6));
  const p1Max = Math.max(p1Min + 1, Math.round(radar.estimatedDaysMax * 0.6));

  const p2BaseMin = Math.max(1, radar.estimatedDaysMin - p1Min);
  const p2BaseMax = Math.max(p2BaseMin + 1, radar.estimatedDaysMax - p1Max) + uncertaintyBufferDays;

  const phase1Deliverables =
    confirmed.length > 0
      ? confirmed.slice(0, 4)
      : ['Core verified layout & setup', 'Primary user flow from source message'];

  const phase2Deliverables =
    openGapCount > 0
      ? openGaps.slice(0, 4).map((g) => `${g.title} (awaiting client A/B/C answer)`)
      : ['Final QA, polish & launch handoff'];

  const phases: MilestonePhase[] = [
    {
      phase: 'PHASE 01',
      title: 'Verified Core Build (Locked Quotes)',
      daysMin: p1Min,
      daysMax: p1Max,
      status: 'VERIFIED',
      deliverables: phase1Deliverables,
    },
    {
      phase: 'PHASE 02',
      title: openGapCount > 0 ? 'Unconfirmed Gaps & Integrations' : 'QA, Verification & Launch',
      daysMin: p2BaseMin,
      daysMax: p2BaseMax,
      status: openGapCount > 0 ? 'NEEDS CLARITY' : 'VERIFIED',
      deliverables: phase2Deliverables,
    },
  ];

  const totalDaysMin = p1Min + p2BaseMin;
  const totalDaysMax = p1Max + p2BaseMax;

  const claritySavingsNote =
    openGapCount > 0
      ? `Answering ${openGapCount} open A/B/C question${openGapCount === 1 ? '' : 's'} removes ~${uncertaintyBufferDays} days of uncertainty buffer.`
      : 'All scope items verified — tightest possible delivery range locked.';

  return {
    phases,
    openGapCount,
    uncertaintyBufferDays,
    totalDaysMin,
    totalDaysMax,
    claritySavingsNote,
  };
}
