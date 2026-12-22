# BriefReady API Contract (`POST /api/analyze`)

> **Status (P4):** Running the full pipeline: PII masking, deterministic extraction, then an optional Google Gemini structured-output pass (`gemini-3.5-flash-lite` by default) whose verified quotes are merged with the deterministic results. Every Gemini failure (missing key, timeout, provider error, invalid JSON, zero verified quotes) falls back to `mode: "rules_fallback"` with a `200 OK`. No per-instance HTTP rate limiter is implemented; `rate_limited` may still appear as a `fallbackReason` when Gemini itself returns HTTP 429.

---

## Endpoints

### 1. Health Check (`GET /api/health`)
- **URL:** `/api/health`
- **Method:** `GET`
- **Response (`200 OK`):**

```json
{
  "status": "ok",
  "service": "briefready-backend",
  "timestamp": "2026-12-22T07:00:00.000Z"
}
```

### 2. Analyze Request (`POST /api/analyze`)

- **URL:** `/api/analyze`
- **Method:** `POST` (all other methods return `405 Method Not Allowed`)
- **Content-Type:** `application/json`
- **Auth:** None (stateless, no login, no database)

---

## Request Body

Strict JSON object (unknown keys are rejected with `400`):

```json
{
  "message": "Build a modern website quickly."
}
```

### Offset & Input Rules
- **Do not trim, normalize, or rewrite `message`** before sending or when highlighting offsets in the UI.
- Offsets (`start` inclusive, `end` exclusive) are **JavaScript UTF-16 indices**: `message.slice(start, end) === evidence.quote`.
- Maximum length: `5000` characters (`413` if exceeded). Whitespace-only strings return `400`.

---

## Success Response (`200 OK`)

> AI failures (missing key, timeout, rate limit, invalid LLM JSON, or zero verified quotes) **still return `200 OK`** with `mode: "rules_fallback"` and `fallbackReason`. They never return a `5xx` error for an AI provider issue.

```json
{
  "status": "ok",
  "mode": "rules_fallback",
  "fallbackReason": "no_api_key",
  "confirmed": [
    {
      "id": "conf-1",
      "category": "deliverable",
      "evidence": {
        "quote": "website",
        "start": 15,
        "end": 22,
        "source": "original"
      }
    }
  ],
  "unclear": [
    {
      "id": "unc-1",
      "category": "design",
      "evidence": {
        "quote": "modern",
        "start": 8,
        "end": 14,
        "source": "original"
      },
      "reason": "vague_term",
      "term": "modern",
      "interpretations": [
        { "key": "A", "text": "Clean minimal layout with fast static pages" },
        { "key": "B", "text": "Editorial design with large typography and imagery" },
        { "key": "C", "text": "Interactive design with motion and scroll effects" }
      ]
    },
    {
      "id": "unc-2",
      "category": "timeline",
      "evidence": {
        "quote": "quickly",
        "start": 23,
        "end": 30,
        "source": "original"
      },
      "reason": "vague_term",
      "term": "quickly",
      "interpretations": [
        { "key": "A", "text": "Within 48 hours" },
        { "key": "B", "text": "Within 1 week" },
        { "key": "C", text: "Within 1 month" }
      ]
    }
  ],
  "missing": [
    { "id": "miss-1", "field": "goal", "label": "Primary project goal", "value": "To be confirmed" },
    { "id": "miss-2", "field": "audience", "label": "Target audience", "value": "To be confirmed" },
    { "id: "miss-3", "field": "pages", "label": "Page list / sitemap", "value": "To be confirmed" },
    { "id": "miss-4", "field": "budget", "label": "Budget range", "value": "To be confirmed" }
  ],
  "deliverables": [
    {
      "id": "deliv-1",
      "label": "Website build (scope to be confirmed)",
      "state": "to_produce",
      "sourceIds": ["conf-1"]
    },
    {
      "id": "deliv-2",
      "label": "Page list & content responsibilities",
      "state": "to_be_confirmed",
      "sourceIds": ["miss-3"]
    }
  ],
  "questions": [
    {
      "id": "q-1",
      "rank": 1,
      "targetId": "unc-2",
      "text": "What target timeline does \"quickly\" mean for launch?",
      "options": [
        { "key": "A", "text": "Within 48 hours" },
        { "key": "B", "text": "Within 1 week" },
        { "key": "C", "text": "Within 1 month" }
      ],
      "blocking": "high"
    }
  ],
  "brief": {
    "sections": [
      {
        "id": "sec-overview",
        "title": "Project overview",
        "lines": [
          {
            "id": "line-ov-1",
            "text": "Client requested: \"website\" (temporary P1 fixture).",
            "provenance": "template",
            "sourceIds": ["conf-1"]
          }
        ]
      }
    ]
  },
  "verification": {
    "proposed": 3,
    "accepted": 3,
    "rejected": [],
    "attempts": 0
  },
  "maskedSpans": [],
  "notices": [
    {
      "code": "CHECKLIST_LIMITATION",
      "message": "This checklist covers common project decisions but cannot detect every possible gap."
    }
  ]
}
```

### Status Values & Notices
- `status: "ok"` — Normal analyzed request with 7 brief sections.
- `status: "not_a_request"` — Greetings or short non-project messages return empty `confirmed`/`unclear`/`missing`/`deliverables`/`questions`/`brief.sections` plus a `NOT_A_REQUEST` notice (no fabricated brief).
- `notices[]` may also include `LIMITED_ENGLISH_SUPPORT` (majority non-Latin text), `UNTRUSTED_INSTRUCTIONS_IGNORED` (prompt-injection framing detected), and `CHECKLIST_LIMITATION` (reminder that deterministic checklists cannot detect every possible gap).

### Important Frontend Rules
1. **Rejected quotes are diagnostics only:** Never render `verification.rejected` as client facts.
2. **Editing brief lines (`user_edited`):** When the user edits a brief line in the UI, set its `provenance` to `"user_edited"` and **remove any verified badge** on that line.
3. **Browser-safe helpers:** Frontend code may import `maskPII`, `renderBriefText`, and TypeScript types from `@/lib/briefready` (`src/lib/briefready/index.ts`).
4. **Local masking & offsets:** If the frontend calls `maskPII(message)` before `POST /api/analyze`, masking is length-preserving (`•` per UTF-16 unit), so `start`/`end` offsets still match the unmasked local string.
5. **Required UI privacy notice:** Display clearly that messages are processed by a third-party AI service and free-tier data may be used by that provider to improve its products, so users should not paste confidential information.

---

## Error Responses

All HTTP errors return:

```json
{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "Request body must be an object with only a string \"message\" field."
  }
}
```

| Status | Code | When |
|---|---|---|
| `400` | `INVALID_JSON` | Request body is not valid JSON |
| `400` | `INVALID_REQUEST` | Body is not `{ "message": string }` (or has extra keys) |
| `400` | `EMPTY_MESSAGE` | `message.trim().length === 0` |
| `413` | `MESSAGE_TOO_LONG` | `message.length > 5000` |
| `405` | `METHOD_NOT_ALLOWED` | Non-`POST` request |
| `429` | `RATE_LIMITED` | Not returned by this backend in P4 (no per-instance rate limiter). Reserved/unused; `rate_limited` can still appear as `fallbackReason` when Gemini returns HTTP 429. |
| `500` | `INTERNAL_ERROR` | Unexpected server error (no stack traces returned) |

---

## Fetch Snippet

```ts
async function analyzeClientRequest(rawMessage: string) {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: rawMessage }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message ?? 'Request failed');
  }
  return data;
}
```
