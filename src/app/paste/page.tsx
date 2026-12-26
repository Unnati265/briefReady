'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import {
  analyzeInstantPreview,
  analyzeViaBackend,
  loadState,
  maskPIIPreview,
  PRESETS,
  type BriefReadyState,
} from '@/lib/briefready/clientStore';

export default function PastePage() {
  const router = useRouter();
  const [st, setSt] = useState<BriefReadyState>(() => loadState());
  const [running, setRunning] = useState(false);
  const [intakeStatus, setIntakeStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const reqSeq = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const cur = loadState();
    setSt(cur);
    if (cur.raw && cur.items.length === 0) {
      analyzeViaBackend(cur.raw).then(setSt).catch(() => {});
    }
  }, []);

  function handleTextChange(val: string, immediateAi = false) {
    const id = ++reqSeq.current;
    // 1. Instant synchronous local update (<1ms) so Readiness jumps as you type
    const instant = analyzeInstantPreview(val);
    setSt(instant);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    const runAi = async () => {
      try {
        const next = await analyzeViaBackend(val);
        if (reqSeq.current === id) setSt(next);
      } catch {}
    };

    if (immediateAi) {
      runAi();
    } else {
      debounceRef.current = setTimeout(runAi, 350);
    }
  }

  async function handleRunVerify() {
    setRunning(true);
    try {
      const next = await analyzeViaBackend(st.raw);
      setSt(next);
      router.push('/verify');
    } finally {
      setRunning(false);
    }
  }

  async function handleMediaUpload(file: File | undefined) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setIntakeStatus({ ok: false, msg: 'File is over 4 MB. Please upload a screenshot or voice note under 4 MB.' });
      return;
    }
    setUploading(true);
    setIntakeStatus(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/intake', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({} as Record<string, string>));
      if (!res.ok) {
        setIntakeStatus({
          ok: false,
          msg: data.message || (res.status === 413 ? 'File too large (max 4 MB).' : 'Could not extract text from file.'),
        });
        return;
      }
      setIntakeStatus({
        ok: true,
        msg: `${data.sourceType === 'voice_note' ? 'VOICE TRANSCRIPT' : 'SCREENSHOT OCR'} LOCKED AS SOURCE — VERIFYING QUOTES...`,
      });
      await handleTextChange(data.text);
    } catch {
      setIntakeStatus({ ok: false, msg: 'Network error while uploading media.' });
    } finally {
      setUploading(false);
    }
  }

  const masked = maskPIIPreview(st.raw);
  const parts = masked.split(/(\[(?:EMAIL|PHONE|ID)_MASKED\])/g);

  return (
    <BriefReadyShell state={st} onStateChange={setSt} nextHref="/verify" nextLabel="NEXT: VERIFY & TRACE →">
      <div className="grid-2">
        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">STEP 01 // CLIENT MESSAGE</div>
              <div className="pane-title">Paste Client WhatsApp or Email Request</div>
            </div>
            <span className="mono" style={{ fontSize: 10, color: 'var(--green)' }}>
              PRIVATE // NO SIGN-UP
            </span>
          </div>

          <textarea
            className="code-input"
            value={st.raw}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="Paste any messy client message here..."
          />

          <div className="preset-strip">
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[0], true)}>
              01: Vague Bakery
            </button>
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[1], true)}>
              02: Scope Creep
            </button>
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[2], true)}>
              03: Detailed Studio
            </button>
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[3], true)}>
              04: 2D Game
            </button>
            <button className="preset-chip" type="button" onClick={() => handleTextChange(PRESETS[4], true)}>
              05: AI Chatbot
            </button>
            <button
              className="preset-chip"
              type="button"
              onClick={() =>
                handleTextChange(
                  'Bhai ek mast 5 page ki website banao jaldi, bakery ke liye. Budget sasta chahiye.',
                  true
                )
              }
            >
              06: Hinglish Chat
            </button>
          </div>

          {/* Multimodal Intake: Screenshot OCR & Voice Note */}
          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              border: '1px dashed var(--line)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
              MULTIMODAL INTAKE // SCREENSHOT OCR OR VOICE NOTE
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                ref={imgInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => handleMediaUpload(e.target.files?.[0])}
              />
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm,audio/mp4"
                style={{ display: 'none' }}
                onChange={(e) => handleMediaUpload(e.target.files?.[0])}
              />
              <button
                className="btn-line"
                type="button"
                disabled={uploading}
                onClick={() => imgInputRef.current?.click()}
              >
                {uploading ? 'READING...' : 'UPLOAD SCREENSHOT'}
              </button>
              <button
                className="btn-line"
                type="button"
                disabled={uploading}
                onClick={() => audioInputRef.current?.click()}
              >
                {uploading ? 'READING...' : 'UPLOAD VOICE NOTE'}
              </button>
            </div>
          </div>

          {intakeStatus && (
            <div
              className="mono"
              style={{
                marginTop: 8,
                fontSize: 11,
                color: intakeStatus.ok ? 'var(--green)' : 'var(--amber)',
              }}
            >
              {intakeStatus.msg}
            </div>
          )}

          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn-solid" type="button" onClick={handleRunVerify} disabled={running}>
              {running ? 'VERIFYING...' : 'RUN VERIFIER GATE →'}
            </button>
          </div>
        </div>

        <div className="pane">
          <div className="pane-hdr">
            <div>
              <div className="pane-kicker">PRIVACY CHECK</div>
              <div className="pane-title">Personal Info Masked Automatically</div>
            </div>
            <span className="mono" style={{ fontSize: 10, color: 'var(--amber)' }}>
              AUTO-MASKED
            </span>
          </div>

          <div className="pii-terminal">
            {st.raw ? (
              parts.map((p, i) =>
                /^\[(?:EMAIL|PHONE|ID)_MASKED\]$/.test(p) ? (
                  <span key={i} className="pii-tag">
                    {p}
                  </span>
                ) : (
                  <span key={i}>{p}</span>
                )
              )
            ) : (
              <span style={{ color: 'var(--muted)' }}>Awaiting input...</span>
            )}
          </div>

          <div className="legend-grid">
            <div className="leg-card">
              <span className="badge b-conf">CONFIRMED</span>
              <p>Exact substring verified word-for-word in source.</p>
            </div>
            <div className="leg-card">
              <span className="badge b-unc">UNCLEAR</span>
              <p>Vague term; 3 concrete readings offered, never assumed.</p>
            </div>
            <div className="leg-card">
              <span className="badge b-miss">MISSING</span>
              <p>Marked &quot;To be confirmed&quot; and ranked into A/B/C questions.</p>
            </div>
          </div>
        </div>
      </div>
    </BriefReadyShell>
  );
}
