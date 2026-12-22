import { buildBrief } from './brief';
import { computeMissingDecisions } from './checklists';
import { getServerGeminiConfig, LLM_TIMEOUT_MS } from './config';
import { buildDeliverables } from './deliverables';
import { GeminiProvider } from './llm/gemini';
import { InvalidLLMOutputError, type LLMProvider } from './llm/provider';
import { maskPII } from './mask';
import { mergeExtractedItems } from './merge';
import { buildQuestions } from './questions';
import { runDeterministicRules } from './rules';
import {
  AnalyzeResponseSchema,
  LLMExtractionResponseSchema,
  type AnalyzeResponse,
  type FallbackReason,
  type Notice,
  type RejectedQuote,
} from './schemas';
import { verifyLLMItems } from './verifier';

const CHECKLIST_NOTICE: Notice = {
  code: 'CHECKLIST_LIMITATION',
  message:
    'This checklist covers common project decisions but cannot detect every possible gap.',
};

const MAX_LLM_ATTEMPTS = 2;

export interface AnalyzeRequestOptions {
  /**
   * Optional provider override (used by unit tests with a fake provider).
   * When omitted, a GeminiProvider is created only if GEMINI_API_KEY exists.
   */
  provider?: LLMProvider;
  /** Optional timeout override for tests; capped at LLM_TIMEOUT_MS. */
  timeoutMs?: number;
}

class ProviderTimeoutError extends Error {
  constructor() {
    super('LLM provider attempt timed out.');
    this.name = 'ProviderTimeoutError';
  }
}

interface ProviderAttemptOk {
  kind: 'ok';
  raw: unknown;
}

interface ProviderAttemptFailure {
  kind: 'error';
  error: unknown;
  timedOut: boolean;
}

type ProviderAttemptResult = ProviderAttemptOk | ProviderAttemptFailure;

interface VerifiedAiResult {
  confirmed: ReturnType<typeof verifyLLMItems>['confirmed'];
  unclear: ReturnType<typeof verifyLLMItems>['unclear'];
  rejected: RejectedQuote[];
  proposed: number;
  accepted: number;
  attempts: number;
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number') return status;
  }
  return undefined;
}

function classifyProviderError(error: unknown): {
  reason: FallbackReason;
  retryable: boolean;
} {
  if (error instanceof InvalidLLMOutputError || error instanceof SyntaxError) {
    return { reason: 'invalid_output', retryable: true };
  }

  const status = getErrorStatus(error);
  if (status === 429) {
    return { reason: 'rate_limited', retryable: false };
  }
  if (status !== undefined) {
    const retryable = (status >= 500 && status <= 599) || status === 408;
    return { reason: 'provider_error', retryable };
  }

  // Network/transport failures without an HTTP status are treated as transient.
  return { reason: 'provider_error', retryable: true };
}

async function invokeProvider(
  provider: LLMProvider,
  maskedText: string,
  timeoutMs: number
): Promise<ProviderAttemptResult> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      reject(new ProviderTimeoutError());
    }, timeoutMs);
  });

  try {
    const raw = await Promise.race([
      provider.extract(maskedText, controller.signal),
      timeoutPromise,
    ]);
    return { kind: 'ok', raw };
  } catch (error) {
    if (timedOut || controller.signal.aborted) {
      return { kind: 'error', error, timedOut: true };
    }
    return { kind: 'error', error, timedOut: false };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Main analysis pipeline entrypoint.
 * Masks PII first, runs deterministic rules, then (when a provider or server
 * GEMINI_API_KEY is available) extracts verified quotes from Gemini, merges
 * them conservatively, and recomputes missing items/questions/deliverables.
 * Every failure path preserves the deterministic rules fallback.
 */
export async function analyzeRequest(
  message: string,
  options: AnalyzeRequestOptions = {}
): Promise<AnalyzeResponse> {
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

  const ruleDeliverables = buildDeliverables(
    rulesResult.confirmed,
    rulesResult.unclear,
    rulesResult.missing
  );
  const ruleQuestions = buildQuestions(
    rulesResult.unclear,
    rulesResult.missing,
    rulesResult.projectType
  );
  const ruleBrief = buildBrief({
    projectType: rulesResult.projectType,
    confirmed: rulesResult.confirmed,
    unclear: rulesResult.unclear,
    missing: rulesResult.missing,
    deliverables: ruleDeliverables,
    questions: ruleQuestions,
    maskedText: masked,
  });

  const buildFallback = (
    fallbackReason: FallbackReason,
    attempts: number
  ): AnalyzeResponse =>
    AnalyzeResponseSchema.parse({
      status: 'ok',
      mode: 'rules_fallback',
      fallbackReason,
      confirmed: rulesResult.confirmed,
      unclear: rulesResult.unclear,
      missing: rulesResult.missing,
      deliverables: ruleDeliverables,
      questions: ruleQuestions,
      brief: ruleBrief,
      verification: {
        proposed: rulesResult.proposed,
        accepted: rulesResult.accepted,
        rejected: rulesResult.rejected,
        attempts,
      },
      maskedSpans: spans,
      notices: [...rulesResult.notices, CHECKLIST_NOTICE],
    } satisfies AnalyzeResponse);

  const { apiKey, model } = getServerGeminiConfig();
  const provider: LLMProvider | null =
    options.provider ?? (apiKey ? new GeminiProvider({ apiKey, model }) : null);

  if (!provider) {
    return buildFallback('no_api_key', 0);
  }

  const timeoutMs = Math.max(
    1,
    Math.min(options.timeoutMs ?? LLM_TIMEOUT_MS, LLM_TIMEOUT_MS)
  );
  const deadline = Date.now() + timeoutMs;

  let attempts = 0;
  let lastFailure: FallbackReason = 'provider_error';
  let aiResult: VerifiedAiResult | null = null;

  for (let attempt = 1; attempt <= MAX_LLM_ATTEMPTS; attempt++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      if (attempt === 1) lastFailure = 'timeout';
      break;
    }

    attempts = attempt;
    const result = await invokeProvider(provider, masked, remainingMs);

    if (result.kind === 'error') {
      if (result.timedOut) {
        lastFailure = 'timeout';
        break;
      }
      const classified = classifyProviderError(result.error);
      lastFailure = classified.reason;
      if (
        classified.retryable &&
        attempt < MAX_LLM_ATTEMPTS &&
        deadline - Date.now() > 0
      ) {
        continue;
      }
      break;
    }

    const parsed = LLMExtractionResponseSchema.safeParse(result.raw);
    if (!parsed.success) {
      lastFailure = 'invalid_output';
      if (attempt < MAX_LLM_ATTEMPTS && deadline - Date.now() > 0) {
        continue;
      }
      break;
    }

    const verified = verifyLLMItems(message, masked, parsed.data.items, 'ai');
    if (verified.accepted === 0) {
      lastFailure = 'nothing_verified';
      if (attempt < MAX_LLM_ATTEMPTS && deadline - Date.now() > 0) {
        continue;
      }
      break;
    }

    aiResult = { ...verified, attempts: attempt };
    break;
  }

  if (!aiResult) {
    return buildFallback(lastFailure, attempts);
  }

  const merged = mergeExtractedItems(
    rulesResult.confirmed,
    rulesResult.unclear,
    aiResult.confirmed,
    aiResult.unclear
  );
  const missing = computeMissingDecisions(
    rulesResult.projectType,
    merged.confirmed,
    merged.unclear
  );
  const deliverables = buildDeliverables(merged.confirmed, merged.unclear, missing);
  const questions = buildQuestions(merged.unclear, missing, rulesResult.projectType);
  const brief = buildBrief({
    projectType: rulesResult.projectType,
    confirmed: merged.confirmed,
    unclear: merged.unclear,
    missing,
    deliverables,
    questions,
    maskedText: masked,
  });

  const response: AnalyzeResponse = {
    status: 'ok',
    mode: 'ai',
    confirmed: merged.confirmed,
    unclear: merged.unclear,
    missing,
    deliverables,
    questions,
    brief,
    verification: {
      proposed: aiResult.proposed,
      accepted: aiResult.accepted,
      rejected: aiResult.rejected,
      attempts: aiResult.attempts,
    },
    maskedSpans: spans,
    notices: [...rulesResult.notices, CHECKLIST_NOTICE],
  };

  return AnalyzeResponseSchema.parse(response);
}
