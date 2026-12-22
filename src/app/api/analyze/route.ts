import { NextResponse } from 'next/server';
import { MAX_INPUT_CHARS } from '@/lib/briefready/config';
import { analyzeRequest } from '@/lib/briefready/pipeline';
import { AnalyzeRequestSchema, type ApiError } from '@/lib/briefready/schemas';

export const runtime = 'nodejs';

function jsonError(status: number, code: string, message: string) {
  const body: ApiError = { error: { code, message } };
  return NextResponse.json(body, { status });
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(400, 'INVALID_JSON', 'Request body must be valid JSON.');
  }

  const parsed = AnalyzeRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      400,
      'INVALID_REQUEST',
      'Request body must be an object with only a string "message" field.'
    );
  }

  // Keep raw message untouched for exact UTF-16 offsets; trim only to check emptiness.
  const { message } = parsed.data;
  if (message.trim().length === 0) {
    return jsonError(400, 'EMPTY_MESSAGE', 'Message must not be empty.');
  }

  if (message.length > MAX_INPUT_CHARS) {
    return jsonError(
      413,
      'MESSAGE_TOO_LONG',
      `Message exceeds maximum length of ${MAX_INPUT_CHARS} characters.`
    );
  }

  try {
    const result = await analyzeRequest(message);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return jsonError(500, 'INTERNAL_ERROR', 'Unable to analyze request.');
  }
}

function methodNotAllowed() {
  return NextResponse.json(
    {
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Only POST is supported on /api/analyze.',
      },
    } satisfies ApiError,
    {
      status: 405,
      headers: { Allow: 'POST' },
    }
  );
}

export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
export const HEAD = methodNotAllowed;
