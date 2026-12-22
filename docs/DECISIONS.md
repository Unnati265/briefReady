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
