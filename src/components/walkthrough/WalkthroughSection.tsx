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

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function seg(v: number, a: number, b: number): number {
  return clamp((v - a) / (b - a), 0, 1);
}

function easeOutCubic(k: number): number {
  return 1 - Math.pow(1 - k, 3);
}

// Monotone cubic Hermite spline with harmonic-mean inner tangents (Ravel pacing curve)
function createMonotoneCurve(points: ReadonlyArray<readonly [number, number]>) {
  const n = points.length;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1][0] - points[i][0];
    d.push(dx === 0 ? 0 : (points[i + 1][1] - points[i][1]) / dx);
  }
  const m = new Array<number>(n);
  m[0] = d[0] ?? 0;
  m[n - 1] = d[n - 2] ?? 0;
  for (let i = 1; i < n - 1; i++) {
    m[i] =
      d[i - 1] * d[i] <= 0
        ? 0
        : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  }

  return (x: number): number => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (i < n - 2 && x > points[i + 1][0]) i++;
    const x0 = points[i][0];
    const x1 = points[i + 1][0];
    const y0 = points[i][1];
    const y1 = points[i + 1][1];
    const h = x1 - x0;
    const t = h === 0 ? 0 : (x - x0) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * y0 +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * y1 +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

// Flat plateaus where each step's copy & 3D scene dwell, with crisp transitions between
const PACE_CURVE = createMonotoneCurve([
  [0.0, 0.25],
  [0.12, 0.45],
  [0.22, 1.35],
  [0.34, 1.55],
  [0.44, 2.35],
  [0.56, 2.55],
  [0.66, 3.35],
  [0.78, 3.55],
  [0.88, 4.4],
  [1.0, 4.85],
]);

const STEP_PLATEAU_SCROLL = [0.05, 0.28, 0.5, 0.72, 0.94] as const;

const STEP_TIMINGS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-0.35, 0.05, 0.72, 0.98], // Step 0: already in at the top
  [0.02, 0.24, 0.72, 0.98],
  [0.02, 0.24, 0.72, 0.98],
  [0.02, 0.24, 0.72, 0.98],
  [0.02, 0.24, 1.8, 2.0], // Step 4: stays in at the end
];

const RAVEL_BEATS = [
  {
    id: 's0',
    posClass: 'is-s0',
    accentClass: '',
    lines: ['It starts with', 'one message.'],
    sub: '01 / INPUT — Paste chats, screenshots, or voice notes.',
  },
  {
    id: 's1',
    posClass: 'is-s1',
    accentClass: 'is-emerald',
    lines: ['Analyze.'],
    sub: '02 / ANALYZE — Every message becomes a verified requirement.',
  },
  {
    id: 's2',
    posClass: 'is-s2',
    accentClass: 'is-ochre',
    lines: ['Clarify.'],
    sub: '03 / CLARIFY — Clients answer A/B/C questions. Zero guessing.',
  },
  {
    id: 's3',
    posClass: 'is-s3',
    accentClass: 'is-white',
    lines: ['Structure.'],
    sub: '04 / STRUCTURE — Verified into one clean brief.',
  },
] as const;

function computeOverlayLine(
  paced: number,
  stepIdx: number,
  lineIdx: number,
  enabled: boolean
): { y: number; visible: boolean; a: number; b: number } {
  const [inFrom, inTo, outFrom, outTo] = STEP_TIMINGS[stepIdx] ?? STEP_TIMINGS[1];
  const local = paced - stepIdx;
  const visible = local >= inFrom - 0.05 && local <= outTo + 0.05;
  if (!enabled) {
    return { y: 0, visible: Math.floor(paced) === stepIdx, a: 1, b: 0 };
  }
  const gap = (inTo - inFrom) * 0.18 * lineIdx;
  const a = easeOutCubic(seg(local, inFrom + gap, inTo + gap));
  const b = seg(local, outFrom, outTo);
  return { y: (1 - a - b * b) * 112, visible, a, b };
}

export function WalkthroughSection({ onStart, loading }: WalkthroughSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const finaleRef = useRef<HTMLDivElement | null>(null);
  const yarnPathRef = useRef<SVGPathElement | null>(null);

  const [activeStep, setActiveStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [pacedProgress, setPacedProgress] = useState(0.25);
  const [isDesktop, setIsDesktop] = useState(true);
  const [railHeight, setRailHeight] = useState(180);
  const [yarnPathD, setYarnPathD] = useState('');
  const [yarnLength, setYarnLength] = useState(0);
  const [yarnDraw, setYarnDraw] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const goalRef = useRef(0);
  const smoothRef = useRef(0);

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

  // Continuous Ravel-style rAF loop with exponential smoothing s += (goal - s) * (1 - e^(-dt / 0.1))
  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const measure = () => {
      const desktop = window.innerWidth > 960;
      setIsDesktop(desktop);
      if (railRef.current) {
        setRailHeight(Math.max(40, railRef.current.clientHeight - 22));
      }
      // Build Ravel-style self-drawing SVG thread path across the finale section
      const fin = finaleRef.current;
      if (fin) {
        const W = fin.clientWidth || 1200;
        const H = fin.clientHeight || 420;
        const startX = desktop ? W - 26 : W - 9;
        const midX1 = W * 0.72;
        const midX2 = W * 0.24;
        const endX = W * 0.5;
        const y1 = H * 0.28;
        const y2 = H * 0.64;
        const y3 = H * 0.92;
        const d = [
          `M ${startX.toFixed(1)} 0`,
          `C ${startX.toFixed(1)} ${(y1 * 0.55).toFixed(1)}, ${midX1.toFixed(1)} ${(y1 * 0.45).toFixed(1)}, ${midX1.toFixed(1)} ${y1.toFixed(1)}`,
          `C ${midX1.toFixed(1)} ${(y1 + (y2 - y1) * 0.55).toFixed(1)}, ${midX2.toFixed(1)} ${(y2 - (y2 - y1) * 0.55).toFixed(1)}, ${midX2.toFixed(1)} ${y2.toFixed(1)}`,
          `C ${midX2.toFixed(1)} ${(y2 + (y3 - y2) * 0.55).toFixed(1)}, ${endX.toFixed(1)} ${(y3 - (y3 - y2) * 0.55).toFixed(1)}, ${endX.toFixed(1)} ${y3.toFixed(1)}`,
        ].join(' ');
        setYarnPathD(d);
      }
      const track = trackRef.current;
      if (!track || !desktop) return;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      goalRef.current = clamp(-rect.top / scrollable, 0, 1);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Update finale thread draw progress ahead of reader
      const fin = finaleRef.current;
      if (fin) {
        const finRect = fin.getBoundingClientRect();
        const finTop = finRect.top + window.scrollY;
        const finH = Math.max(1, finRect.height);
        const draw = reducedMotion
          ? 1
          : clamp((window.scrollY + window.innerHeight * 0.72 - finTop) / finH, 0, 1);
        setYarnDraw(draw);
      }

      const track = trackRef.current;
      const desktop = window.innerWidth > 960;
      if (track && desktop) {
        const rect = track.getBoundingClientRect();
        const scrollable = Math.max(1, rect.height - window.innerHeight);
        goalRef.current = clamp(-rect.top / scrollable, 0, 1);

        const goal = goalRef.current;
        let s = smoothRef.current;

        if (reducedMotion) {
          s = goal;
        } else {
          const factor = 1 - Math.exp(-dt / 0.1);
          s += (goal - s) * factor;
          if (Math.abs(goal - s) < 0.0003) s = goal;
        }

        if (Math.abs(s - smoothRef.current) > 0.0001 || reducedMotion) {
          smoothRef.current = s;
          const paced = PACE_CURVE(s);
          setProgress(s);
          setPacedProgress(paced);
          const idx = clamp(
            Math.floor(paced),
            0,
            WALKTHROUGH_STEPS.length - 1
          );
          setActiveStep((prev) => (prev === idx ? prev : idx));
        }
      }

      raf = window.requestAnimationFrame(tick);
    };

    measure();
    smoothRef.current = goalRef.current;
    const initialPaced = PACE_CURVE(smoothRef.current);
    setProgress(smoothRef.current);
    setPacedProgress(initialPaced);
    setActiveStep(
      clamp(Math.floor(initialPaced), 0, WALKTHROUGH_STEPS.length - 1)
    );

    raf = window.requestAnimationFrame(tick);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [reducedMotion]);

  const jumpToStep = useCallback((idx: number) => {
    const clamped = clamp(idx, 0, WALKTHROUGH_STEPS.length - 1);
    setActiveStep(clamped);
    const targetProgress = STEP_PLATEAU_SCROLL[clamped] ?? 0.05;
    goalRef.current = targetProgress;
    smoothRef.current = targetProgress;
    setProgress(targetProgress);
    setPacedProgress(PACE_CURVE(targetProgress));
    setReplayKey((k) => k + 1);

    const track = trackRef.current;
    if (track && window.innerWidth > 960) {
      const rect = track.getBoundingClientRect();
      const trackTop = rect.top + window.scrollY;
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const targetY = trackTop + targetProgress * scrollable;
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

  useEffect(() => {
    if (yarnPathRef.current && yarnPathD) {
      setYarnLength(yarnPathRef.current.getTotalLength());
    }
  }, [yarnPathD]);

  const step = WALKTHROUGH_STEPS[activeStep] ?? WALKTHROUGH_STEPS[0];
  const scrubMotionEnabled = !reducedMotion && isDesktop;

  // Stage glides horizontally opposite each Ravel text beat & scales smoothly during transitions
  const localPaced = pacedProgress - activeStep;
  const stageIn = scrubMotionEnabled
    ? easeOutCubic(seg(localPaced, activeStep === 0 ? -0.35 : 0.0, activeStep === 0 ? 0.06 : 0.22))
    : 1;
  const stageOut = scrubMotionEnabled
    ? seg(localPaced, activeStep === WALKTHROUGH_STEPS.length - 1 ? 1.8 : 0.76, activeStep === WALKTHROUGH_STEPS.length - 1 ? 2.0 : 1.0)
    : 0;
  const stageScale = scrubMotionEnabled ? 0.92 + 0.08 * stageIn - 0.06 * stageOut : 1;
  const stageShiftY = scrubMotionEnabled ? (1 - stageIn) * 34 - stageOut * 28 : 0;
  const stageOpacity = scrubMotionEnabled ? clamp(stageIn * (1 - stageOut * 0.55), 0.12, 1) : 1;
  const railBallY = clamp(progress, 0, 1) * railHeight;
  const railBallRot = clamp(progress, 0, 1) * 900;
  const railFadeOut = scrubMotionEnabled ? 1 - seg(progress, 0.94, 1.0) : 1;

  // Finale s4 beat timing
  const s4Line1 = computeOverlayLine(pacedProgress, 4, 0, scrubMotionEnabled);
  const s4Sub = computeOverlayLine(pacedProgress, 4, 1, scrubMotionEnabled);
  const s4BtnAlpha = scrubMotionEnabled ? s4Line1.a * (1 - s4Line1.b) : 1;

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

      {/* SCROLL-DRIVEN 5-STEP RAVEL-STYLE CINEMATIC STAGE */}
      <div className="bw-track" ref={trackRef}>
        <div className="bw-sticky">
          {/* Full-bleed WebGL 3D backdrop scrubbed continuously by scroll */}
          <div className="bw-full-3d">
            <div className="bw-stage-grid" aria-hidden="true" />
            {isVisible && (
              <WalkthroughScene3D
                activeStep={activeStep}
                pacedProgress={pacedProgress}
                visible={isVisible}
                reducedMotion={reducedMotion}
              />
            )}
          </div>

          {/* 5 Ravel-style floating editorial overlays (s0..s4) */}
          {RAVEL_BEATS.map((beat, idx) => {
            const line0 = computeOverlayLine(pacedProgress, idx, 0, scrubMotionEnabled);
            const subLine = computeOverlayLine(
              pacedProgress,
              idx,
              beat.lines.length,
              scrubMotionEnabled
            );
            if (!line0.visible) return null;
            return (
              <div
                key={beat.id}
                className={`bw-say ${beat.posClass}`}
                aria-hidden={activeStep !== idx}
              >
                <h3 className={`bw-say-head ${beat.accentClass}`}>
                  {beat.lines.map((txt, lIdx) => {
                    const st = computeOverlayLine(
                      pacedProgress,
                      idx,
                      lIdx,
                      scrubMotionEnabled
                    );
                    return (
                      <span className="bw-ln" key={txt}>
                        <span
                          className="bw-ln-inner"
                          style={
                            scrubMotionEnabled
                              ? { transform: `translateY(${st.y.toFixed(2)}%)` }
                              : undefined
                          }
                        >
                          {txt}
                        </span>
                      </span>
                    );
                  })}
                </h3>
                <p className="bw-say-sub">
                  <span className="bw-ln">
                    <span
                      className="bw-ln-inner"
                      style={
                        scrubMotionEnabled
                          ? { transform: `translateY(${subLine.y.toFixed(2)}%)` }
                          : undefined
                      }
                    >
                      {beat.sub}
                    </span>
                  </span>
                </p>
              </div>
            );
          })}

          {/* Beat 4 (s4): Ravel iconic split headline ("One" left ... "brief." right) + bottom CTA */}
          {s4Line1.visible && (
            <div className="bw-say is-s4" aria-hidden={activeStep !== 4}>
              <h3 className="bw-say-s4-top">
                <span className="bw-ln">
                  <span
                    className="bw-ln-inner"
                    style={
                      scrubMotionEnabled
                        ? { transform: `translateY(${s4Line1.y.toFixed(2)}%)` }
                        : undefined
                    }
                  >
                    One
                  </span>
                </span>
                <span className="bw-ln">
                  <span
                    className="bw-ln-inner is-red"
                    style={
                      scrubMotionEnabled
                        ? { transform: `translateY(${s4Line1.y.toFixed(2)}%)` }
                        : undefined
                    }
                  >
                    brief.
                  </span>
                </span>
              </h3>
              <p className="bw-say-s4-sub">
                <span className="bw-ln">
                  <span
                    className="bw-ln-inner"
                    style={
                      scrubMotionEnabled
                        ? { transform: `translateY(${s4Sub.y.toFixed(2)}%)` }
                        : undefined
                    }
                  >
                    05 / PROTECT — The whole project, locked against scope creep.
                  </span>
                </span>
              </p>
              <button
                type="button"
                className="bw-say-s4-btn"
                onClick={onStart}
                disabled={loading}
                style={scrubMotionEnabled ? { opacity: s4BtnAlpha } : undefined}
              >
                {loading ? 'Opening...' : WALKTHROUGH_FINALE.ctaLabel}
              </button>
            </div>
          )}

          {/* Scrubbed interactive 3D stage card */}
          <div className="bw-layout">
            <div
              className={`bw-stage-wrap is-beat-${activeStep}`}
              onPointerMove={handleStageMove}
              onPointerLeave={handleStageLeave}
            >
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
                        transform: `translateY(${stageShiftY.toFixed(1)}px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg) scale(${stageScale.toFixed(4)})`,
                        opacity: stageOpacity,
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

          {/* Floating compact step selector bar at bottom */}
          <div className="bw-float-nav">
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
            <button
              type="button"
              className="bw-replay-btn"
              onClick={() => setReplayKey((k) => k + 1)}
            >
              ↻ REPLAY
            </button>
          </div>

          {/* RIGHT-EDGE RAVEL-STYLE ROLLING PROGRESS RAIL */}
          <div
            className="bw-ravel-rail"
            ref={railRef}
            aria-hidden="true"
            style={{ opacity: railFadeOut }}
          >
            <div className="bw-ravel-line" />
            <svg
              className="bw-ravel-ball"
              width="22"
              height="22"
              viewBox="0 0 22 22"
              style={
                reducedMotion
                  ? { transform: `translateY(${railBallY.toFixed(1)}px)` }
                  : {
                      transform: `translateY(${railBallY.toFixed(1)}px) rotate(${railBallRot.toFixed(1)}deg)`,
                    }
              }
            >
              <circle cx="11" cy="11" r="10" fill="#c8101a" />
              <path
                d="M4 8.5C8 6.5 14 6.5 18 9M3.5 12C7.5 10 14.5 10 18.5 12.5M5 15.5C8.5 13.5 13.5 13.5 17 15.5M8.5 3.5C7 8 7 14 9 18.5M13.5 3.5C15 8 15 14 13 18.5"
                fill="none"
                stroke="#7d070d"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* FINALE WITH RAVEL SELF-DRAWING THREAD */}
      <div className="bw-finale" ref={finaleRef}>
        {yarnPathD && (
          <svg
            id="bw-yarn"
            className="bw-yarn-svg"
            aria-hidden="true"
            preserveAspectRatio="none"
          >
            <path
              ref={yarnPathRef}
              d={yarnPathD}
              fill="none"
              stroke="#c8101a"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={yarnLength || 1}
              strokeDashoffset={(yarnLength || 1) * (1 - yarnDraw)}
            />
          </svg>
        )}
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
