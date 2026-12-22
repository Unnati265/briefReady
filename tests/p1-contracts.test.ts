import { describe, expect, it } from 'vitest';
import {
  AnalyzeRequestSchema,
  AnalyzeResponseSchema,
  ClientBriefSchema,
  renderBriefText,
} from '@/lib/briefready';
import { POST, GET } from '@/app/api/analyze/route';
import { GET as healthGET } from '@/app/api/health/route';

describe('P1 contracts and temporary fixture route', () => {
  it('validates AnalyzeRequestSchema strictly', () => {
    expect(AnalyzeRequestSchema.safeParse({ message: 'hello' }).success).toBe(true);
    expect(AnalyzeRequestSchema.safeParse({ message: 'hello', extra: 1 }).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({}).success).toBe(false);
  });

  it('returns 200 and schema-valid fixture with exact UTF-16 offsets for canonical prompt', async () => {
    const input = 'Build a modern website quickly.';
    const req = new Request('http://localhost/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: input }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    const parsed = AnalyzeResponseSchema.parse(json);

    for (const item of parsed.confirmed) {
      expect(input.slice(item.evidence.start, item.evidence.end)).toBe(item.evidence.quote);
    }
    for (const item of parsed.unclear) {
      expect(input.slice(item.evidence.start, item.evidence.end)).toBe(item.evidence.quote);
    }
  });

  it('returns 400 on malformed JSON, empty message, or wrong shape', async () => {
    const badJson = await POST(
      new Request('http://localhost/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{not json',
      })
    );
    expect(badJson.status).toBe(400);

    const emptyMsg = await POST(
      new Request('http://localhost/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '   \n\t ' }),
      })
    );
    expect(emptyMsg.status).toBe(400);

    const wrongShape = await POST(
      new Request('http://localhost/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'hello' }),
      })
    );
    expect(wrongShape.status).toBe(400);
  });

  it('returns 413 on over-long input and 405 on GET', async () => {
    const tooLong = await POST(
      new Request('http://localhost/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'a'.repeat(5001) }),
      })
    );
    expect(tooLong.status).toBe(413);

    const getRes = await GET();
    expect(getRes.status).toBe(405);

    const healthRes = await healthGET();
    expect(healthRes.status).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).toBe('ok');
    expect(healthJson.service).toBe('briefready-backend');
  });

  it('supports user_edited provenance in ClientBriefSchema and renderBriefText', () => {
    const editedBrief = ClientBriefSchema.parse({
      sections: [
        {
          id: 'sec-1',
          title: 'Confirmed requirements',
          lines: [
            {
              id: 'l-1',
              text: 'Deliverable: 5-page marketing website',
              provenance: 'user_edited',
              sourceIds: ['conf-1'],
            },
            {
              id: 'l-2',
              text: 'Budget: To be confirmed',
              provenance: 'to_be_confirmed',
              sourceIds: ['miss-4'],
            },
          ],
        },
      ],
    });

    const rendered = renderBriefText(editedBrief);
    expect(rendered).toContain('Deliverable: 5-page marketing website');
    expect(rendered).toContain('To be confirmed');
  });
});
