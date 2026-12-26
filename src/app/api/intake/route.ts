import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';
import { getServerGeminiConfig } from '@/lib/briefready/config';

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (safe under Vercel 4.5 MB limit)
const ALLOWED_MIME_PREFIXES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/opus',
  'audio/aac',
  'audio/webm',
  'audio/mp4',
  'audio/x-m4a',
];

const EXT_MIME_MAP: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  aac: 'audio/aac',
  webm: 'audio/webm',
  m4a: 'audio/mp4',
};

function resolveMimeType(file: File): string {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (raw === 'video/webm') return 'audio/webm';
  if (raw && raw !== 'application/octet-stream') return raw;
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  return EXT_MIME_MAP[ext] || raw;
}

export async function POST(request: Request) {
  const { apiKey, model } = getServerGeminiConfig();
  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'NO_API_KEY',
        message: 'Screenshot OCR & voice-note transcription require GEMINI_API_KEY on the server.',
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'INVALID_FORM', message: 'Expected multipart/form-data with a file.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: 'MISSING_FILE', message: 'No image or audio file provided.' }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: 'FILE_SIZE_INVALID', message: 'File must be between 1 byte and 4 MB.' },
      { status: 413 }
    );
  }

  const mimeType = resolveMimeType(file);
  if (!ALLOWED_MIME_PREFIXES.some((p) => mimeType.startsWith(p))) {
    return NextResponse.json(
      { error: 'UNSUPPORTED_TYPE', message: `Unsupported file type "${mimeType || 'unknown'}". Upload PNG/JPG/WEBP or MP3/WAV/M4A/OGG/OPUS/WEBM.` },
      { status: 400 }
    );
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const isAudio = mimeType.startsWith('audio/');

    const ai = new GoogleGenAI({ apiKey });
    const prompt = isAudio
      ? 'Transcribe this client voice note verbatim into plain text. Preserve Hinglish/English wording exactly as spoken. Do NOT summarize, invent details, or add commentary—return ONLY the transcript.'
      : 'Extract the client project request text from this chat/email screenshot verbatim. Preserve exact wording, numbers, and Hinglish/English phrasing. Do NOT summarize, invent details, or add commentary—return ONLY the extracted message text.';

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            { inlineData: { data: base64, mimeType } },
          ],
        },
      ],
      config: {
        temperature: 0,
        maxOutputTokens: 512,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const text = (response.text || '').trim();
    if (!text) {
      return NextResponse.json(
        { error: 'EMPTY_TRANSCRIPT', message: 'No readable project request text was detected in the file.' },
        { status: 422 }
      );
    }

    return NextResponse.json({
      text,
      sourceType: isAudio ? 'voice_note' : 'screenshot_ocr',
      model,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Multimodal extraction failed';
    return NextResponse.json({ error: 'INTAKE_FAILED', message: msg }, { status: 502 });
  }
}
