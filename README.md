# BriefReady

### Messy chats in. Honest briefs out.
## 🚀 Live Demo

**Try BriefReady:** [https://briefready2.vercel.app/](https://briefready2.vercel.app/)

BriefReady transforms messy WhatsApp, Slack, or email project requests into honest, editable, quote-verified project briefs.
It helps developers, freelancers, agencies, and clients establish a shared understanding of project requirements before development begins.

Instead of guessing what a client means, BriefReady:

*Extracts confirmed requirements using exact quotes from the original message.

*Identifies vague statements and presents three possible interpretations.

*Detects missing information and marks it as To be confirmed.

*Converts unresolved decisions into simple A/B/C questions.

*Produces a structured, client-ready project brief.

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
  A["1. Multimodal Intake<br/>(Text / Screenshot OCR / Voice / URL)"] --> B["2. PII Masking<br/>(Emails, Phones, IDs)"]
  B --> C["3. Dual Extraction<br/>(Gemini 3.5 + TS Rules)"]
  C --> D{"4. Exact-Substring<br/>Verifier + Contradictions"}
  D -- "Verbatim Match" --> E["5. Brief Engine<br/>(Dual Spec + Milestones + Wireframe)"]
  D -- "Rejected / Offline" --> F["Deterministic Rule<br/>Engine Fallback"]
  F --> E
  E --> G["6. Client Portal & Scope Freeze<br/>(QR / SHA-256 / SOW / Pushback)"]
```

---

## End-to-End 6-Page Workflow

1. **`/` — Interactive 3D Landing & Scroll Showcase:**
   - **3D Handshake & Flying Mini-Bots** (`HandshakeCanvas`) with scroll-triggered symmetrical handshake pumping.
   - **Pinned Paper Note CTA**, **Torn-Paper Marching Baymax Crew**, **Scroll-Scrubbed Before/After Slider** (`ChatToBriefSlider`), and **Ravel-Style Pinned 3D Workflow Stage** (`WalkthroughSection`).
2. **`/paste` — Multimodal Client Intake & Privacy Check:**
   - Paste WhatsApp/email/Hinglish chats, **Drag & Drop Screenshots (OCR)**, **Upload Voice Notes**, or **Record Live Voice**.
   - **Smart Reference-URL Deconstructor** (`/api/deconstruct-url`): Extracts concrete UX patterns from any reference site (e.g., `zara.com`, `stripe.com`) as 1-tap checkboxes.
   - **AI Difficult Client Simulator**: 3-wave live demo mode (*Vague Kickoff → Hidden Contradictions → Scope Creep*).
   - Automatic client-side PII masking (`[EMAIL_MASKED]`, `[PHONE_MASKED]`).
3. **`/verify` — Source Trace, Contradictions & Edge-Case Hunter:**
   - Side-by-side Click-to-Trace quote highlighting with animated laser connector beam.
   - **AI Contradiction Detector** (negation-safe Quote A vs Quote B conflict alerts).
   - **Ambiguity Trap Scanner** (flags `"etc."`, `"asap"`, `"unlimited"`, `"simple"` with locked definitions).
   - **AI Silent Edge-Case Hunter** (catches unmentioned production risks across Payments, Auth, AI, Booking, Mobile, and Launch with 1-click `+ LOCK INTO BRIEF`).
   - **AI Client Communication Decoder** (tailored 3-bullet closing playbook).
4. **`/brief` — Living Project Brief & Honest Milestones:**
   - **Client View ↔ Dev Spec** dual translator (`translateToDevSpec`) with stack hints.
   - **Honest Milestone & Timeline Range Estimator** (`Phase 01` vs `Phase 02` + uncertainty buffer savings).
   - Risk-adaptive **Warm / Firm / Short WA** question formatting + 1-click Copy.
5. **`/export` — Client Reply Portal & Non-Expiring QR Loop:**
   - Interactive **A / B / C MCQ buttons**, per-question written answers, and vague `"ok"` rejection.
   - Centered **Self-Contained QR Portal Modal** (`?p=...` payload that never expires on serverless hosts) + `/reply` mobile portal.
   - Interactive **3D Readiness Meter** with `80%+` unlocked pulse.
6. **`/final` — Agreed Project Scope, Wireframe & Scope Freeze:**
   - **AI Live Mini-Wireframe Preview** (Desktop/Mobile toggle, quote-traced blocks, dashed amber pending gaps).
   - **AI Payment-Risk Split Advisor** + **1-Click SOW Proposal Generator** + **Sign-Off & Payment Protection Clauses**.
   - **Spoken Audio Brief (`LISTEN TO BRIEF`)** + **Interactive What-If Scope Creep Simulator**.
   - **3D Holographic SHA-256 Scope Freeze Seal** + **Change-Order Diff Checker** + **One-Click Polite Scope Pushback Drafter** (*Warm / Clear / Executive*).

---

## Supported Project Categories

`detectProjectType()` automatically tailors checklists and A/B/C questions for:
- **Websites** (digit & word-number page counts, features, content ownership, hosting/domain)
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
| **Frontend** | Next.js 16.5.3 (App Router, Turbopack), React 19.3.1, TypeScript, Three.js, Custom CSS & Baymax SVG Animations |
| **Backend API** | Next.js Route Handlers (`/api/health`, `/api/analyze`, `/api/intake`, `/api/portal`, `/api/deconstruct-url`), Zod 4.6.7 |
| **AI & Verifier** | Google Gemini (`@google/genai`, `gemini-3.5-flash-lite`) + UTF-16 Exact-Substring Verifier + Deterministic Fallbacks |
| **Client Storage** | Isolated per-browser workspace (`sessionStorage` + `localStorage` + `IndexedDB`) |
| **Deployment** | Vercel (stateless serverless + self-contained QR payloads) |

---

## Verification & Reliability

- **Production Build:** `npx next build` — **16/16 routes built cleanly, 0 errors**
- **TypeScript:** `npx next typegen && npx tsc --noEmit` — **0 errors**
- **10-Crore+ Edge-Case Stress Suite:** **100,005,000 / 100,005,000** cases passed (**0** failures across Hinglish, Indian comma currency `₹4,000` vs `₹1,50,000`, negated scopes, XSS/SQL payloads, PII masking, and all AI/SOW/radar modules)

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

Run the development server:

```bash
npm run dev       # http://localhost:3000
npm run build     # production build check
```

> Without `GEMINI_API_KEY`, BriefReady automatically runs in `rules_fallback` mode using the deterministic TypeScript engine.

---

## Team PHOENIX (SJCE Mysuru)

| Member | Role | Focus |
|---|---|---|
| **Nagaraj Desai** | Frontend & UX Lead | 6-route Next.js UI, Three.js 3D Handshake & Workflow, Baymax Transitions, Before/After Slider, Live Wireframe Preview, Holographic Freeze Seal |
| **Unnati Kumari** | Backend, AI & QA Lead | API routes, Zod schemas, PII masking, Exact-Substring Verifier, 7-category checklists, Gemini integration, Test Suites |

---

*Every fact traceable. Every gap visible.*
