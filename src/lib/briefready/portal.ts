import type { UIQuestion } from './clientStore';

export interface PortalPayload {
  v: 1;
  sid?: string;
  projectTitle: string;
  rawPreview: string;
  questions: Array<{
    key: string;
    title: string;
    q: string;
    opts: string[];
  }>;
}

export interface PortalReplyBundle {
  v: 1;
  answers: Record<number, { letter?: string; text: string }>;
  note?: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const bin = atob(norm + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/** Deterministic FNV-1a 32-bit integrity tag to catch accidental truncation or edits. */
function fnv1aTag(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(6, '0');
}

export function encodePortalPayload(
  rawText: string,
  questions: UIQuestion[],
  projectTitle = 'Project Brief Clarification',
  sid?: string
): string {
  const payload: PortalPayload = {
    v: 1,
    ...(sid ? { sid } : {}),
    projectTitle,
    rawPreview: rawText.slice(0, 260),
    questions: questions.map((q, idx) => ({
      key: q.key || `q-${idx}`,
      title: q.title,
      q: q.q,
      opts: q.opts,
    })),
  };
  const body = toBase64Url(JSON.stringify(payload));
  const sig = fnv1aTag(body);
  return `${body}.${sig}`;
}

export function decodePortalPayload(token: string): PortalPayload | null {
  const trimmed = token.trim();
  const dot = trimmed.lastIndexOf('.');
  if (dot <= 0) return null;
  const body = trimmed.slice(0, dot);
  const sig = trimmed.slice(dot + 1);
  if (fnv1aTag(body) !== sig) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(body)) as PortalPayload;
    if (parsed?.v !== 1 || !Array.isArray(parsed.questions)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function encodeReplyCode(bundle: PortalReplyBundle): string {
  const body = toBase64Url(JSON.stringify(bundle));
  const sig = fnv1aTag(body);
  return `BR3:${body}.${sig}`;
}

export function decodeReplyCode(input: string): PortalReplyBundle | null {
  const match = input.match(/BR3:([A-Za-z0-9_-]+\.[a-z0-9]+)/);
  if (!match) return null;
  const token = match[1];
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (fnv1aTag(body) !== sig) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(body)) as PortalReplyBundle;
    if (parsed?.v !== 1 || typeof parsed.answers !== 'object' || parsed.answers === null) return null;
    return parsed;
  } catch {
    return null;
  }
}
