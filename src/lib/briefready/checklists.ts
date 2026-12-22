import type { BlockingWeight, InterpretationOption } from './schemas';

export type ProjectType = 'website' | 'mobile_app' | 'logo_design' | 'general';

export interface ChecklistField {
  field: string;
  label: string;
  blocking: BlockingWeight;
  question: string;
  options: [] | [InterpretationOption, InterpretationOption, InterpretationOption];
  detectionPatterns: RegExp[];
}

/**
 * P1 scaffold placeholder for deterministic project-type checklists.
 * Populated in P3.
 */
export const CHECKLISTS: Record<ProjectType, ChecklistField[]> = {
  website: [],
  mobile_app: [],
  logo_design: [],
  general: [],
};
