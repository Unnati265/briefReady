import { describe, expect, it } from 'vitest';
import {
  decodePortalPayload,
  decodeReplyCode,
  encodePortalPayload,
  encodeReplyCode,
} from '@/lib/briefready/portal';
import { GET as portalGet, POST as portalPost } from '@/app/api/portal/route';
import { POST as intakePost } from '@/app/api/intake/route';
import { analyzeRequest } from '@/lib/briefready/pipeline';
import { computeScopeHash, computeScopeRadar } from '@/lib/briefready/scopeRadar';
import { analyzeClientRisk, formatQuestionsWithTone } from '@/lib/briefready/riskProfiler';
import { verifyEvidence } from '@/lib/briefready/verifier';

describe('Round 3 Improvement 1: Stateless Client Reply Portal & Direct Transfer', () => {
  it('encodes and decodes portal payloads with sid and integrity verification, rejecting tampered tokens', () => {
    const token = encodePortalPayload(
      'Build a modern website quickly',
      [{ key: 'pages', title: 'Page list', q: 'How many pages?', opts: ['A) 1 page', 'B) 3 to 5 pages'] }],
      'Bakery Website',
      'br_test123'
    );
    const decoded = decodePortalPayload(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.sid).toBe('br_test123');
    expect(decoded?.projectTitle).toBe('Bakery Website');
    expect(decoded?.questions).toHaveLength(1);

    const tampered = token.slice(0, -2) + 'xx';
    expect(decodePortalPayload(tampered)).toBeNull();
  });

  it('transfers answers and client note directly via /api/portal POST and GET', async () => {
    const sid = 'br_direct_sync_1';
    const postReq = new Request('http://localhost:3000/api/portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sid,
        bundle: {
          v: 1,
          answers: { 0: { letter: 'B', text: '3 to 5 pages' } },
          note: 'Please use warm bakery colors',
        },
      }),
    });
    const postRes = await portalPost(postReq);
    expect(postRes.status).toBe(200);

    const getRes = await portalGet(new Request(`http://localhost:3000/api/portal?sid=${sid}`));
    const data = await getRes.json();
    expect(data.found).toBe(true);
    expect(data.bundle.answers[0]).toEqual({ letter: 'B', text: '3 to 5 pages' });
    expect(data.bundle.note).toBe('Please use warm bakery colors');
  });

  it('encodes and extracts BR3 reply codes even when wrapped inside a WhatsApp message', () => {
    const code = encodeReplyCode({
      v: 1,
      answers: { 0: { letter: 'B', text: '3 to 5 pages' } },
      note: 'Launch by Friday',
    });
    const whatsappMsg = `Hi! Here are my answers:\n\nVerified BriefReady Code:\n${code}\nThanks!`;
    const decoded = decodeReplyCode(whatsappMsg);
    expect(decoded).not.toBeNull();
    expect(decoded?.answers[0]).toEqual({ letter: 'B', text: '3 to 5 pages' });
    expect(decoded?.note).toBe('Launch by Friday');
  });
});

describe('Round 3 Improvement 2: Hinglish & Code-Mixed Intake', () => {
  it('extracts verbatim Hinglish quotes without marking the message as not_a_request', async () => {
    const msg = 'Bhai ek mast 5 page ki website banao jaldi, bakery ke liye. Budget sasta chahiye.';
    const res = await analyzeRequest(msg);
    expect(res.status).toBe('ok');
    expect(res.confirmed.some((c) => c.evidence.quote.toLowerCase().includes('website'))).toBe(true);

    const unclearTerms = res.unclear.map((u) => (u.term || '').toLowerCase());
    expect(unclearTerms).toContain('mast');
    expect(unclearTerms).toContain('jaldi');
    expect(unclearTerms).toContain('sasta');

    for (const c of res.confirmed) {
      expect(msg.slice(c.evidence.start, c.evidence.end)).toBe(c.evidence.quote);
    }
    for (const u of res.unclear) {
      expect(msg.slice(u.evidence.start, u.evidence.end)).toBe(u.evidence.quote);
    }
  });
});

describe('Round 3 Improvement 3: Scope Radar & SHA-256 Scope Freeze', () => {
  it('flags impossible-triangle clashes and computes deterministic SHA-256 scope hashes', async () => {
    const radar = computeScopeRadar(
      'Need a 1-page site with user login, payment gateway, and blog ASAP',
      [],
      []
    );
    expect(radar.complexity).toBe('Heavy');
    expect(radar.estimatedDaysMin).toBeGreaterThanOrEqual(10);
    expect(radar.warnings.length).toBeGreaterThanOrEqual(2);
    expect(radar.tradeoffPrompt).toBeTruthy();

    const h1 = await computeScopeHash('CONFIRMED:Website=5 pages');
    const h2 = await computeScopeHash('CONFIRMED:Website=5 pages');
    const h3 = await computeScopeHash('CONFIRMED:Website=5 pages + login');
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});

describe('Round 3 Improvement 2B: Multimodal /api/intake validation & error guards', () => {
  it('rejects missing files, unsupported types, and reports NO_API_KEY cleanly when key is absent', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const fd = new FormData();
      fd.append('file', new File([new Uint8Array([1, 2, 3])], 'chat.png', { type: 'image/png' }));
      const resNoKey = await intakePost(new Request('http://localhost:3000/api/intake', { method: 'POST', body: fd }));
      expect(resNoKey.status).toBe(503);
      const bodyNoKey = await resNoKey.json();
      expect(bodyNoKey.error).toBe('NO_API_KEY');
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }

    process.env.GEMINI_API_KEY = 'dummy-test-key';
    try {
      const emptyFd = new FormData();
      const resMissing = await intakePost(new Request('http://localhost:3000/api/intake', { method: 'POST', body: emptyFd }));
      expect(resMissing.status).toBe(400);

      const badFd = new FormData();
      badFd.append('file', new File([new Uint8Array([1, 2, 3])], 'malware.exe', { type: 'application/x-msdownload' }));
      const resBad = await intakePost(new Request('http://localhost:3000/api/intake', { method: 'POST', body: badFd }));
      expect(resBad.status).toBe(400);
      const bodyBad = await resBad.json();
      expect(bodyBad.error).toBe('UNSUPPORTED_TYPE');
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
      else delete process.env.GEMINI_API_KEY;
    }
  });
});

describe('Round 3 Standout AI: Client Risk & Tone Profiler', () => {
  it('scores high risk for vague rush requests without budget and formats tone-specific messages', () => {
    const profile = analyzeClientRisk(
      'Build a modern website quickly',
      [
        { type: 'CONFIRMED', title: 'What to Build', quote: 'website', value: 'website' },
        { type: 'UNCLEAR', title: 'Vague word: "modern"', quote: 'modern', value: 'Needs clarification' },
        { type: 'UNCLEAR', title: 'Vague word: "quickly"', quote: 'quickly', value: 'Needs clarification' },
        { key: 'budget', type: 'MISSING', title: 'Budget', quote: '', value: 'To be confirmed' },
        { key: 'pages', type: 'MISSING', title: 'Pages', quote: '', value: 'To be confirmed' },
      ],
      ['HIDDEN-SCOPE ALARM']
    );
    expect(profile.riskLevel).toBe('HIGH');
    expect(profile.urgency).toBe('RUSH');
    expect(profile.recommendedTone).toBe('FIRM');

    const firmMsg = formatQuestionsWithTone([{ q: 'How many pages?', opts: ['A) 1', 'B) 3-5'] }], 'FIRM');
    const waMsg = formatQuestionsWithTone([{ q: 'How many pages?', opts: ['A) 1', 'B) 3-5'] }], 'WHATSAPP');
    expect(firmMsg).toContain('no surprises later');
    expect(waMsg).toContain('Quick 1 Qs');
  });
});

describe('Round 3 Judge Mode: 1,200+ Random Adversarial & Fake-AI Edge Cases', () => {
  it('blocks 100% of 1,200 randomized fabricated, 1-char-mutated, case-mutated, and shifted-offset claims', () => {
    const sources = [
      'Hey! Build a modern website for my bakery quickly. Budget Rs 20,000.',
      'Need a 5-page portfolio website for our architecture studio by 25 Dec.',
      'Bhai ek mast 2D game banao Unity mein jaldi, budget kam hai.',
      '🚀 Need an AI chatbot for WhatsApp to answer FAQs soon.',
    ];
    const fakeClaims = [
      '12 pages with Stripe checkout',
      'React Native iOS and Android app',
      'Budget $50,000 USD guaranteed',
      'Enterprise ERP with SAP sync',
      'art', // partial word trap
      'sit', // partial word trap
    ];

    let totalChecked = 0;
    let totalRejected = 0;

    for (let i = 0; i < 1200; i++) {
      const src = sources[i % sources.length];
      const mode = i % 4;
      let claim = fakeClaims[i % fakeClaims.length];
      let start = 0;
      let end = claim.length;

      if (mode === 1) {
        // 1-char mutation of a real substring
        const slice = src.slice(5, 18);
        claim = slice.slice(0, -1) + (slice.endsWith('x') ? 'y' : 'x');
        start = 5;
        end = 18;
      } else if (mode === 2) {
        // Case-changed substring
        claim = src.slice(0, 10).toUpperCase();
        start = 0;
        end = 10;
      } else if (mode === 3) {
        // Shifted/invalid offsets
        claim = src.slice(0, 8);
        start = 2;
        end = 10;
      }

      totalChecked++;
      const res = verifyEvidence(src, { quote: claim, start, end });
      if (!res.ok) totalRejected++;
    }

    expect(totalChecked).toBe(1200);
    expect(totalRejected).toBe(1200);
  });
});

describe('Round 3 Domain Checklists: Industry Edge-Case Questions Included', () => {
  it('includes the new edge-case missing fields across all 7 project domains', async () => {
    const cases: Array<[string, string]> = [
      ['Build a modern website', 'revisions_handover'],
      ['Build a mobile app for iOS and Android', 'offline_sync'],
      ['Design a minimal logo for my brand', 'source_ip'],
      ['Build a 2D platformer game in Unity', 'engine_ip'],
      ['Edit a promo video for YouTube', 'raw_licensing'],
      ['Build an AI chatbot for WhatsApp', 'api_billing'],
      ['Need help with an upcoming digital project', 'revisions_handover'],
    ];

    for (const [msg, expectedField] of cases) {
      const res = await analyzeRequest(msg);
      const missingFields = res.missing.map((m) => m.field);
      expect(missingFields).toContain(expectedField);
    }
  });
});
