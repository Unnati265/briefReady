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
  referenceWebsites?: string;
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

export const EMPTY_STATE: BriefReadyState = {
  raw: '',
  items: [],
  briefLines: [],
  questions: [],
  alarms: [],
  apiMode: 'ready',
};

export function loadState(): BriefReadyState {
  if (typeof window === 'undefined') {
    return EMPTY_STATE;
  }
  try {
    const rawJson = sessionStorage.getItem(STORAGE_KEY);
    if (rawJson) return JSON.parse(rawJson) as BriefReadyState;
  } catch {}
  return EMPTY_STATE;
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
    revisions_handover: {
      q: 'How many revision rounds are included, and who handles post-launch updates?',
      opts: ['A) 2 revision rounds + client self-manages', 'B) 2 revision rounds + Loom training handover', 'C) Ongoing maintenance retainer needed'],
    },
    offline_sync: {
      q: 'Does the app need offline mode, push notifications, or CRM/ERP APIs?',
      opts: ['A) Online-only with standard auth/push', 'B) Offline read cache + push notifications', 'C) Full offline sync + external CRM/ERP APIs'],
    },
    source_ip: {
      q: 'Which final vector files (.AI/.EPS/.SVG/.PDF) & copyright/trademark rights are needed?',
      opts: ['A) PNG/SVG + full IP transfer on final pay', 'B) Full vector kit (.AI/.EPS/.SVG/.PDF) + IP', 'C) Full brand kit + trademark-ready variants'],
    },
    engine_ip: {
      q: 'Which engine is preferred, and who owns source code & store asset licenses?',
      opts: ['A) Unity / Godot — client owns full IP', 'B) Unreal / Custom — licensed store assets', 'C) Builder picks engine + standard IP handover'],
    },
    raw_licensing: {
      q: 'Do you need raw project files (.prproj/.aep) & who covers music/stock licensing?',
      opts: ['A) Final .MP4 only (free/client music)', 'B) Final .MP4 + licensed stock & audio', 'C) Final .MP4 + raw editable project files'],
    },
    api_billing: {
      q: 'Who pays for ongoing LLM/API usage, and what data privacy rules apply?',
      opts: ['A) Client owns API key & pays usage directly', 'B) Monthly usage cap / managed retainer', 'C) Strict PII masking / privacy compliance'],
    },
    integrations: {
      q: 'Which third-party tools (CRM, Stripe/Razorpay, Calendly, Mailchimp) must connect?',
      opts: ['A) None — standalone site only', 'B) Standard embeds (Analytics, Calendly, Mailchimp)', 'C) Custom API, CRM sync, or payment gateway'],
    },
    accessibility_seo: {
      q: 'Do you need technical SEO setup, multiple languages, or WCAG accessibility?',
      opts: ['A) Basic on-page SEO & English only', 'B) Full SEO metadata + WCAG AA accessibility', 'C) Multilingual / multi-currency support'],
    },
    references_dislikes: {
      q: 'Do you have 2–3 reference sites you like, or styles/colors to strictly avoid?',
      opts: ['A) Will share 2–3 reference links', 'B) Avoid dark/heavy themes — keep bright & clean', 'C) Open to designer recommendation'],
    },
    compliance_privacy: {
      q: 'Are there compliance rules (GDPR/HIPAA/COPPA) or app-store privacy links needed?',
      opts: ['A) Standard privacy policy + terms URL', 'B) Kids/COPPA or strict GDPR data controls', 'C) Healthcare (HIPAA) or finance compliance'],
    },
    monetization_billing: {
      q: 'How will users pay or unlock features inside the app?',
      opts: ['A) Free app (no in-app payments)', 'B) Stripe / external checkout', 'C) Apple / Google In-App Purchases & subscriptions'],
    },
    brand_personality: {
      q: 'Which 3–5 adjectives describe your brand personality (and any traits to avoid)?',
      opts: ['A) Trustworthy, clean & corporate', 'B) Bold, energetic & modern', 'C) Warm, handmade & approachable'],
    },
    color_preferences: {
      q: 'Do you have preferred brand colors or colors to strictly avoid?',
      opts: ['A) Client has exact hex/brand colors', 'B) Open to palette — avoid neon/brights', 'C) Designer chooses best monochrome + accent'],
    },
    core_mechanics: {
      q: 'How many levels/stages and what core gameplay mechanics are needed in v1?',
      opts: ['A) 1 endless / arcade loop prototype', 'B) 5–10 handcrafted levels + progression', 'C) Full campaign + save/unlock system'],
    },
    monetization_game: {
      q: 'Does the game need ads, in-app purchases, or Steam/store integration?',
      opts: ['A) Free / demo build (no ads or IAP)', 'B) Rewarded ads / banner monetization', 'C) Paid store release or In-App Purchases'],
    },
    pacing_references: {
      q: 'What pacing fits best, and can you share 1–2 reference videos?',
      opts: ['A) Fast-paced retention / hook-driven cuts', 'B) Calm, cinematic brand storytelling', 'C) Educational / talking-head + clean callouts'],
    },
    triggers_actions: {
      q: 'What triggers the automation, and where should results be sent (CRM/Sheets/Email)?',
      opts: ['A) Chat Q&A only (no external writes)', 'B) Log leads to Google Sheets / Email / Slack', 'C) Two-way CRM / Calendar / Webhook actions'],
    },
    languages_tone: {
      q: 'Which languages (English, Hinglish, regional) and tone should the AI use?',
      opts: ['A) English only — concise & polite', 'B) English + Hinglish / bilingual support', 'C) Strict custom brand script & tone'],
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
