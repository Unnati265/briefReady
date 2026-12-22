# BriefReady

### Vague request in. Honest brief out.

**BriefReady** turns messy WhatsApp, Slack, or email project requests into an **honest, editable, quote-locked project brief**—where every confirmed fact is an exact substring quote from the client, vague words show 3 concrete interpretations, and every missing decision is visibly marked **`To be confirmed`** and turned into a 1-minute **A / B / C** client question.

> **Core Guardrail:** BriefReady treats AI (**Gemini 3.5 Flash-Lite**) as a quote extractor, never an author. A strict **UTF-16 Exact-Substring Verifier** rejects any quote not found word-for-word in the original message, making invented facts structurally impossible.

---

## How Every Point Is Labelled

| Label | Example | How BriefReady Handles It |
|---|---|---|
| **CONFIRMED** | `"Build a ... website"`, `"two pages"` | Verified word-for-word in the client's message with exact UTF-16 offsets |
| **UNCLEAR** | `"modern"`, `"quickly"`, `"ASAP"` | Never guessed; shows **3 possible readings** and asks the client to pick |
| **MISSING** | `goal`, `budget`, `deadline`, `owner` | Marked **`To be confirmed`** and ranked into easy **A / B / C** questions |

---

## Architecture & No-Guessing Pipeline

```mermaid
flowchart LR
  A["1. Client Message<br/>(WhatsApp / Email)"] --> B["2. PII Masking<br/>(Emails, Phones, IDs)"]
  B --> C["3. Dual Extraction<br/>(Gemini 3.5 + TS Rules)"]
  C --> D{"4. Exact-Substring<br/>Verifier + Zod"}
  D -- "Verbatim Match" --> E["5. Brief Engine<br/>(Click-to-Trace + MCQs)"]
  D -- "Rejected / Offline" --> F["Deterministic Rule<br/>Engine Fallback"]
  F --> E
  E --> G["6. Client Reply Loop<br/>(100% Readiness + /final)"]
```

---

## End-to-End 6-Page Workflow

1. **`/` — Intro & 3D Handshake:** Interactive Three.js Client–Owner Handshake + custom `BR` logo, starting cleanly at `0%` Readiness.
2. **`/paste` — Client Message & Privacy Check:** Paste any message (or test 5 presets across websites, scope creep, studios, 2D games, and AI chatbots) with automatic client-side PII masking.
3. **`/verify` — Source Trace & Interpretation Spread:** Side-by-side Click-to-Trace quote highlighting, 3-option spreads for vague terms, and Contradiction / Hidden-Scope / Prompt-Injection alarms.
4. **`/brief` — Living Project Brief & Questions:** Grouped into *Confirmed by Client*, *Needs Clarification*, and collapsible *Missing Details*, plus 1-click **Copy WhatsApp** & **Copy Qs**.
5. **`/export` — Client Reply & Resolve Loop:** Interactive **A / B / C MCQ buttons** (with toggle-deselect), per-question written answer boxes, nearest-option synonym matching, and vague `"ok"` rejection—raising **Readiness** up to **100%**.
6. **`/final` — Agreed Project Scope:** Client-ready final brief with subtle `BR` watermark, **Print / Save PDF**, **Download `.md`**, and **Copy Clean Brief**.

---

## Supported Project Categories

`detectProjectType()` automatically tailors checklists and A/B/C questions for:
- **Websites** (digit & word-number page counts like `"2 pages"` and `"two pages"`, features, content ownership, hosting/domain)
- **Mobile Apps** (iOS/Android platforms, core screens, backend/API, App Store / Play Store accounts)
- **Logo & Brand Design** (brand name & tagline, style direction, usage formats)
- **Game Development** (2D/3D style, platforms, single-player vs. multiplayer, art/SFX ownership)
- **Video & Motion Production** (length/aspect ratio, raw footage/script/VO, editing & motion level)
- **AI Bots & Automation** (channel, knowledge base/RAG source, human handoff guardrails)
- **General Projects** (universal fallback checklist)

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 16.5.3 (App Router), React 19.3.1, TypeScript, Three.js, Custom CSS Variables |
| **Backend API** | Next.js Route Handlers (`/api/health`, `/api/analyze`), Zod 4.6.7 strict contracts |
| **AI & Verifier** | Google Gemini (`@google/genai` ^3.12.0, `gemini-3.5-flash-lite`) + UTF-16 Exact-Substring Verifier |
| **Testing** | Vitest 5.1.2 (49 automated tests across P1–P4 + 32 golden/adversarial requests) |
| **Deployment** | Vercel (stateless, zero server-side storage) |

---

## Verification & Reliability

- **TypeScript:** `npm run typecheck` (`tsc --noEmit`) — **0 errors**
- **Automated Tests:** `npm test` (`vitest run`) — **5 test files, 49 / 49 tests passed**
- **1,000,000-Case Stress Benchmark:** **4,077,351 / 4,077,351** quotes verified verbatim (**100.00% verbatim rate**, **0** rejected, **1,000,000 / 1,000,000** vague `"ok"` replies blocked)

---

## Quick Start (Local Development)

```bash
git clone https://github.com/Unnati265/briefReady.git
cd briefReady
npm install
```

Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your_google_ai_studio_key
LLM_MODEL=gemini-3.5-flash-lite
```

Run the development server and test suite:

```bash
npm run dev       # http://localhost:3000
npm run typecheck # tsc --noEmit
npm test          # vitest run
```

> Without `GEMINI_API_KEY`, BriefReady automatically runs in `rules_fallback` mode using the deterministic TypeScript engine.

---

## Team PHOENIX (SJCE Mysuru)

| Member | Role | Focus |
|---|---|---|
| **Nagaraj Desai** | Frontend & UX Lead | 6-route Next.js UI, Three.js 3D Handshake, BR logo & watermark, Click-to-Trace, Editable Brief, MCQ/Text matcher, `/final` export |
| **Unnati Kumari** | Backend, AI & QA Lead | API routes, Zod schemas, PII masking, Exact-Substring Verifier, 7-category checklists, Gemini integration, P1–P4 test suites |

---

*Every fact traceable. Every gap visible.*
