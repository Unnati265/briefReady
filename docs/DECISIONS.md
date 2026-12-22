# Architecture & Design Decisions (`docs/DECISIONS.md`)

## 1. Standalone Next.js App Router Backend Host Preserving `index.html`
- **Decision:** Scaffolded a minimal Next.js App Router TypeScript host on branch `backend` (`src/app/api/analyze/route.ts` and `src/lib/briefready/**`) while leaving the teammate's root `index.html` untouched.
- **Why:** The repository initially contained only a static `index.html` with no `package.json`, TypeScript config, or server runtime. Next.js App Router provides a standard Node.js serverless API route for `POST /api/analyze` that deploys cleanly to Vercel without altering the teammate's frontend work.
- **Limitation:** Until `index.html` is either served via Next.js (`public/` or a page route) or replaced by a Next.js page wired to `POST /api/analyze`, `next start` serves `/api/analyze` while root `index.html` remains a separate static file.
- **Likely Judge Question & Answer:**
  - *Q: Why use Next.js if the current UI is a single HTML file?*
  - *A: Next.js gives us a typed Node.js backend (`POST /api/analyze`), shared Zod contracts between client and server, and one-command Vercel deployment with server-only environment secrets (`GEMINI_API_KEY`) that never leak to the browser.*

## 2. Strict Zod Contracts + Code-Owned Offsets (`z.infer`)
- **Decision:** All request, response, and LLM extraction shapes are defined as `.strict()` Zod schemas in `src/lib/briefready/schemas.ts`, and TypeScript types are derived solely via `z.infer`. Offsets are never requested from the LLM; code locates exact substrings.
- **Why:** LLMs frequently miscount character offsets and occasionally emit extra fields. Strict schemas fail closed on unexpected shapes, and computing UTF-16 offsets in code guarantees `message.slice(start, end) === quote`.
- **Limitation:** The contract proves a quote exists verbatim in the message, not that its assigned category or status (`confirmed` vs `unclear`) is semantically infallible.
- **Likely Judge Question & Answer:**
  - *Q: How do you stop the AI from hallucinating requirements or wrong highlights?*
  - *A: The AI only returns exact quote strings and occurrence numbers—never offsets, summaries, or missing items. Our code verifies every quote character-for-character against the source string and rejects anything unverified.*

## 3. Temporary P1 Fixture Before Deterministic Engine (P3)
- **Decision:** In P1, `POST /api/analyze` returns a clearly marked temporary schema-valid fixture (`TEMPORARY_P1_FIXTURE`) anchored to `"Build a modern website quickly."`.
- **Why:** Locking the exact JSON contract and getting a working `/api/analyze` endpoint early unblocks parallel frontend integration and deployment verification before P2–P4 logic is added.
- **Limitation:** In P1, inputs other than `"Build a modern website quickly."` still receive the fixture payload with a notice explaining it is temporary; this fixture will be removed in P3.
- **Likely Judge Question & Answer:**
  - *Q: Does the backend rely on hardcoded fixtures?*
  - *A: Only during Phase 1 to validate the API schema and deployment pipeline early. Phases 2–4 replace it with length-preserving PII masking, deterministic rules, exact-substring verification, and Gemini structured extraction.*

## 4. Length-Preserving PII Masking (`•` per UTF-16 Unit)
- **Decision:** `maskPII` replaces each UTF-16 code unit of detected emails, phone numbers (including `+91` and spaced/hyphenated forms), 12-digit Aadhaar-like numbers, PAN, UPI IDs, and long digit IDs with `'•'` (`\u2022`), rather than variable-length tokens like `[EMAIL_MASKED]`.
- **Why:** Replacing characters 1-for-1 keeps UTF-16 indices identical between `masked` and `original`. When the LLM extracts a quote from the masked string, `locateQuote` finds the exact `[start, end)` offsets that immediately slice `originalText.slice(start, end)`.
- **Limitation:** Regex masking is pattern-based and cannot reliably detect personal names or street addresses; masked text is never claimed to be fully anonymized. Phone/ID rules also intentionally avoid currency-prefixed amounts, budget ranges, and dates so business scope is preserved.
- **Likely Judge Question & Answer:**
  - *Q: Why use bullet characters (`•`) instead of `[EMAIL_MASKED]`?*
  - *A: Variable-length placeholders shift every character offset after the masked item. Keeping the exact same string length lets us send masked text to Gemini and still highlight exact offsets on the original message.*

## 5. Exact-Substring Verifier & Conservative Downgrades
- **Decision:** `locateQuote` and `verifyEvidence` perform strict character-for-character matching (`source.slice(start, end) === quote`) with no case folding, trimming, or quote-mark normalization, reject mid-word (`PARTIAL_WORD`), ambiguous, empty, or masked-only quotes, and conservatively downgrade `confirmed` items surrounded by negation or hedging to `unclear`.
- **Why:** Any fuzzy normalization risks accepting a subtly altered requirement. Computing offsets in code eliminates model counting errors, and downgrading negated/hedged clauses avoids treating `"no login needed"` or `"maybe add a blog"` as confirmed scope.
- **Limitation:** Exact substring matching proves the words exist verbatim in the client's message; it does not prove semantic category accuracy or guarantee every edge-case phrasing is caught.
- **Likely Judge Question & Answer:**
  - *Q: What stops the model from turning "we don't need a blog" into a confirmed blog requirement?*
  - *A: First, the verifier forces every quote to match verbatim. Second, a conservative clause check looks for negation (`no`, `not`, `don't`, `without`) or hedging (`maybe`, `might`, `if possible`) around the quote and automatically downgrades it to `unclear`.*

## 6. Deterministic Rules Engine & Template Deliverables (P3)
- **Decision:** Removed the temporary P1 fixture and implemented a complete deterministic pipeline (`lexicon.ts`, `checklists.ts`, `rules.ts`, `questions.ts`, `deliverables.ts`, `brief.ts`) that detects project types (`website`, `mobile_app`, `logo_design`, `general`), extracts conservative confirmed spans, flags all vague-term occurrences, derives missing checklist items, ranks at most 7 questions, builds template deliverables linked by `sourceIds`, and handles greetings (`not_a_request`), non-Latin text notices, and prompt-injection sentences.
- **Why:** The backend must produce an honest, usable, schema-valid brief even with zero AI key or when Gemini fails, without ever fabricating facts or unrequested deliverables.
- **Limitation:** Deterministic pattern checklists cover common project decisions (10 website decisions, plus mobile app, logo, and general lists) and cannot detect every domain-specific gap; a `CHECKLIST_LIMITATION` notice is always returned to make this explicit.
- **Likely Judge Question & Answer:**
  - *Q: What happens if the Gemini API key is missing or Gemini times out during a demo?*
  - *A: BriefReady transparently falls back to `mode: "rules_fallback"` with a `200 OK` response, still masking PII, quoting exact client words with verified UTF-16 offsets, surfacing vague terms, and generating ranked clarification questions.*

## 7. P4 Gemini Structured-Output Integration (Server-Side Only)
- **Decision:** Added a `GeminiProvider` adapter (`src/lib/briefready/llm/gemini.ts`) that calls `@google/genai` `models.generateContent` with `responseMimeType: 'application/json'` and a strict `responseJsonSchema` (not the deprecated `responseSchema`), low temperature (`0.1`), bounded `maxOutputTokens` (`2048`), and an `AbortSignal`-based timeout. The API key and model are read server-side from `GEMINI_API_KEY` / `LLM_MODEL` via `getServerGeminiConfig()`; they are never exposed to the browser.
- **Why:** Structured JSON + strict Zod validation (`LLMExtractionResponseSchema`) fails closed on malformed output, while the schema constrains the model to only propose exact quote strings, occurrence indices, categories, and statuses. Offsets are never requested from the model.
- **Limitation:** The SDK's `abortSignal` is client-only and does not cancel the server-side Gemini request; billing/processing may continue after abort. `gemini-3.5-flash-lite` is the default model, overridable via `LLM_MODEL`.
- **Likely Judge Question & Answer:**
  - *Q: How is the LLM prevented from hallucinating offsets or missing items?*
  - *A: The LLM only returns exact quote strings and 1-based occurrence indices. `verifyLLMItems` locates each quote in the masked text and rejects anything not found verbatim; offsets and all derived fields are computed by code.*

## 8. Merge Logic: Rule Items Win, Unclear Wins Conflicts, Contained-Span Exception
- **Decision:** `mergeExtractedItems` (src/lib/briefready/merge.ts) adds deterministic rule items first, then AI items, with three rules: (1) overlapping confirmed spans are deduplicated so AI cannot override verified rule spans; (2) unclear wins over confirmed for conflicting spans; (3) a confirmed phrase that strictly contains an unclear span (e.g. a vague word inside a confirmed requirement) keeps both, so the vague word is also listed as unclear.
- **Why:** Deterministic spans are already verified and curated (with interpretations); letting AI override them would weaken guarantees. Unclear-wins keeps conservative classification. The contained-span exception preserves useful confirmed context while still surfacing ambiguity.
- **Limitation:** Merge operates on spans, not semantic identity; two items with the same meaning but different wording are not deduplicated.
- **Likely Judge Question & Answer:**
  - *Q: Can the AI override a deterministic requirement?*
  - *A: No. Rule items are added first and overlapping AI confirmed spans are dropped, so AI can only add new verified quotes.*

## 9. Timeout, Single Retry, and Deterministic Fallback
- **Decision:** `analyzeRequest` runs up to 2 attempts within a shared `LLM_TIMEOUT_MS` (15s) deadline, retrying once only on retryable failures (invalid output, 5xx, 408, network errors). Non-retryable 429 returns `rate_limited`; any unverified result or exhausted attempts returns `rules_fallback` with the appropriate `fallbackReason` (`no_api_key`, `timeout`, `rate_limited`, `provider_error`, `invalid_output`, `nothing_verified`). AI mode recomputes missing items, questions, deliverables, and brief from the merged items.
- **Why:** A single retry within a hard deadline improves robustness without unbounded latency; every failure path preserves the deterministic rules result so the endpoint always returns `200 OK`.
- **Limitation:** Timeout aborts only the client side; Gemini may still process the request. The deadline is shared across attempts, so a slow first attempt can leave no time for a retry.
- **Likely Judge Question & Answer:**
  - *Q: What happens if Gemini times out or returns garbage?*
  - *A: The pipeline retries once if time remains; otherwise it returns `mode: "rules_fallback"` with `fallbackReason` and the deterministic brief, never a 5xx.*

## 10. No Per-Instance Rate Limiter (Scope Minimal)
- **Decision:** No HTTP rate limiter was implemented, per the explicit "keep scope minimal" instruction. Unused `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX_REQUESTS` constants remain in `config.ts`. The `429`/`RATE_LIMITED` HTTP path is not exercised by this backend; `rate_limited` can still surface as a `fallbackReason` when Gemini returns HTTP 429.
- **Why:** Scope was deliberately limited to P4 LLM integration, merge, timeout/retry, and fallback. A rate limiter can be added later without changing the contract.
- **Limitation:** The endpoint has no per-instance throttling; deployment platform limits (e.g. Vercel) still apply.
- **Likely Judge Question & Answer:**
  - *Q: Is there a rate limiter?*
  - *A: No. P4 was implemented without one to keep scope minimal; the documented HTTP 429 path is reserved/unused, and `rate_limited` only reflects Gemini's own 429 responses.*
