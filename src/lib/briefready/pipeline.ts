import { maskPII } from './mask';
import { AnalyzeResponseSchema, type AnalyzeResponse } from './schemas';
import { verifyEvidence } from './verifier';

const FIXTURE_INPUT = 'Build a modern website quickly.';

/**
 * TEMPORARY P1/P2 FIXTURE:
 * Runs real P2 `maskPII` and `verifyEvidence` checks while returning a
 * schema-valid AnalyzeResponse fixture until deterministic rules (P3) replace it.
 *
 * TODO(P3): Remove this temporary fixture when deterministic extraction,
 * deliverables, questions, and brief assembly are implemented in P3.
 */
export function buildTemporaryP1Fixture(message: string): AnalyzeResponse {
  const { spans } = maskPII(message);
  const isCanonicalFixture = message === FIXTURE_INPUT;
  const target = isCanonicalFixture ? message : FIXTURE_INPUT;

  const websiteStart = target.indexOf('website');
  const modernStart = target.indexOf('modern');
  const quicklyStart = target.indexOf('quickly');

  const rawConfirmed = [
    {
      id: 'conf-1',
      category: 'deliverable' as const,
      evidence: {
        quote: 'website',
        start: websiteStart,
        end: websiteStart + 'website'.length,
        source: 'original' as const,
      },
    },
  ].filter((item) => verifyEvidence(target, item.evidence).ok);

  const response: AnalyzeResponse = {
    status: 'ok',
    mode: 'rules_fallback',
    fallbackReason: 'no_api_key',
    confirmed: rawConfirmed,
    unclear: [
      {
        id: 'unc-1',
        category: 'design',
        evidence: {
          quote: 'modern',
          start: modernStart,
          end: modernStart + 'modern'.length,
          source: 'original',
        },
        reason: 'vague_term',
        term: 'modern',
        interpretations: [
          { key: 'A', text: 'Clean minimal layout with fast static pages' },
          { key: 'B', text: 'Editorial design with large typography and imagery' },
          { key: 'C', text: 'Interactive design with motion and scroll effects' },
        ],
      },
      {
        id: 'unc-2',
        category: 'timeline',
        evidence: {
          quote: 'quickly',
          start: quicklyStart,
          end: quicklyStart + 'quickly'.length,
          source: 'original',
        },
        reason: 'vague_term',
        term: 'quickly',
        interpretations: [
          { key: 'A', text: 'Within 48 hours' },
          { key: 'B', text: 'Within 1 week' },
          { key: 'C', text: 'Within 1 month' },
        ],
      },
    ],
    missing: [
      { id: 'miss-1', field: 'goal', label: 'Primary project goal', value: 'To be confirmed' },
      { id: 'miss-2', field: 'audience', label: 'Target audience', value: 'To be confirmed' },
      { id: 'miss-3', field: 'pages', label: 'Page list / sitemap', value: 'To be confirmed' },
      { id: 'miss-4', field: 'budget', label: 'Budget range', value: 'To be confirmed' },
    ],
    deliverables: [
      {
        id: 'deliv-1',
        label: 'Website build (scope to be confirmed)',
        state: 'to_produce',
        sourceIds: ['conf-1'],
      },
      {
        id: 'deliv-2',
        label: 'Page list & content responsibilities',
        state: 'to_be_confirmed',
        sourceIds: ['miss-3'],
      },
    ],
    questions: [
      {
        id: 'q-1',
        rank: 1,
        targetId: 'unc-2',
        text: 'What target timeline does "quickly" mean for launch?',
        options: [
          { key: 'A', text: 'Within 48 hours' },
          { key: 'B', text: 'Within 1 week' },
          { key: 'C', text: 'Within 1 month' },
        ],
        blocking: 'high',
      },
      {
        id: 'q-2',
        rank: 2,
        targetId: 'unc-1',
        text: 'Which visual style best matches "modern"?',
        options: [
          { key: 'A', text: 'Clean minimal layout' },
          { key: 'B', text: 'Editorial with bold typography' },
          { key: 'C', text: 'Interactive with animations' },
        ],
        blocking: 'medium',
      },
      {
        id: 'q-3',
        rank: 3,
        targetId: 'miss-3',
        text: 'How many pages and which sections are required?',
        options: [
          { key: 'A', text: '1 landing page' },
          { key: 'B', text: '3 to 5 pages' },
          { key: 'C', text: '6 or more pages' },
        ],
        blocking: 'high',
      },
    ],
    brief: {
      sections: [
        {
          id: 'sec-overview',
          title: 'Project overview',
          lines: [
            {
              id: 'line-ov-1',
              text: 'Client requested: "website" (temporary P1 fixture).',
              provenance: 'template',
              sourceIds: ['conf-1'],
            },
          ],
        },
        {
          id: 'sec-confirmed',
          title: 'Confirmed requirements',
          lines: [
            {
              id: 'line-conf-1',
              text: 'Deliverable: "website"',
              provenance: 'client_quote',
              sourceIds: ['conf-1'],
            },
          ],
        },
        {
          id: 'sec-unclear',
          title: 'Unclear wording',
          lines: [
            {
              id: 'line-unc-1',
              text: '"modern" — To be confirmed (A: Clean minimal, B: Editorial, C: Interactive)',
              provenance: 'client_quote',
              sourceIds: ['unc-1'],
            },
            {
              id: 'line-unc-2',
              text: '"quickly" — To be confirmed (A: 48 hours, B: 1 week, C: 1 month)',
              provenance: 'client_quote',
              sourceIds: ['unc-2'],
            },
          ],
        },
        {
          id: 'sec-missing',
          title: 'Missing decisions',
          lines: [
            { id: 'line-miss-1', text: 'Primary project goal: To be confirmed', provenance: 'to_be_confirmed', sourceIds: ['miss-1'] },
            { id: 'line-miss-2', text: 'Target audience: To be confirmed', provenance: 'to_be_confirmed', sourceIds: ['miss-2'] },
            { id: 'line-miss-3', text: 'Page list / sitemap: To be confirmed', provenance: 'to_be_confirmed', sourceIds: ['miss-3'] },
            { id: 'line-miss-4', text: 'Budget range: To be confirmed', provenance: 'to_be_confirmed', sourceIds: ['miss-4'] },
          ],
        },
        {
          id: 'sec-deliverables',
          title: 'Deliverables checklist',
          lines: [
            { id: 'line-deliv-1', text: '[to_produce] Website build (scope to be confirmed)', provenance: 'template', sourceIds: ['deliv-1'] },
            { id: 'line-deliv-2', text: '[to_be_confirmed] Page list & content responsibilities', provenance: 'to_be_confirmed', sourceIds: ['deliv-2'] },
          ],
        },
        {
          id: 'sec-questions',
          title: 'Questions for the client',
          lines: [
            { id: 'line-q-1', text: '1. What target timeline does "quickly" mean for launch?', provenance: 'suggestion', sourceIds: ['q-1'] },
            { id: 'line-q-2', text: '2. Which visual style best matches "modern"?', provenance: 'suggestion', sourceIds: ['q-2'] },
            { id: 'line-q-3', text: '3. How many pages and which sections are required?', provenance: 'suggestion', sourceIds: ['q-3'] },
          ],
        },
        {
          id: 'sec-original',
          title: 'Original request',
          lines: [
            { id: 'line-orig-1', text: target, provenance: 'client_quote', sourceIds: ['conf-1', 'unc-1', 'unc-2'] },
          ],
        },
      ],
    },
    verification: {
      proposed: 3,
      accepted: 3,
      rejected: [],
      attempts: 0,
    },
    maskedSpans: spans,
    notices: [
      {
        code: 'TEMPORARY_P1_FIXTURE',
        message: isCanonicalFixture
          ? 'Temporary P1 contract fixture active; deterministic extraction and LLM integration arrive in P3/P4.'
          : 'Temporary P1 contract fixture returned for schema verification; dynamic input analysis arrives in P3.',
      },
    ],
  };

  return AnalyzeResponseSchema.parse(response);
}

/**
 * Main analysis pipeline entrypoint.
 * Currently returns the temporary P1 fixture (to be replaced in P3/P4).
 */
export async function analyzeRequest(message: string): Promise<AnalyzeResponse> {
  return buildTemporaryP1Fixture(message);
}
