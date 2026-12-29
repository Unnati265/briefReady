'use client';

import { useState } from 'react';
import { Bot, Sparkles, ArrowRight, RotateCcw } from 'lucide-react';

interface DifficultClientSimulatorProps {
  onInjectMessage: (fullText: string, waveNumber: number) => void;
  onJumpScopeRadar?: () => void;
}

const CLIENT_WAVES = [
  {
    wave: 1,
    label: 'Wave 1: Vague Kickoff',
    badge: 'VAGUE',
    message:
      'Hey! Need a super simple 1-page website for my clothing brand, maybe like zara.com. Tight budget, need it quick!',
    summary: 'Triggers vague style + tight budget + 1-page expectation.',
  },
  {
    wave: 2,
    label: 'Wave 2: Hidden Contradictions',
    badge: 'CONFLICT',
    message:
      'Oh also customers need login accounts, shopping cart, online payments, order tracking, and an admin panel. Can we launch by Friday?',
    summary: 'Triggers Contradiction Detector (1-page & Friday vs full e-commerce).',
  },
  {
    wave: 3,
    label: 'Wave 3: Post-Freeze Scope Creep',
    badge: 'SCOPE CREEP',
    message:
      'Wait one more thing—can you also add an AI WhatsApp chatbot and iOS mobile app? Should be easy right?',
    summary: 'Simulates new out-of-scope asks to test Scope Radar & Polite Pushback.',
  },
] as const;

export function DifficultClientSimulator({
  onInjectMessage,
  onJumpScopeRadar,
}: DifficultClientSimulatorProps) {
  const [open, setOpen] = useState(false);
  const [activeWave, setActiveWave] = useState(0);

  function triggerWave(waveIdx: number) {
    const combined = CLIENT_WAVES.slice(0, waveIdx + 1)
      .map((w) => w.message)
      .join('\n\n');
    setActiveWave(waveIdx + 1);
    onInjectMessage(combined, waveIdx + 1);
  }

  return (
    <div
      style={{
        marginTop: 12,
        border: '1px solid rgba(251, 191, 36, 0.35)',
        background: 'rgba(251, 191, 36, 0.05)',
        padding: '10px 12px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Bot size={15} style={{ color: 'var(--amber)' }} />
          <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--amber)', letterSpacing: '0.08em' }}>
            AI DIFFICULT CLIENT SIMULATOR
          </span>
          {activeWave > 0 && (
            <span className="badge b-unc" style={{ fontSize: 9 }}>
              WAVE {activeWave}/3 LIVE
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {activeWave > 0 && (
            <button
              type="button"
              className="btn-line"
              style={{ padding: '4px 8px', fontSize: 9.5 }}
              onClick={() => {
                setActiveWave(0);
                onInjectMessage('', 0);
              }}
            >
              <RotateCcw size={10} /> RESET
            </button>
          )}
          <button
            type="button"
            className="btn-line"
            style={{ padding: '4px 10px', fontSize: 10 }}
            onClick={() => setOpen((o) => !o)}
          >
            <Sparkles size={11} style={{ color: 'var(--amber)' }} />
            {open ? 'HIDE SIMULATOR' : 'LIVE DEMO MODE'}
          </button>
        </div>
      </div>

      {open && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
            Fire realistic client messages in sequence to demo gap detection, contradiction alerts, and scope-creep protection live:
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8 }}>
            {CLIENT_WAVES.map((w, idx) => {
              const isDone = activeWave >= w.wave;
              return (
                <button
                  key={w.wave}
                  type="button"
                  onClick={() => triggerWave(idx)}
                  style={{
                    textAlign: 'left',
                    padding: '9px 10px',
                    border: isDone ? '1px solid var(--amber)' : '1px solid var(--line)',
                    background: isDone ? 'rgba(251, 191, 36, 0.12)' : 'rgba(0,0,0,0.28)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text)' }}>
                      {w.label}
                    </span>
                    <span className="badge b-unc" style={{ fontSize: 8.5 }}>
                      {w.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', lineHeight: 1.35 }}>{w.summary}</div>
                </button>
              );
            })}
          </div>

          {activeWave >= 3 && onJumpScopeRadar && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-solid"
                style={{ padding: '7px 12px', fontSize: 10.5 }}
                onClick={onJumpScopeRadar}
              >
                TEST IN SCOPE RADAR (/final) <ArrowRight size={12} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
