'use client';

import { useEffect, useState } from 'react';
import { DEMO_CONVERSATION_MESSAGE } from '../walkthroughData';

interface SceneProps {
  reducedMotion: boolean;
  replayKey: number;
}

const WAVE_HEIGHTS = [8, 16, 22, 12, 20, 14, 24, 10, 18, 14, 22, 9];

export function Scene01Input({ reducedMotion, replayKey }: SceneProps) {
  const [charCount, setCharCount] = useState(
    reducedMotion ? DEMO_CONVERSATION_MESSAGE.length : 0
  );
  const [phase, setPhase] = useState(reducedMotion ? 3 : 0);

  useEffect(() => {
    if (reducedMotion) {
      setCharCount(DEMO_CONVERSATION_MESSAGE.length);
      setPhase(3);
      return;
    }

    setCharCount(0);
    setPhase(1);

    const tAttach = window.setTimeout(() => setPhase(2), 900);
    const tVoice = window.setTimeout(() => setPhase(3), 1600);

    let current = 0;
    const interval = window.setInterval(() => {
      current += 4;
      if (current >= DEMO_CONVERSATION_MESSAGE.length) {
        setCharCount(DEMO_CONVERSATION_MESSAGE.length);
        window.clearInterval(interval);
      } else {
        setCharCount(current);
      }
    }, 28);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(tAttach);
      window.clearTimeout(tVoice);
    };
  }, [reducedMotion, replayKey]);

  const displayed = DEMO_CONVERSATION_MESSAGE.slice(0, charCount);
  const typingDone = charCount >= DEMO_CONVERSATION_MESSAGE.length;

  return (
    <div className="bw-scene bw-s1-wrap" aria-label="Scene 01 Input demonstration">
      <div className="bw-s1-chips">
        <div className={`bw-s1-chip ${phase >= 1 ? 'is-lit' : ''}`}>
          <span className="bw-s1-chip-dot" />
          <span>TEXT MESSAGE</span>
        </div>
        <div className={`bw-s1-chip ${phase >= 2 ? 'is-lit' : ''}`}>
          <span className="bw-s1-chip-dot" />
          <span>IMAGE / SCREENSHOT</span>
        </div>
        <div className={`bw-s1-chip ${phase >= 3 ? 'is-lit' : ''}`}>
          <span className="bw-s1-chip-dot" />
          <span>VOICE NOTE</span>
        </div>
      </div>

      <div className="bw-panel bw-s1-chat">
        <div className="bw-s1-chat-hdr">
          <span>CLIENT · CLOTHING BRAND (DEMO)</span>
          <span style={{ color: 'var(--bw-emerald-bright)' }}>
            {typingDone ? 'READY TO ANALYZE' : 'RECEIVING...'}
          </span>
        </div>

        <div className="bw-s1-bubble">
          &ldquo;{displayed}&rdquo;
          {!typingDone && !reducedMotion && <span className="bw-cursor" />}
        </div>

        <div className="bw-s1-attachments">
          <div
            className="bw-s1-attach-card"
            style={{
              opacity: phase >= 2 ? 1 : 0.25,
              transform: phase >= 2 ? 'translateY(0)' : 'translateY(8px)',
              transition: 'opacity 0.45s ease, transform 0.45s ease',
            }}
          >
            <div className="bw-s1-attach-label">
              <span>SCREENSHOT</span>
              <span style={{ color: 'var(--bw-emerald-bright)' }}>ATTACHED</span>
            </div>
            <div className="bw-s1-thumb-bars" aria-hidden="true">
              <div className="bw-s1-thumb-line" style={{ width: '92%' }} />
              <div className="bw-s1-thumb-line" style={{ width: '68%' }} />
              <div className="bw-s1-thumb-line" style={{ width: '78%' }} />
            </div>
          </div>

          <div
            className="bw-s1-attach-card"
            style={{
              opacity: phase >= 3 ? 1 : 0.25,
              transform: phase >= 3 ? 'translateY(0)' : 'translateY(8px)',
              transition: 'opacity 0.45s ease, transform 0.45s ease',
            }}
          >
            <div className="bw-s1-attach-label">
              <span>VOICE NOTE</span>
              <span style={{ color: 'var(--bw-gold)' }}>0:18</span>
            </div>
            <div className="bw-s1-waveform" aria-hidden="true">
              {WAVE_HEIGHTS.map((h, i) => (
                <span
                  key={i}
                  className="bw-s1-wave-bar"
                  style={{
                    height: `${h}px`,
                    animationDelay: `${i * 0.08}s`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
