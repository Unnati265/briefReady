import { PROJECT_TYPE_LABELS, type ProjectType } from './checklists';
import type {
  Brief,
  BriefLine,
  ClientBrief,
  ConfirmedItem,
  DeliverableItem,
  MissingItem,
  QuestionItem,
  UnclearItem,
} from './schemas';

export interface BuildBriefInput {
  projectType: ProjectType;
  confirmed: ConfirmedItem[];
  unclear: UnclearItem[];
  missing: MissingItem[];
  deliverables: DeliverableItem[];
  questions: QuestionItem[];
  maskedText: string;
}

/**
 * Assembles the structured 7-section brief deterministically from verified
 * quotes, templates, and "To be confirmed" markers. Never generates AI prose.
 * The Original request section always uses `maskedText` on the server.
 */
export function buildBrief(input: BuildBriefInput): Brief {
  const {
    projectType,
    confirmed,
    unclear,
    missing,
    deliverables,
    questions,
    maskedText,
  } = input;

  const confirmedIds = confirmed.map((c) => c.id);
  const unclearIds = unclear.map((u) => u.id);
  const missingIds = missing.map((m) => m.id);
  const quoteIds = [...confirmedIds, ...unclearIds];

  const overviewLines: BriefLine[] = [
    {
      id: 'line-ov-1',
      text: `Detected project type: ${PROJECT_TYPE_LABELS[projectType]} (${confirmed.length} confirmed quote(s), ${unclear.length} unclear phrase(s), ${missing.length} missing decision(s)).`,
      provenance: 'template',
      sourceIds: [...confirmedIds, ...unclearIds, ...missingIds],
    },
  ];
  if (confirmed.length > 0) {
    const quotedList = confirmed
      .slice(0, 5)
      .map((c) => `"${c.evidence.quote}"`)
      .join(', ');
    overviewLines.push({
      id: 'line-ov-2',
      text: `Client explicitly mentioned: ${quotedList}.`,
      provenance: 'template',
      sourceIds: confirmed.slice(0, 5).map((c) => c.id),
    });
  }

  const confirmedLines: BriefLine[] =
    confirmed.length > 0
      ? confirmed.map((item, idx) => ({
          id: `line-conf-${idx + 1}`,
          text: `${item.category}: "${item.evidence.quote}"`,
          provenance: 'client_quote',
          sourceIds: [item.id],
        }))
      : [
          {
            id: 'line-conf-empty',
            text: 'No confirmed requirements extracted yet — see unclear wording and missing decisions.',
            provenance: 'template',
            sourceIds: [],
          },
        ];

  const unclearLines: BriefLine[] =
    unclear.length > 0
      ? unclear.map((item, idx) => {
          const opts = item.interpretations
            .map((o) => `${o.key}: ${o.text}`)
            .join('; ');
          return {
            id: `line-unc-${idx + 1}`,
            text: `"${item.evidence.quote}" (${item.reason}) — To be confirmed (options: ${opts})`,
            provenance: 'client_quote',
            sourceIds: [item.id],
          };
        })
      : [
          {
            id: 'line-unc-empty',
            text: 'No unclear wording flagged.',
            provenance: 'template',
            sourceIds: [],
          },
        ];

  const missingLines: BriefLine[] =
    missing.length > 0
      ? missing.map((item, idx) => ({
          id: `line-miss-${idx + 1}`,
          text: `${item.label}: To be confirmed`,
          provenance: 'to_be_confirmed',
          sourceIds: [item.id],
        }))
      : [
          {
            id: 'line-miss-empty',
            text: 'All standard checklist fields were addressed.',
            provenance: 'template',
            sourceIds: [],
          },
        ];

  const deliverableLines: BriefLine[] =
    deliverables.length > 0
      ? deliverables.map((item, idx) => ({
          id: `line-deliv-${idx + 1}`,
          text: `[${item.state}] ${item.label}`,
          provenance:
            item.state === 'to_be_confirmed' ? 'to_be_confirmed' : 'template',
          sourceIds: item.sourceIds,
        }))
      : [
          {
            id: 'line-deliv-empty',
            text: 'Deliverables: To be confirmed once requirements are clarified.',
            provenance: 'to_be_confirmed',
            sourceIds: [],
          },
        ];

  const questionLines: BriefLine[] =
    questions.length > 0
      ? questions.map((q, idx) => ({
          id: `line-q-${idx + 1}`,
          text:
            q.options.length === 3
              ? `${q.rank}. ${q.text} (${q.options.map((o) => `${o.key}: ${o.text}`).join(' | ')})`
              : `${q.rank}. ${q.text}`,
          provenance: 'suggestion',
          sourceIds: [q.targetId],
        }))
      : [
          {
            id: 'line-q-empty',
            text: 'No clarification questions needed.',
            provenance: 'template',
            sourceIds: [],
          },
        ];

  return {
    sections: [
      { id: 'sec-overview', title: 'Project overview', lines: overviewLines },
      { id: 'sec-confirmed', title: 'Confirmed requirements', lines: confirmedLines },
      { id: 'sec-unclear', title: 'Unclear wording', lines: unclearLines },
      { id: 'sec-missing', title: 'Missing decisions', lines: missingLines },
      { id: 'sec-deliverables', title: 'Deliverables checklist', lines: deliverableLines },
      { id: 'sec-questions', title: 'Questions for the client', lines: questionLines },
      {
        id: 'sec-original',
        title: 'Original request',
        lines: [
          {
            id: 'line-orig-1',
            text: maskedText,
            provenance: 'client_quote',
            sourceIds: quoteIds,
          },
        ],
      },
    ],
  };
}

/**
 * Pure, browser-safe plain-text formatter for copying an edited or generated brief.
 * Preserves section headings, quotes, "To be confirmed" markers, and user edits.
 */
export function renderBriefText(brief: ClientBrief): string {
  if (!brief.sections.length) {
    return '';
  }
  return brief.sections
    .map((section) => {
      const lines = section.lines
        .map((line) =>
          line.provenance === 'user_edited'
            ? `- ${line.text} [edited]`
            : `- ${line.text}`
        )
        .join('\n');
      return lines ? `${section.title}\n${lines}` : section.title;
    })
    .join('\n\n');
}
