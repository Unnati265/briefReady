'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Scene01Input } from './scenes/Scene01Input';
import { Scene02Analyze } from './scenes/Scene02Analyze';
import { Scene03Clarify } from './scenes/Scene03Clarify';
import { Scene04Structure } from './scenes/Scene04Structure';
import { Scene05Protect } from './scenes/Scene05Protect';
import {
  WALKTHROUGH_FINALE,
  WALKTHROUGH_INTRO,
  WALKTHROUGH_STEPS,
} from './walkthroughData';
import './walkthrough.css';

// Lazy-load the Three.js WebGL backdrop so the landing hero paints immediately.
const WalkthroughScene3D = dynamic(
  () => import('./WalkthroughScene3D').then((m) => m.WalkthroughScene3D),
  { ssr: false }
);

interface WalkthroughSectionProps {
  onStart: () => void;
  loading: boolean;
}

export function WalkthroughSection({ onStart, loading }: WalkthroughSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [activeStep, setActiveStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  // Only render the WebGL scene when the walkthrough section is near/in view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries.some((e) => e.isIntersecting));
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Scroll-driven step activation on desktop
  useEffect(() => {
    let raf = 0;
    const updateFromScroll = () => {
      raf = 0;
      const track = trackRef.current;
      if (!track || window.innerWidth <= 960) return;

      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const raw = Math.min(1, Math.max(0, -rect.top / scrollable));
      setProgress(raw);

      const idx = Math.min(
        WALKTHROUGH_STEPS.length - 1,
        Math.floor(raw * WALKTHROUGH_STEPS.length)
      );
      setActiveStep(idx);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const jumpToStep = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(WALKTHROUGH_STEPS.length - 1, idx));
    setActiveStep(clamped);
    setProgress((clamped + 0.1) / WALKTHROUGH_STEPS.length);
    setReplayKey((k) => k + 1);

    const track = trackRef.current;
    if (track && window.innerWidth > 960) {
      const rect = track.getBoundingClientRect();
      const trackTop = rect.top + window.scrollY;
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const targetY = trackTop + (clamped / WALKTHROUGH_STEPS.length + 0.04) * scrollable;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }, []);

  const handleStageMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reducedMotion || window.innerWidth <= 960) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      setTilt({ x: nx * 5, y: -ny * 4 });
    },
    [reducedMotion]
  );

  const handleStageLeave = useCallback(() => {
    setTilt({ x: 0, y: 0 });
  }, []);

  const step = WALKTHROUGH_STEPS[activeStep] ?? WALKTHROUGH_STEPS[0];
  const progressFraction = Math.max(
    (activeStep + 1) / WALKTHROUGH_STEPS.length,
    progress
  );

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="bw-section"
      aria-labelledby="bw-main-heading"
    >
      {/* SECTION HEADER */}
      <div className="bw-header">
        <div className="bw-eyebrow">{WALKTHROUGH_INTRO.eyebrow}</div>
        <h2 id="bw-main-heading" className="bw-h2">
          {WALKTHROUGH_INTRO.heading}
        </h2>
        <p className="bw-subtitle">{WALKTHROUGH_INTRO.subtitle}</p>
      </div>

      {/* SCROLL-DRIVEN 5-STEP WORKSPACE */}
      <div className="bw-track" ref={trackRef}>
        <div className="bw-sticky">
          <div className="bw-layout">
            {/* LEFT: Active narrative & navigation */}
            <div className="bw-left">
              <div className="bw-step-meta">
                <span className="bw-step-label">{step.label}</span>
                <button
                  type="button"
                  className="bw-replay-btn"
                  onClick={() => setReplayKey((k) => k + 1)}
                >
                  ↻ REPLAY
                </button>
              </div>

              <div key={step.id} className="bw-copy-box">
                <h3 className="bw-step-title">{step.title}</h3>
                <p className="bw-step-desc">{step.description}</p>
              </div>

              <div className="bw-progress-wrap">
                <div className="bw-progress-rail" aria-hidden="true">
                  <div
                    className="bw-progress-fill"
                    style={{ transform: `scaleX(${Math.min(1, progressFraction)})` }}
                  />
                </div>

                <nav className="bw-step-nav" aria-label="Walkthrough steps">
                  {WALKTHROUGH_STEPS.map((s) => {
                    const isActive = s.id === activeStep;
                    const isDone = s.id < activeStep;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => jumpToStep(s.id)}
                        className={`bw-nav-btn ${isActive ? 'is-active' : ''} ${
                          isDone ? 'is-done' : ''
                        }`}
                        aria-current={isActive ? 'step' : undefined}
                      >
                        <span className="bw-nav-num">{s.code}</span>
                        <span className="bw-nav-name">{s.shortLabel}</span>
                        <span className="bw-nav-dot" aria-hidden="true" />
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* RIGHT: Sticky 3D cinematic stage */}
            <div
              className="bw-stage-wrap"
              onPointerMove={handleStageMove}
              onPointerLeave={handleStageLeave}
            >
              <div className="bw-stage-grid" aria-hidden="true" />
              {isVisible && (
                <WalkthroughScene3D
                  activeStep={activeStep}
                  visible={isVisible}
                  reducedMotion={reducedMotion}
                />
              )}

              <div className="bw-stage-hud" aria-hidden="true">
                <span className="bw-stage-hud-pill">{step.label}</span>
                <span className="bw-stage-hud-pill">DEMO DATA · FICTIONAL</span>
              </div>

              <div
                className="bw-stage-inner"
                style={
                  reducedMotion
                    ? undefined
                    : {
                        transform: `rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
                      }
                }
              >
                {activeStep === 0 && (
                  <Scene01Input reducedMotion={reducedMotion} replayKey={replayKey} />
                )}
                {activeStep === 1 && (
                  <Scene02Analyze reducedMotion={reducedMotion} replayKey={replayKey} />
                )}
                {activeStep === 2 && (
                  <Scene03Clarify reducedMotion={reducedMotion} replayKey={replayKey} />
                )}
                {activeStep === 3 && (
                  <Scene04Structure reducedMotion={reducedMotion} replayKey={replayKey} />
                )}
                {activeStep === 4 && (
                  <Scene05Protect reducedMotion={reducedMotion} replayKey={replayKey} />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FINALE */}
      <div className="bw-finale">
        <div className="bw-journey" aria-label="BriefReady workflow summary">
          {WALKTHROUGH_FINALE.journey.map((item, idx) => (
            <span
              key={item}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}
            >
              <span>{item}</span>
              {idx < WALKTHROUGH_FINALE.journey.length - 1 && (
                <span className="bw-journey-arrow" aria-hidden="true">
                  →
                </span>
              )}
            </span>
          ))}
        </div>

        <h3 className="bw-finale-h3">{WALKTHROUGH_FINALE.heading}</h3>
        <p className="bw-finale-sub">{WALKTHROUGH_FINALE.subtitle}</p>

        <button
          type="button"
          className="bw-cta"
          onClick={onStart}
          disabled={loading}
        >
          {loading ? 'Opening BriefReady...' : WALKTHROUGH_FINALE.ctaLabel}
        </button>
      </div>
    </section>
  );
}
