import { NextResponse } from 'next/server';
import type { PortalReplyBundle } from '@/lib/briefready/portal';

const TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_ENTRIES = 500;

interface StoredReply {
  bundle: PortalReplyBundle;
  updatedAt: number;
}

// Shared in-memory store across warm Node/serverless invocations
const globalForPortal = globalThis as unknown as {
  __briefreadyPortalStore?: Map<string, StoredReply>;
};
const memStore = globalForPortal.__briefreadyPortalStore ?? new Map<string, StoredReply>();
globalForPortal.__briefreadyPortalStore = memStore;

function getKvConfig(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

function isValidSid(sid: string): boolean {
  return /^[A-Za-z0-9_-]{6,64}$/.test(sid);
}

function pruneMemStore() {
  const now = Date.now();
  for (const [k, v] of memStore.entries()) {
    if (now - v.updatedAt > TTL_MS) memStore.delete(k);
  }
  while (memStore.size > MAX_ENTRIES) {
    const firstKey = memStore.keys().next().value;
    if (!firstKey) break;
    memStore.delete(firstKey);
  }
}

export async function POST(request: Request) {
  let body: { sid?: string; bundle?: PortalReplyBundle };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 });
  }

  const sid = String(body?.sid || '').trim();
  const bundle = body?.bundle;
  if (!isValidSid(sid) || !bundle || bundle.v !== 1 || typeof bundle.answers !== 'object' || bundle.answers === null) {
    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  }

  pruneMemStore();
  memStore.set(sid, { bundle, updatedAt: Date.now() });

  const kv = getKvConfig();
  let persisted = 'memory';
  if (kv) {
    try {
      const key = `briefready:portal:${sid}`;
      const res = await fetch(`${kv.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(JSON.stringify(bundle))}?EX=86400`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${kv.token}` },
      });
      if (res.ok) persisted = 'kv';
    } catch {
      // Keep memory fallback
    }
  }

  return NextResponse.json({ ok: true, sid, persisted });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sid = String(searchParams.get('sid') || '').trim();
  if (!isValidSid(sid)) {
    return NextResponse.json({ error: 'INVALID_SID' }, { status: 400 });
  }

  const kv = getKvConfig();
  if (kv) {
    try {
      const key = `briefready:portal:${sid}`;
      const res = await fetch(`${kv.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${kv.token}` },
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as { result?: string | null };
        if (data.result) {
          const parsed = JSON.parse(data.result) as PortalReplyBundle;
          return NextResponse.json({ found: true, bundle: parsed, source: 'kv' });
        }
      }
    } catch {
      // Fall back to memory store
    }
  }

  const mem = memStore.get(sid);
  if (mem && Date.now() - mem.updatedAt <= TTL_MS) {
    return NextResponse.json({ found: true, bundle: mem.bundle, source: 'memory' });
  }

  return NextResponse.json({ found: false });
}
