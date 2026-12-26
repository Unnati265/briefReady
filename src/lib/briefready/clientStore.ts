'use client';

import { maskPII } from './mask';
import { buildQuestions } from './questions';
import { runDeterministicRules } from './rules';

export interface UIItem {
  id?: string;
  key?: string;
  type: 'CONFIRMED' | 'UNCLEAR' | 'MISSING';
  title: string;
  quote: string;
  start?: number;
  end?: number;
  value: string;
  spread?: [string, string][];
}

export interface UIBriefLine {
  title: string;
  value: string;
  tag: string;
}

export interface UIQuestion {
  key?: string;
  title: string;
  q: string;
  opts: string[];
}

export interface BriefReadyState {
  raw: string;
  items: UIItem[];
  briefLines: UIBriefLine[];
  questions: UIQuestion[];
  alarms: string[];
  apiMode: string;
  mcqPicks?: Record<number, string>;
  portalSid?: string;
  clientNote?: string;
}

export const PRESETS = [
  'Hey! Can you build a modern website for my bakery quickly? Call me at +91 98765 43210 or email baker@example.com.',
  'Need a simple 1-page site with blog, user login, payment gateway, etc. like Amazon ASAP. Contact: founder@startup.io',
  'Build a 5-page portfolio website for an architecture studio. We will provide all photos and text. Launch deadline is 25 Dec.',
  'Hey! Can you make a cool 2D platformer game in Unity for mobile quickly?',
  'Need an AI chatbot for WhatsApp to answer customer FAQs soon.',
];

const STORAGE_KEY = 'briefready_state_v1';

export function maskPIIPreview(text: string): string {
  return text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL_MASKED]')
    .replace(/(\+?\d[\d\s\-]{7,}\d)/g, '[PHONE_MASKED]')
    .replace(/\b\d{8,}\b/g, '[ID_MASKED]');
}

export function computeReadiness(items: UIItem[]): number {
  if (!items.length) return 0;
  const c = items.filter((i) => i.type === 'CONFIRMED').length;
  const u = items.filter((i) => i.type === 'UNCLEAR').length;
  return Math.round(((c + 0.35 * u) / items.length) * 100);
}

export function loadState(): BriefReadyState {
  if (typeof window === 'undefined') {
    return { raw: '', items: [], briefLines: [], questions: [], alarms: [], apiMode: 'ready' };
  }
  try {
    const rawJson = sessionStorage.getItem(STORAGE_KEY);
    if (rawJson) return JSON.parse(rawJson) as BriefReadyState;
  } catch {}
  return { raw: '', items: [], briefLines: [], questions: [], alarms: [], apiMode: 'ready' };
}

export function saveState(
  st: BriefReadyState,
  options?: { skipWorkspaceSync?: boolean }
): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {}
  if (!options?.skipWorkspaceSync) {
    // Dynamic import avoids circular initialization and keeps IndexedDB sync non-blocking.
    import('./workspaceDb')
      .then((mod) => mod.syncActiveWorkspaceFromState(st))
      .catch(() => {});
  }
}

function buildAlarms(rawText: string): string[] {
  const alarms: string[] = [];
  if (/ignore\s+(previous|all)\s+instructions|invent\s+|make\s+up\s+/i.test(rawText)) {
    alarms.push('PROMPT-INJECTION GUARD: Instruction-override attempt blocked. Verifier remains quote-locked.');
  }
  if (/\betc\.?\b/i.test(rawText) || /\blike amazon\b/i.test(rawText)) {
    alarms.push('HIDDEN-SCOPE ALARM: Open-ended phrase ("etc." / "like Amazon") detected.');
  }
  if (/1[- ]page/i.test(rawText) && /(blog|login|payment)/i.test(rawText)) {
    alarms.push('CONTRADICTION DETECTED: "1-page site" conflicts with multi-screen features (blog / login / payment).');
  }
  return alarms;
}

export function analyzeInstantPreview(rawText: string): BriefReadyState {
  const alarms = buildAlarms(rawText);
  if (!rawText.trim()) {
    const empty: BriefReadyState = { raw: rawText, items: [], briefLines: [], questions: [], alarms, apiMode: 'empty' };
    saveState(empty);
    return empty;
  }
  const { masked } = maskPII(rawText);
  const rulesRes = runDeterministicRules(masked, rawText);
  const questions = rulesRes.isNotARequest
    ? []
    : buildQuestions(rulesRes.unclear, rulesRes.missing, rulesRes.projectType);

  return mapPayloadToState(rawText, {
    confirmed: rulesRes.confirmed,
    unclear: rulesRes.unclear,
    missing: rulesRes.missing,
    questions,
    mode: 'rules_fallback',
  }, alarms);
}

export async function analyzeViaBackend(rawText: string): Promise<BriefReadyState> {
  const alarms = buildAlarms(rawText);

  if (!rawText.trim()) {
    const empty: BriefReadyState = { raw: rawText, items: [], briefLines: [], questions: [], alarms, apiMode: 'empty' };
    saveState(empty);
    return empty;
  }

  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: rawText }),
  });

  if (!res.ok) {
    throw new Error(`Analyze failed (${res.status})`);
  }

  const data = await res.json();
  return mapPayloadToState(rawText, data, alarms);
}

function mapPayloadToState(rawText: string, data: any, alarms: string[]): BriefReadyState {
  const items: UIItem[] = [];

  const CATEGORY_LABELS: Record<string, string> = {
    deliverable: 'What to Build',
    design: 'Design & Pages',
    feature: 'Features',
    platform: 'Platform',
    content: 'Content & Photos',
    timeline: 'Timeline',
    budget: 'Budget',
    audience: 'Target Audience',
    constraint: 'Requirements',
    other: 'Other',
  };

  for (const c of data.confirmed || []) {
    items.push({
      id: c.id,
      type: 'CONFIRMED',
      title: CATEGORY_LABELS[c.category] || 'Confirmed Detail',
      quote: c.evidence.quote,
      start: c.evidence.start,
      end: c.evidence.end,
      value: c.evidence.quote,
    });
  }
  for (const u of data.unclear || []) {
    items.push({
      id: u.id,
      type: 'UNCLEAR',
      title: `Vague word: "${u.term}"`,
      quote: u.evidence.quote,
      start: u.evidence.start,
      end: u.evidence.end,
      value: 'Needs clarification',
      spread: (u.interpretations || []).map((o: { key: string; text: string }) => [`${o.key} // OPTION`, o.text]),
    });
  }
  for (const m of data.missing || []) {
    items.push({
      id: m.id,
      key: m.field,
      type: 'MISSING',
      title: m.label,
      quote: '',
      value: m.value || 'To be confirmed',
    });
  }

  const EXTRA_MCQ_FALLBACKS: Record<string, { q: string; opts: string[] }> = {
    hosting_domain: {
      q: 'Who will handle the domain and hosting setup?',
      opts: ['A) Client already has domain & hosting', 'B) Builder sets up hosting & domain', 'C) Free tier / decide before launch'],
    },
    approver: {
      q: 'Who is the final decision maker / sign-off owner?',
      opts: ['A) Client directly', 'B) Project manager / team lead', 'C) Multiple stakeholders'],
    },
    goal: {
      q: 'What is the primary goal of this project?',
      opts: ['A) Generate leads / bookings', 'B) Sell products / payments', 'C) Brand presence & info'],
    },
    audience: {
      q: 'Who is the primary target audience?',
      opts: ['A) Local / walk-in customers', 'B) Online consumers (B2C)', 'C) Business clients (B2B)'],
    },
    pages: {
      q: 'How many pages or screens are needed?',
      opts: ['A) 1 landing page', 'B) 3 to 5 pages', 'C) 6 or more pages'],
    },
    features: {
      q: 'Which core features are required in Phase 1?',
      opts: ['A) Static info + contact form', 'B) Blog / CMS or booking', 'C) Login, cart, or payments'],
    },
    content_owner: {
      q: 'Who will provide the copy, logo, and photos?',
      opts: ['A) Client provides all', 'B) Mixed / raw notes from client', 'C) Builder creates copy & visuals'],
    },
    brand_assets: {
      q: 'What brand assets are ready?',
      opts: ['A) Logo, colors & fonts ready', 'B) Only logo ready', 'C) Starting from scratch'],
    },
    deadline: {
      q: 'What is the target launch deadline?',
      opts: ['A) Within 1 week', 'B) Within 2 to 4 weeks', 'C) Flexible / 1+ month'],
    },
    budget: {
      q: 'What budget range is allocated?',
      opts: ['A) Starter / lean scope', 'B) Standard custom build', 'C) Full custom / phased'],
    },
    dimension: {
      q: 'Should the game be 2D or 3D, and what visual style do you want?',
      opts: ['A) 2D (pixel art or vector)', 'B) 3D stylized / low-poly', 'C) 3D realistic / high-detail'],
    },
    game_platforms: {
      q: 'Where should players play the game?',
      opts: ['A) Browser / Mobile (iOS & Android)', 'B) PC (Windows / Steam)', 'C) Console / Cross-platform'],
    },
    multiplayer: {
      q: 'Is this single-player or multiplayer?',
      opts: ['A) Single-player offline', 'B) Leaderboards / cloud save', 'C) Real-time multiplayer'],
    },
    game_assets: {
      q: 'Who provides game art, characters & audio?',
      opts: ['A) Client provides art & audio', 'B) Store assets + light tweaks', 'C) Builder creates custom art & SFX'],
    },
  };

  const questions: UIQuestion[] = (data.questions || []).map((q: any) => ({
    key: q.targetId,
    title: q.text,
    q: q.text,
    opts: (q.options || []).map((o: any) => `${o.key}) ${o.text}`),
  }));

  // Ensure EVERY unclear & missing item has an MCQ so answering all reaches 100% Readiness
  const coveredKeys = new Set(questions.map((q) => q.key));
  for (const it of items) {
    if (it.type === 'CONFIRMED') continue;
    if (it.id && coveredKeys.has(it.id)) continue;
    if (it.key && coveredKeys.has(it.key)) continue;

    const fb = it.key ? EXTRA_MCQ_FALLBACKS[it.key] : undefined;
    questions.push({
      key: it.id || it.key,
      title: it.title,
      q: fb ? fb.q : `Please clarify "${it.quote || it.title}":`,
      opts: it.spread
        ? it.spread.map((s, idx) => `${['A', 'B', 'C'][idx]}) ${s[1]}`)
        : fb
          ? fb.opts
          : ['A) Standard / minimal', 'B) Custom / balanced', 'C) Full / extended'],
    });
  }

  const briefLines: UIBriefLine[] = items.map((it) => ({
    title: it.title,
    value:
      it.type === 'CONFIRMED'
        ? it.value
        : it.type === 'UNCLEAR'
          ? `"${it.quote}" — needs clarification`
          : 'To be confirmed',
    tag: it.type === 'CONFIRMED' ? 'CLIENT QUOTE' : it.type === 'UNCLEAR' ? 'UNCLEAR' : 'TO BE CONFIRMED',
  }));

  const next: BriefReadyState = {
    raw: rawText,
    items,
    briefLines,
    questions,
    alarms,
    apiMode: data.mode === 'llm' ? 'AI + Quote Check' : 'Rule Engine + Quote Check',
    mcqPicks: {},
  };
  saveState(next);
  return next;
}
