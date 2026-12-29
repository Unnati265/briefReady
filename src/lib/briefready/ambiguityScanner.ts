export interface AmbiguityTrap {
  id: string;
  phrase: string;
  risk: string;
  lockDefinition: string;
}

const TRAP_PATTERNS: Array<{
  id: string;
  pattern: RegExp;
  risk: string;
  lockDefinition: string;
}> = [
  {
    id: 'trap-etc',
    pattern: /\b(etc\.?|and\s+more|and\s+all|stuff\s+like\s+that|everything\s+else)\b/i,
    risk: 'Open-ended catch-all lets clients claim unlimited unlisted features later.',
    lockDefinition: 'Scope includes only the explicitly listed items; any additional features move to Phase 2.',
  },
  {
    id: 'trap-fast',
    pattern: /\b(fast|asap|jaldi|fatafat|soon|quickly|urgent)\b/i,
    risk: 'Subjective deadline creates expectation clashes without a calendar date.',
    lockDefinition: 'Target delivery window is locked in calendar business days after brief sign-off.',
  },
  {
    id: 'trap-modern',
    pattern: /\b(modern|clean|premium|mast|amazing|world[- ]?class|like\s+[a-z0-9.-]+)\b/i,
    risk: 'Subjective taste words cause endless design revisions.',
    lockDefinition: 'Design locked to 1 agreed visual direction with max 2 revision rounds.',
  },
  {
    id: 'trap-unlimited',
    pattern: /\b(unlimited|all\s+devices|100%\s+bug[- ]?free|forever\s+support)\b/i,
    risk: 'Absolute promises create unbounded post-launch liability.',
    lockDefinition: 'Responsive across modern desktop & mobile browsers + 14-day post-launch bug-fix warranty.',
  },
  {
    id: 'trap-simple',
    pattern: /\b(simple|easy|just\s+a\s+small|basic)\b/i,
    risk: '"Simple" to a client often hides complex backend, auth, or payment work.',
    lockDefinition: 'MVP scope limited strictly to verified core flows without custom admin automation.',
  },
];

export function scanAmbiguityTraps(rawText: string): {
  traps: AmbiguityTrap[];
  trapScore: number;
} {
  const clean = (rawText || '').trim();
  if (!clean) return { traps: [], trapScore: 0 };

  const traps: AmbiguityTrap[] = [];
  for (const rule of TRAP_PATTERNS) {
    const m = clean.match(rule.pattern);
    if (m?.[0]) {
      traps.push({
        id: rule.id,
        phrase: m[0],
        risk: rule.risk,
        lockDefinition: rule.lockDefinition,
      });
    }
  }

  const trapScore = Math.min(100, traps.length * 22);
  return { traps, trapScore };
}
