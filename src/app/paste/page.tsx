'use client';

import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import { FileAudio, ImagePlus, Link2, Mic, Square, Upload } from 'lucide-react';
import { BriefReadyShell } from '@/components/BriefReadyShell';
import { DifficultClientSimulator } from '@/components/DifficultClientSimulator';
import {
  analyzeInstantPreview,
  analyzeViaBackend,
  EMPTY_STATE,
  loadState,
  maskPIIPreview,
  PRESETS,
  saveState,
  type BriefReadyState,
} from '@/lib/briefready/clientStore';
import type { DeconstructUrlResponse } from '@/app/api/deconstruct-url/route';

export default function PastePage() {
  const router = useRouter();
  const [st, setSt] = useState<BriefReadyState>(EMPTY_STATE);
  const [running, setRunning] = useState(false);
  const [intakeStatus, setIntakeStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [activeIntake, setActiveIntake] = useState<'screenshot' | 'voice_upload' | 'voice_record' | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [dragTarget, setDragTarget] = useState<'screenshot' | 'voice_upload' | null>(null);
  const [refUrlInput, setRefUrlInput] = useState('');
  const [deconstructing, setDeconstructing] = useState(false);
  const [deconstructed, setDeconstructed] = useState<DeconstructUrlResponse | null>(null);
  const [selectedRefFeatures, setSelectedRefFeatures] = useState<Record<string, boolean>>({});
  const reqSeq = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const cur = loadState();
    setSt(cur);
    if (cur.referenceWebsites) setRefUrlInput(cur.referenceWebsites);
    if (cur.raw && cur.items.length === 0) {
      analyzeViaBackend(cur.raw).then(setSt).catch(() => {});
    }
  }, []);

  async function handleDeconstructUrl() {
    const target = refUrlInput.trim();
    if (!target) return;
    setDeconstructing(true);
    try {
      const res = await fetch('/api/deconstruct-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIntakeStatus({ ok: false, msg: data?.error || 'Could not analyze reference URL.' });
        return;
      }
      setDeconstructed(data as DeconstructUrlResponse);
      const defaults: Record<string, boolean> = {};
      (data.features || []).forEach((f: { id: string }) => {
        defaults[f.id] = true;
      });
      setSelectedRefFeatures(defaults);
      setIntakeStatus({
        ok: true,
        msg: `DECONSTRUCTED ${data.domain.toUpperCase()} (${data.features.length} UX PATTERNS EXTRACTED)`,
      });
    } catch {
      setIntakeStatus({ ok: false, msg: 'Reference URL analyzer unreachable.' });
    } finally {
      setDeconstructing(false);
    }
  }

  function applyDeconstructedFeatures() {
    if (!deconstructed) return;
    const chosen = deconstructed.features.filter((f) => selectedRefFeatures[f.id]);
    if (chosen.length === 0) return;
    const additions = chosen.map((f) => f.label).join(', ');
    const line = `Reference site ${deconstructed.domain}: include ${additions}.`;
    const nextRaw = st.raw.trim() ? `${st.raw.trim()}\n${line}` : line;
    const nextRefs = st.referenceWebsites?.includes(deconstructed.url)
      ? st.referenceWebsites
      : [st.referenceWebsites?.trim(), deconstructed.url].filter(Boolean).join(', ');
    const updated = { ...analyzeInstantPreview(nextRaw), referenceWebsites: nextRefs };
    saveState(updated);
    setSt(updated);
    handleTextChange(nextRaw, true);
    setIntakeStatus({ ok: true, msg: `ADDED ${chosen.length} VERIFIED PATTERNS FROM ${deconstructed.domain.toUpperCase()}` });
  }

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

  async function handleMediaUpload(
    file: File | undefined,
    sourceKind: 'screenshot' | 'voice_upload' | 'voice_record'
  ) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setIntakeStatus({ ok: false, msg: 'File is over 4 MB. Please upload a screenshot or voice note under 4 MB.' });
      return;
    }
    setActiveIntake(sourceKind);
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
      handleTextChange(data.text, true);
    } catch {
      setIntakeStatus({ ok: false, msg: 'Network error while uploading media.' });
    } finally {
      setActiveIntake(null);
    }
  }

  function handleDropMedia(e: DragEvent<HTMLDivElement>, target: 'screenshot' | 'voice_upload') {
    e.preventDefault();
    e.stopPropagation();
    setDragTarget(null);
    if (activeIntake !== null || recording) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const name = file.name.toLowerCase();
    const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/.test(name);
    const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|opus|aac|webm)$/.test(name);
    if (target === 'screenshot' && isAudio && !isImage) {
      handleMediaUpload(file, 'voice_upload');
      return;
    }
    if (target === 'voice_upload' && isImage && !isAudio) {
      handleMediaUpload(file, 'screenshot');
      return;
    }
    handleMediaUpload(file, target);
  }

  async function toggleVoiceRecording() {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setIntakeStatus({ ok: false, msg: 'Live microphone recording is not supported in this browser.' });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferred = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
        .find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = preferred
        ? new MediaRecorder(stream, { mimeType: preferred, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recTimerRef.current) clearInterval(recTimerRef.current);
        const rawType = (recorder.mimeType || preferred || 'audio/webm').split(';')[0].trim().toLowerCase();
        const cleanType = rawType === 'video/webm' ? 'audio/webm' : rawType;
        const ext = cleanType.includes('mp4') ? 'm4a' : cleanType.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(chunksRef.current, { type: cleanType });
        if (blob.size === 0) {
          setIntakeStatus({ ok: false, msg: 'No audio captured. Please speak for at least 1 second and check your mic.' });
          return;
        }
        const file = new File([blob], `live-voice-note.${ext}`, { type: cleanType });
        handleMediaUpload(file, 'voice_record');
      };
      recorderRef.current = recorder;
      setRecSeconds(0);
      setRecording(true);
      setIntakeStatus({ ok: true, msg: 'RECORDING VOICE NOTE — SPEAK NOW, THEN CLICK STOP REC...' });
      recTimerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
      recorder.start(250);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const msg =
        name === 'NotFoundError' || name === 'DevicesNotFoundError'
          ? 'No microphone detected on this device. Use UPLOAD VOICE NOTE instead.'
          : name === 'NotAllowedError' || name === 'PermissionDeniedError'
            ? 'Microphone permission denied. Allow mic access in browser site settings.'
            : `Could not start recording (${name || 'mic error'}). Use UPLOAD VOICE NOTE instead.`;
      setIntakeStatus({ ok: false, msg });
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

          <DifficultClientSimulator
            onInjectMessage={(msg, wave) => {
              handleTextChange(msg, true);
              if (wave > 0) {
                setIntakeStatus({
                  ok: true,
                  msg: `SIMULATOR WAVE ${wave}/3 INJECTED — CHECK READINESS & VERIFIER`,
                });
              } else {
                setIntakeStatus(null);
              }
            }}
            onJumpScopeRadar={() => router.push('/final')}
          />

          {/* Multimodal Intake: Drag & Drop Screenshot OCR, Voice Note & Live Record */}
          <div
            style={{
              marginTop: 12,
              padding: '12px',
              border: '1px dashed var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Upload size={12} />
              <span>MULTIMODAL INTAKE // DRAG &amp; DROP OR CLICK</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: 8 }}>
              <input
                ref={imgInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => handleMediaUpload(e.target.files?.[0], 'screenshot')}
              />
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/opus,audio/aac,audio/webm,audio/mp4"
                style={{ display: 'none' }}
                onChange={(e) => handleMediaUpload(e.target.files?.[0], 'voice_upload')}
              />

              {/* 1. Drag & Drop Screenshot */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (activeIntake === null && !recording) imgInputRef.current?.click();
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && activeIntake === null && !recording) {
                    e.preventDefault();
                    imgInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget('screenshot');
                }}
                onDragLeave={() => setDragTarget((prev) => (prev === 'screenshot' ? null : prev))}
                onDrop={(e) => handleDropMedia(e, 'screenshot')}
                style={{
                  border: dragTarget === 'screenshot' ? '1.5px dashed var(--green)' : '1px dashed var(--line-strong)',
                  background: dragTarget === 'screenshot' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(255,255,255,0.02)',
                  padding: '10px 10px',
                  cursor: activeIntake !== null || recording ? 'not-allowed' : 'pointer',
                  opacity: activeIntake !== null && activeIntake !== 'screenshot' ? 0.55 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  transition: 'border-color 0.15s ease, background 0.15s ease',
                }}
              >
                <ImagePlus size={18} style={{ color: 'var(--green)', flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div className="mono" style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--text)' }}>
                    {activeIntake === 'screenshot' ? 'READING...' : 'UPLOAD SCREENSHOT'}
                  </div>
                  <div className="mono" style={{ fontSize: 9, color: 'var(--muted)' }}>
                    Drop PNG/JPG or click
                  </div>
                </div>
              </div>

              {/* 2. Drag & Drop Voice Note */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (activeIntake === null && !recording) audioInputRef.current?.click();
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && activeIntake === null && !recording) {
                    e.preventDefault();
                    audioInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget('voice_upload');
                }}
                onDragLeave={() => setDragTarget((prev) => (prev === 'voice_upload' ? null : prev))}
                onDrop={(e) => handleDropMedia(e, 'voice_upload')}
                style={{
                  border: dragTarget === 'voice_upload' ? '1.5px dashed var(--green)' : '1px dashed var(--line-strong)',
                  background: dragTarget === 'voice_upload' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(255,255,255,0.02)',
                  padding: '10px 10px',
                  cursor: activeIntake !== null || recording ? 'not-allowed' : 'pointer',
                  opacity: activeIntake !== null && activeIntake !== 'voice_upload' ? 0.55 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  transition: 'border-color 0.15s ease, background 0.15s ease',
                }}
              >
                <FileAudio size={18} style={{ color: 'var(--green)', flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div className="mono" style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--text)' }}>
                    {activeIntake === 'voice_upload' ? 'READING...' : 'UPLOAD VOICE NOTE'}
                  </div>
                  <div className="mono" style={{ fontSize: 9, color: 'var(--muted)' }}>
                    Drop MP3/WAV/M4A
                  </div>
                </div>
              </div>

              {/* 3. Live Voice Record */}
              <button
                className={recording ? 'btn-solid' : 'btn-line'}
                type="button"
                disabled={activeIntake !== null}
                style={{
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  ...(recording ? { background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' } : {}),
                }}
                onClick={toggleVoiceRecording}
              >
                {recording ? <Square size={15} /> : <Mic size={16} style={{ color: 'var(--green)' }} />}
                <span>
                  {recording
                    ? `STOP REC (0:${String(recSeconds).padStart(2, '0')})`
                    : activeIntake === 'voice_record'
                      ? 'TRANSCRIBING...'
                      : 'RECORD VOICE'}
                </span>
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

          {/* Smart Reference-URL Deconstructor */}
          <div
            style={{
              marginTop: 12,
              padding: '12px',
              border: '1px solid var(--line)',
              background: 'rgba(16, 185, 129, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div className="mono" style={{ fontSize: 10, color: 'var(--green)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Link2 size={12} />
              <span>SMART REFERENCE-URL DECONSTRUCTOR</span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="brief-edit"
                style={{ flex: 1, minWidth: 200, fontSize: 12 }}
                value={refUrlInput}
                onChange={(e) => setRefUrlInput(e.target.value)}
                placeholder="Paste reference site (e.g. zara.com, stripe.com, airbnb.com)"
              />
              <button
                type="button"
                className="btn-line"
                onClick={handleDeconstructUrl}
                disabled={deconstructing || !refUrlInput.trim()}
              >
                {deconstructing ? 'ANALYZING URL...' : 'AI DECONSTRUCT URL'}
              </button>
            </div>
            {deconstructed && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                <div className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
                  {deconstructed.pageTitle} — Pick concrete patterns to add to brief:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 6 }}>
                  {deconstructed.features.map((f) => {
                    const checked = !!selectedRefFeatures[f.id];
                    return (
                      <label
                        key={f.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 8,
                          padding: '8px',
                          border: checked ? '1px solid var(--green)' : '1px solid var(--line)',
                          background: checked ? 'rgba(16, 185, 129, 0.1)' : 'rgba(0,0,0,0.2)',
                          cursor: 'pointer',
                          fontSize: 11.5,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedRefFeatures((prev) => ({ ...prev, [f.id]: e.target.checked }))
                          }
                        />
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--text)' }}>{f.label}</div>
                          <div style={{ fontSize: 10.5, color: 'var(--muted)' }}>{f.detail}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn-solid" style={{ padding: '7px 12px', fontSize: 10.5 }} onClick={applyDeconstructedFeatures}>
                    ADD SELECTED TO BRIEF
                  </button>
                </div>
              </div>
            )}
          </div>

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
