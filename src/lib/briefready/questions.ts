import { CHECKLISTS, type ProjectType } from './checklists';
import { MAX_QUESTIONS } from './config';
import { VAGUE_LEXICON } from './lexicon';
import type {
  BlockingWeight,
  InterpretationOption,
  MissingItem,
  QuestionItem,
  UnclearItem,
} from './schemas';

const BLOCKING_SCORE: Record<BlockingWeight, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

interface CandidateQuestion {
  targetId: string;
  dedupKey: string;
  blocking: BlockingWeight;
  sourceOrder: number;
  text: string;
  options: [] | [InterpretationOption, InterpretationOption, InterpretationOption];
}

function buildQuestionForUnclear(item: UnclearItem, idx: number): CandidateQuestion {
  const quote = item.evidence.quote;
  const lexEntry = item.term
    ? VAGUE_LEXICON.find((e) => e.term.toLowerCase() === item.term!.toLowerCase())
    : undefined;

  let text: string;
  if (item.reason === 'negated') {
    text = `You mentioned "${quote}" in a negative clause — should "${quote}" be excluded completely or revisited in phase 2?`;
  } else if (item.reason === 'hedged') {
    text = `You mentioned "${quote}" tentatively — should "${quote}" be included in scope or deferred?`;
  } else if (lexEntry) {
    text = lexEntry.questionTemplate.replace('{quote}', quote);
  } else {
    text = `Could you clarify what "${quote}" means for this project?`;
  }

  const blocking: BlockingWeight =
    lexEntry?.blocking ??
    (item.category === 'timeline' || item.category === 'budget' || item.category === 'deliverable'
      ? 'high'
      : 'medium');

  const options = item.interpretations.slice(0, 3) as [
    InterpretationOption,
    InterpretationOption,
    InterpretationOption,
  ];

  // Deduplicate repeated occurrences of the same vague word (e.g. "modern" twice)
  const dedupKey = item.term
    ? `unclear:${item.term.toLowerCase()}`
    : `unclear:${item.reason}:${quote.toLowerCase()}`;

  return {
    targetId: item.id,
    dedupKey,
    blocking,
    sourceOrder: idx,
    text,
    options,
  };
}

function buildQuestionForMissing(
  item: MissingItem,
  projectType: ProjectType,
  idx: number
): CandidateQuestion {
  const fieldDef =
    CHECKLISTS[projectType].find((f) => f.field === item.field) ??
    CHECKLISTS.website.find((f) => f.field === item.field);

  return {
    targetId: item.id,
    dedupKey: `missing:${item.field}`,
    blocking: fieldDef?.blocking ?? 'medium',
    sourceOrder: 1000 + idx,
    text: fieldDef?.question ?? `Please confirm ${item.label.toLowerCase()}.`,
    options: fieldDef?.options ?? [],
  };
}

/**
 * Deterministically ranks clarification questions by blocking weight
 * (`high` -> `medium` -> `low`), then field/source order.
 * Caps output at `MAX_QUESTIONS` (7) with no duplicate targets or topics.
 */
export function buildQuestions(
  unclear: UnclearItem[],
  missing: MissingItem[],
  projectType: ProjectType = 'website'
): QuestionItem[] {
  const candidates: CandidateQuestion[] = [
    ...unclear.map((item, idx) => buildQuestionForUnclear(item, idx)),
    ...missing.map((item, idx) => buildQuestionForMissing(item, projectType, idx)),
  ];

  const seenTargets = new Set<string>();
  const seenKeys = new Set<string>();
  const unique: CandidateQuestion[] = [];

  for (const cand of candidates) {
    if (seenTargets.has(cand.targetId) || seenKeys.has(cand.dedupKey)) {
      continue;
    }
    seenTargets.add(cand.targetId);
    seenKeys.add(cand.dedupKey);
    unique.push(cand);
  }

  unique.sort((a, b) => {
    const rankDiff = BLOCKING_SCORE[a.blocking] - BLOCKING_SCORE[b.blocking];
    if (rankDiff !== 0) return rankDiff;
    return a.sourceOrder - b.sourceOrder;
  });

  return unique.slice(0, MAX_QUESTIONS).map((q, index) => ({
    id: `q-${index + 1}`,
    rank: index + 1,
    targetId: q.targetId,
    text: q.text,
    options: q.options,
    blocking: q.blocking,
  }));
}
