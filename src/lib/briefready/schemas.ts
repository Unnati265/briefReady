import { z } from 'zod';

/**
 * Shared Zod schemas for BriefReady API contracts, verification, and brief rendering.
 * All exported TypeScript types are derived via `z.infer`.
 */

export const CategorySchema = z.enum([
  'deliverable',
  'feature',
  'design',
  'content',
  'timeline',
  'budget',
  'audience',
  'platform',
  'constraint',
  'other',
]);
export type Category = z.infer<typeof CategorySchema>;

export const EvidenceSchema = z
  .object({
    quote: z.string().min(1),
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    source: z.literal('original'),
  })
  .strict()
  .refine((ev) => ev.end > ev.start, {
    message: 'Evidence end offset must be greater than start offset.',
  });
export type Evidence = z.infer<typeof EvidenceSchema>;

export const ConfirmedItemSchema = z
  .object({
    id: z.string().min(1),
    category: CategorySchema,
    evidence: EvidenceSchema,
  })
  .strict();
export type ConfirmedItem = z.infer<typeof ConfirmedItemSchema>;

export const InterpretationKeySchema = z.enum(['A', 'B', 'C']);
export type InterpretationKey = z.infer<typeof InterpretationKeySchema>;

export const InterpretationOptionSchema = z
  .object({
    key: InterpretationKeySchema,
    text: z.string().min(1),
  })
  .strict();
export type InterpretationOption = z.infer<typeof InterpretationOptionSchema>;

export const UnclearReasonSchema = z.enum([
  'vague_term',
  'hedged',
  'negated',
  'ambiguous',
]);
export type UnclearReason = z.infer<typeof UnclearReasonSchema>;

export const UnclearItemSchema = z
  .object({
    id: z.string().min(1),
    category: CategorySchema,
    evidence: EvidenceSchema,
    reason: UnclearReasonSchema,
    term: z.string().min(1).optional(),
    interpretations: z
      .array(InterpretationOptionSchema)
      .length(3)
      .refine(
        (opts) =>
          opts[0]?.key === 'A' && opts[1]?.key === 'B' && opts[2]?.key === 'C',
        { message: 'Interpretations must have keys A, B, and C in order.' }
      ),
  })
  .strict();
export type UnclearItem = z.infer<typeof UnclearItemSchema>;

export const MissingItemSchema = z
  .object({
    id: z.string().min(1),
    field: z.string().min(1),
    label: z.string().min(1),
    value: z.literal('To be confirmed'),
  })
  .strict();
export type MissingItem = z.infer<typeof MissingItemSchema>;

export const DeliverableStateSchema = z.enum(['to_produce', 'to_be_confirmed']);
export type DeliverableState = z.infer<typeof DeliverableStateSchema>;

export const DeliverableItemSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    state: DeliverableStateSchema,
    sourceIds: z.array(z.string().min(1)),
  })
  .strict();
export type DeliverableItem = z.infer<typeof DeliverableItemSchema>;

export const BlockingWeightSchema = z.enum(['high', 'medium', 'low']);
export type BlockingWeight = z.infer<typeof BlockingWeightSchema>;

export const QuestionOptionsSchema = z.union([
  z.array(InterpretationOptionSchema).length(0),
  z
    .array(InterpretationOptionSchema)
    .length(3)
    .refine(
      (opts) =>
        opts[0]?.key === 'A' && opts[1]?.key === 'B' && opts[2]?.key === 'C',
      { message: 'Question options must have keys A, B, and C in order.' }
    ),
]);
export type QuestionOptions = z.infer<typeof QuestionOptionsSchema>;

export const QuestionItemSchema = z
  .object({
    id: z.string().min(1),
    rank: z.number().int().positive(),
    targetId: z.string().min(1),
    text: z.string().min(1),
    options: QuestionOptionsSchema,
    blocking: BlockingWeightSchema,
  })
  .strict();
export type QuestionItem = z.infer<typeof QuestionItemSchema>;

export const BriefProvenanceSchema = z.enum([
  'client_quote',
  'to_be_confirmed',
  'suggestion',
  'template',
]);
export type BriefProvenance = z.infer<typeof BriefProvenanceSchema>;

/**
 * Client-side brief state also allows `user_edited` when a user edits a line
 * in the UI (and strips any verified badge from that line).
 */
export const ClientBriefProvenanceSchema = z.enum([
  'client_quote',
  'to_be_confirmed',
  'suggestion',
  'template',
  'user_edited',
]);
export type ClientBriefProvenance = z.infer<typeof ClientBriefProvenanceSchema>;

export const BriefLineSchema = z
  .object({
    id: z.string().min(1),
    text: z.string().min(1),
    provenance: BriefProvenanceSchema,
    sourceIds: z.array(z.string().min(1)),
  })
  .strict();
export type BriefLine = z.infer<typeof BriefLineSchema>;

export const ClientBriefLineSchema = z
  .object({
    id: z.string().min(1),
    text: z.string(),
    provenance: ClientBriefProvenanceSchema,
    sourceIds: z.array(z.string().min(1)),
  })
  .strict();
export type ClientBriefLine = z.infer<typeof ClientBriefLineSchema>;

export const BriefSectionSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    lines: z.array(BriefLineSchema),
  })
  .strict();
export type BriefSection = z.infer<typeof BriefSectionSchema>;

export const ClientBriefSectionSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    lines: z.array(ClientBriefLineSchema),
  })
  .strict();
export type ClientBriefSection = z.infer<typeof ClientBriefSectionSchema>;

export const BriefSchema = z
  .object({
    sections: z.array(BriefSectionSchema),
  })
  .strict();
export type Brief = z.infer<typeof BriefSchema>;

export const ClientBriefSchema = z
  .object({
    sections: z.array(ClientBriefSectionSchema),
  })
  .strict();
export type ClientBrief = z.infer<typeof ClientBriefSchema>;

export const RejectionReasonSchema = z.enum([
  'NOT_FOUND',
  'BAD_OFFSETS',
  'AMBIGUOUS',
  'PARTIAL_WORD',
  'EMPTY',
  'MASKED_ONLY',
]);
export type RejectionReason = z.infer<typeof RejectionReasonSchema>;

export const RejectedQuoteSchema = z
  .object({
    quote: z.string(),
    reason: RejectionReasonSchema,
  })
  .strict();
export type RejectedQuote = z.infer<typeof RejectedQuoteSchema>;

export const VerificationSummarySchema = z
  .object({
    proposed: z.number().int().nonnegative(),
    accepted: z.number().int().nonnegative(),
    rejected: z.array(RejectedQuoteSchema),
    attempts: z.number().int().nonnegative(),
  })
  .strict();
export type VerificationSummary = z.infer<typeof VerificationSummarySchema>;

export const MaskedSpanTypeSchema = z.enum([
  'email',
  'phone',
  'aadhaar',
  'pan',
  'upi',
  'id',
]);
export type MaskedSpanType = z.infer<typeof MaskedSpanTypeSchema>;

export const MaskedSpanSchema = z
  .object({
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    type: MaskedSpanTypeSchema,
  })
  .strict()
  .refine((span) => span.end > span.start, {
    message: 'MaskedSpan end must be greater than start.',
  });
export type MaskedSpan = z.infer<typeof MaskedSpanSchema>;

export const NoticeSchema = z
  .object({
    code: z.string().min(1),
    message: z.string().min(1),
  })
  .strict();
export type Notice = z.infer<typeof NoticeSchema>;

export const AnalyzeStatusSchema = z.enum(['ok', 'not_a_request']);
export type AnalyzeStatus = z.infer<typeof AnalyzeStatusSchema>;

export const AnalyzeModeSchema = z.enum(['ai', 'rules_fallback']);
export type AnalyzeMode = z.infer<typeof AnalyzeModeSchema>;

export const FallbackReasonSchema = z.enum([
  'no_api_key',
  'timeout',
  'rate_limited',
  'provider_error',
  'invalid_output',
  'nothing_verified',
]);
export type FallbackReason = z.infer<typeof FallbackReasonSchema>;

export const AnalyzeRequestSchema = z
  .object({
    message: z.string(),
  })
  .strict();
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalyzeResponseSchema = z
  .object({
    status: AnalyzeStatusSchema,
    mode: AnalyzeModeSchema,
    fallbackReason: FallbackReasonSchema.optional(),
    confirmed: z.array(ConfirmedItemSchema),
    unclear: z.array(UnclearItemSchema),
    missing: z.array(MissingItemSchema),
    deliverables: z.array(DeliverableItemSchema),
    questions: z.array(QuestionItemSchema),
    brief: BriefSchema,
    verification: VerificationSummarySchema,
    maskedSpans: z.array(MaskedSpanSchema),
    notices: z.array(NoticeSchema),
  })
  .strict();
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const ApiErrorSchema = z
  .object({
    error: z
      .object({
        code: z.string().min(1),
        message: z.string().min(1),
      })
      .strict(),
  })
  .strict();
export type ApiError = z.infer<typeof ApiErrorSchema>;

/**
 * Strict schema for the LLM extractor output.
 * The LLM only identifies quotes, occurrences, categories, and statuses;
 * offsets, missing items, deliverables, and questions are always computed by code.
 */
export const LLMExtractionItemSchema = z
  .object({
    quote: z.string().min(1),
    occurrence: z.number().int().min(1),
    category: CategorySchema,
    status: z.enum(['confirmed', 'unclear']),
  })
  .strict();
export type LLMExtractionItem = z.infer<typeof LLMExtractionItemSchema>;

export const LLMExtractionResponseSchema = z
  .object({
    items: z.array(LLMExtractionItemSchema).max(40),
  })
  .strict();
export type LLMExtractionResponse = z.infer<typeof LLMExtractionResponseSchema>;
