import { buildBrief } from './brief';
import { getServerGeminiConfig } from './config';
import { buildDeliverables } from './deliverables';
import { maskPII } from './mask';
import { buildQuestions } from './questions';
import { runDeterministicRules } from './rules';
import { AnalyzeResponseSchema, type AnalyzeResponse, type Notice } from './schemas';

const CHECKLIST_NOTICE: Notice = {
  code: 'CHECKLIST_LIMITATION',
  message:
    'This checklist covers common project decisions but cannot detect every possible gap.',
};

/**
 * Main analysis pipeline entrypoint.
 * Masks PII first, extracts verified quotes and checklist gaps deterministically
 * (and in P4 merges verified LLM extractions when GEMINI_API_KEY is configured).
 */
export async function analyzeRequest(message: string): Promise<AnalyzeResponse> {
  const { masked, spans } = maskPII(message);
  const rulesResult = runDeterministicRules(masked, message);

  if (rulesResult.isNotARequest) {
    return AnalyzeResponseSchema.parse({
      status: 'not_a_request',
      mode: 'rules_fallback',
      confirmed: [],
      unclear: [],
      missing: [],
      deliverables: [],
      questions: [],
      brief: { sections: [] },
      verification: {
        proposed: 0,
        accepted: 0,
        rejected: [],
        attempts: 0,
      },
      maskedSpans: spans,
      notices: rulesResult.notices,
    });
  }

  const deliverables = buildDeliverables(
    rulesResult.confirmed,
    rulesResult.unclear,
    rulesResult.missing
  );
  const questions = buildQuestions(
    rulesResult.unclear,
    rulesResult.missing,
    rulesResult.projectType
  );
  const brief = buildBrief({
    projectType: rulesResult.projectType,
    confirmed: rulesResult.confirmed,
    unclear: rulesResult.unclear,
    missing: rulesResult.missing,
    deliverables,
    questions,
    maskedText: masked,
  });

  const { apiKey } = getServerGeminiConfig();

  const response: AnalyzeResponse = {
    status: 'ok',
    mode: 'rules_fallback',
    fallbackReason: apiKey ? 'provider_error' : 'no_api_key',
    confirmed: rulesResult.confirmed,
    unclear: rulesResult.unclear,
    missing: rulesResult.missing,
    deliverables,
    questions,
    brief,
    verification: {
      proposed: rulesResult.proposed,
      accepted: rulesResult.accepted,
      rejected: rulesResult.rejected,
      attempts: 0,
    },
    maskedSpans: spans,
    notices: [...rulesResult.notices, CHECKLIST_NOTICE],
  };

  return AnalyzeResponseSchema.parse(response);
}
