'use client';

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
}

export const PRESETS = [
  'Hey! Can you build a modern website for my bakery quickly? Call me at +91 98765 43210 or email baker@example.com.',
  'Need a simple 1-page site with blog, user login, payment gateway, etc. like Amazon ASAP. Contact: founder@startup.io',
  'Build a 5-page portfolio website for an architecture studio. We will provide all photos and text. Launch deadline is 25 Dec.',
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
    return { raw: PRESETS[0], items: [], briefLines: [], questions: [], alarms: [], apiMode: 'rules_fallback' };
  }
  try {
    const rawJson = sessionStorage.getItem(STORAGE_KEY);
    if (rawJson) return JSON.parse(rawJson) as BriefReadyState;
  } catch {}
  return { raw: PRESETS[0], items: [], briefLines: [], questions: [], alarms: [], apiMode: 'rules_fallback' };
}

export function saveState(st: BriefReadyState): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {}
}

export async function analyzeViaBackend(rawText: string): Promise<BriefReadyState> {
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
  const items: UIItem[] = [];

  for (const c of data.confirmed || []) {
    items.push({
      id: c.id,
      type: 'CONFIRMED',
      title: `Confirmed: ${c.category}`,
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
      title: `Vague Term: "${u.term}"`,
      quote: u.evidence.quote,
      start: u.evidence.start,
      end: u.evidence.end,
      value: 'To be confirmed (3 readings)',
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

  const questions: UIQuestion[] = (data.questions || []).map((q: any) => ({
    key: q.targetId,
    title: q.text,
    q: q.text,
    opts: (q.options || []).map((o: any) => `${o.key}) ${o.text}`),
  }));

  const briefLines: UIBriefLine[] = [];
  for (const sec of (data.brief?.sections || [])) {
    for (const ln of sec.lines || []) {
      briefLines.push({
        title: sec.title,
        value: ln.text,
        tag: String(ln.provenance || 'template').toUpperCase(),
      });
    }
  }

  const next: BriefReadyState = {
    raw: rawText,
    items,
    briefLines,
    questions,
    alarms,
    apiMode: `BACKEND: ${data.mode}${data.fallbackReason ? ' (' + data.fallbackReason + ')' : ''}`,
  };
  saveState(next);
  return next;
}
