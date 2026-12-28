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

// Flat plateaus where each step's copy & 3D scene dwell, with smooth transitions between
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

const STAGE_X_CURVE = createMonotoneCurve([
  [0.0, 12],
  [0.5, 12],
  [1.3, -14],
  [1.6, -14],
  [2.3, 13],
  [2.6, 13],
  [3.3, -13],
  [3.6, -13],
  [4.35, 0],
  [4.85, 0],
]);

const STAGE_Y_CURVE = createMonotoneCurve([
  [0.0, 10],
  [0.5, 10],
  [1.3, 6],
  [1.6, 6],
  [2.3, 9],
  [2.6, 9],
  [3.3, -2],
  [3.6, -2],
  [4.35, 5],
  [4.85, 5],
]);

function computeOverlayLine(
  paced: number,
  stepIdx: number,
  lineIdx: number,
  enabled: boolean
): { y: number; visible: boolean; a: number; b: number } {
  const [inFrom, inTo, outFrom, outTo] = STEP_TIMINGS[stepIdx] ?? STEP_TIMINGS[1];
  const local = paced - stepIdx;
  const visible = local >= inFrom - 0.06 && local <= outTo + 0.06;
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
  const railBallRef = useRef<SVGSVGElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const stageInnerRef = useRef<HTMLDivElement | null>(null);
  const finaleRef = useRef<HTMLDivElement | null>(null);
  const yarnPathRef = useRef<SVGPathElement | null>(null);

  // Direct DOM refs for 60fps zero-re-render scroll animation
  const overlayWrapRefs = useRef<(HTMLDivElement | null)[]>([]);
  const overlayLineRefs = useRef<(HTMLSpanElement | null)[][]>([[], [], [], [], []]);
  const s4BtnRef = useRef<HTMLButtonElement | null>(null);
  const sceneLayerRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [activeStep, setActiveStep] = useState(0);
  const [isDesktop, setIsDesktop] = useState(true);
  const [yarnPathD, setYarnPathD] = useState('');
  const [isVisible, setIsVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [replayKey, setReplayKey] = useState(0);

  const goalRef = useRef(0);
  const smoothRef = useRef(0);
  const pacedRef = useRef(0.25);
  const railHeightRef = useRef(180);
  const yarnLenRef = useRef(1);
  const tiltRef = useRef({ x: 0, y: 0 });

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
      { rootMargin: '250px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (yarnPathRef.current && yarnPathD) {
      yarnLenRef.current = Math.max(1, yarnPathRef.current.getTotalLength());
    }
  }, [yarnPathD]);

  // Pure rAF DOM-update loop (zero React re-renders during scroll for silky 60-120fps)
  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const applyFrameToDOM = (s: number, paced: number, desktop: boolean) => {
      const scrubEnabled = desktop && !reducedMotion;

      // 1. Update 5 Ravel overlays & masked lines directly
      for (let idx = 0; idx < 5; idx++) {
        const wrap = overlayWrapRefs.current[idx];
        const lines = overlayLineRefs.current[idx] ?? [];
        const line0 = computeOverlayLine(paced, idx, 0, scrubEnabled);

        if (wrap) {
          wrap.style.visibility = line0.visible ? 'visible' : 'hidden';
          wrap.style.opacity = line0.visible ? '1' : '0';
        }

        for (let lIdx = 0; lIdx < lines.length; lIdx++) {
          const el = lines[lIdx];
          if (!el) continue;
          const st = computeOverlayLine(paced, idx, lIdx, scrubEnabled);
          el.style.transform = scrubEnabled ? `translate3d(0, ${st.y.toFixed(2)}%, 0)` : 'none';
        }

        if (idx === 4 && s4BtnRef.current) {
          const alpha = scrubEnabled ? line0.a * (1 - line0.b) : 1;
          s4BtnRef.current.style.opacity = alpha.toFixed(3);
          s4BtnRef.current.style.pointerEvents = alpha > 0.25 ? 'auto' : 'none';
        }
      }

      // 2. Cross-scrub all 5 scene layers smoothly in and out (no abrupt pop!)
      if (desktop) {
        for (let i = 0; i < 5; i++) {
          const layer = sceneLayerRefs.current[i];
          if (!layer) continue;

          if (reducedMotion) {
            const active = clamp(Math.floor(paced), 0, 4) === i;
            layer.style.opacity = active ? '1' : '0';
            layer.style.transform = 'none';
            layer.style.pointerEvents = active ? 'auto' : 'none';
            layer.style.visibility = active ? 'visible' : 'hidden';
            continue;
          }

          const enter = i === 0 ? 1 : easeOutCubic(seg(paced, i - 0.32, i + 0.22));
          const exit = i === 4 ? 0 : easeOutCubic(seg(paced, i + 0.68, i + 1.18));
          const op = clamp(enter * (1 - exit), 0, 1);
          const dy = (1 - enter) * 24 - exit * 24;
          const sc = 0.96 + 0.04 * enter - 0.03 * exit;

          layer.style.opacity = op.toFixed(3);
          layer.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
          layer.style.pointerEvents = op > 0.45 ? 'auto' : 'none';
          layer.style.visibility = op > 0.01 ? 'visible' : 'hidden';
        }
      }

      // 2b. Smoothly glide stage wrap across the viewport with paced scroll (no stepped jump)
      if (stageWrapRef.current) {
        if (scrubEnabled) {
          const sx = STAGE_X_CURVE(paced);
          const sy = STAGE_Y_CURVE(paced);
          stageWrapRef.current.style.transform = `translate3d(${sx.toFixed(2)}vw, ${sy.toFixed(2)}vh, 0)`;
        } else {
          stageWrapRef.current.style.transform = 'none';
        }
      }

      // 3. Stage tilt
      if (stageInnerRef.current) {
        if (reducedMotion) {
          stageInnerRef.current.style.transform = 'none';
        } else {
          stageInnerRef.current.style.transform = `rotateY(${tiltRef.current.x.toFixed(2)}deg) rotateX(${tiltRef.current.y.toFixed(2)}deg)`;
        }
      }

      // 4. Right-edge rolling yarn ball rail
      if (railRef.current && railBallRef.current) {
        const railFade = scrubEnabled ? 1 - seg(s, 0.94, 1.0) : 1;
        railRef.current.style.opacity = railFade.toFixed(3);
        const ballY = clamp(s, 0, 1) * railHeightRef.current;
        const ballRot = clamp(s, 0, 1) * 900;
        railBallRef.current.style.transform = reducedMotion
          ? `translate3d(0, ${ballY.toFixed(1)}px, 0)`
          : `translate3d(0, ${ballY.toFixed(1)}px, 0) rotate(${ballRot.toFixed(1)}deg)`;
      }
    };

    const measure = () => {
      const desktop = window.innerWidth > 960;
      setIsDesktop(desktop);
      if (railRef.current) {
        railHeightRef.current = Math.max(40, railRef.current.clientHeight - 22);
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
      if (track && desktop) {
        const rect = track.getBoundingClientRect();
        const scrollable = Math.max(1, rect.height - window.innerHeight);
        goalRef.current = clamp(-rect.top / scrollable, 0, 1);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Update finale thread draw progress ahead of reader (direct SVG DOM update)
      const fin = finaleRef.current;
      if (fin && yarnPathRef.current) {
        const finRect = fin.getBoundingClientRect();
        const finTop = finRect.top + window.scrollY;
        const finH = Math.max(1, finRect.height);
        const draw = reducedMotion
          ? 1
          : clamp((window.scrollY + window.innerHeight * 0.72 - finTop) / finH, 0, 1);
        const len = yarnLenRef.current;
        yarnPathRef.current.style.strokeDasharray = `${len}`;
        yarnPathRef.current.style.strokeDashoffset = `${len * (1 - draw)}`;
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
          const factor = 1 - Math.exp(-dt / 0.13);
          s += (goal - s) * factor;
          if (Math.abs(goal - s) < 0.0002) s = goal;
        }

        smoothRef.current = s;
        const paced = PACE_CURVE(s);
        pacedRef.current = paced;

        applyFrameToDOM(s, paced, true);

        const idx = clamp(Math.floor(paced), 0, WALKTHROUGH_STEPS.length - 1);
        setActiveStep((prev) => (prev === idx ? prev : idx));
      }

      raf = window.requestAnimationFrame(tick);
    };

    measure();
    smoothRef.current = goalRef.current;
    pacedRef.current = PACE_CURVE(smoothRef.current);
    applyFrameToDOM(smoothRef.current, pacedRef.current, window.innerWidth > 960);
    setActiveStep(clamp(Math.floor(pacedRef.current), 0, WALKTHROUGH_STEPS.length - 1));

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
      tiltRef.current = { x: nx * 5, y: -ny * 4 };
    },
    [reducedMotion]
  );

  const handleStageLeave = useCallback(() => {
    tiltRef.current = { x: 0, y: 0 };
  }, []);

  const step = WALKTHROUGH_STEPS[activeStep] ?? WALKTHROUGH_STEPS[0];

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
                pacedRef={pacedRef}
                visible={isVisible}
                reducedMotion={reducedMotion}
              />
            )}
          </div>

          {/* 4 Ravel-style floating editorial overlays (s0..s3) */}
          {RAVEL_BEATS.map((beat, idx) => (
            <div
              key={beat.id}
              ref={(el) => {
                overlayWrapRefs.current[idx] = el;
              }}
              className={`bw-say ${beat.posClass}`}
              aria-hidden={activeStep !== idx}
            >
              <h3 className={`bw-say-head ${beat.accentClass}`}>
                {beat.lines.map((txt, lIdx) => (
                  <span className="bw-ln" key={txt}>
                    <span
                      className="bw-ln-inner"
                      ref={(el) => {
                        if (!overlayLineRefs.current[idx]) overlayLineRefs.current[idx] = [];
                        overlayLineRefs.current[idx][lIdx] = el;
                      }}
                    >
                      {txt}
                    </span>
                  </span>
                ))}
              </h3>
              <p className="bw-say-sub">
                <span className="bw-ln">
                  <span
                    className="bw-ln-inner"
                    ref={(el) => {
                      if (!overlayLineRefs.current[idx]) overlayLineRefs.current[idx] = [];
                      overlayLineRefs.current[idx][beat.lines.length] = el;
                    }}
                  >
                    {beat.sub}
                  </span>
                </span>
              </p>
            </div>
          ))}

          {/* Beat 4 (s4): Ravel iconic split headline ("One" left ... "brief." right) + bottom CTA */}
          <div
            ref={(el) => {
              overlayWrapRefs.current[4] = el;
            }}
            className="bw-say is-s4"
            aria-hidden={activeStep !== 4}
          >
            <h3 className="bw-say-s4-top">
              <span className="bw-ln">
                <span
                  className="bw-ln-inner"
                  ref={(el) => {
                    if (!overlayLineRefs.current[4]) overlayLineRefs.current[4] = [];
                    overlayLineRefs.current[4][0] = el;
                  }}
                >
                  One
                </span>
              </span>
              <span className="bw-ln">
                <span
                  className="bw-ln-inner is-red"
                  ref={(el) => {
                    if (!overlayLineRefs.current[4]) overlayLineRefs.current[4] = [];
                    overlayLineRefs.current[4][1] = el;
                  }}
                >
                  brief.
                </span>
              </span>
            </h3>
            <p className="bw-say-s4-sub">
              <span className="bw-ln">
                <span
                  className="bw-ln-inner"
                  ref={(el) => {
                    if (!overlayLineRefs.current[4]) overlayLineRefs.current[4] = [];
                    overlayLineRefs.current[4][2] = el;
                  }}
                >
                  05 / PROTECT — The whole project, locked against scope creep.
                </span>
              </span>
            </p>
            <button
              ref={s4BtnRef}
              type="button"
              className="bw-say-s4-btn"
              onClick={onStart}
              disabled={loading}
            >
              {loading ? 'Opening...' : WALKTHROUGH_FINALE.ctaLabel}
            </button>
          </div>

          {/* Scrubbed interactive 3D stage card */}
          <div className="bw-layout">
            <div
              ref={stageWrapRef}
              className="bw-stage-wrap"
              onPointerMove={handleStageMove}
              onPointerLeave={handleStageLeave}
            >
              <div className="bw-stage-hud" aria-hidden="true">
                <span className="bw-stage-hud-pill">{step.label}</span>
                <span className="bw-stage-hud-pill">DEMO DATA · FICTIONAL</span>
              </div>

              <div className="bw-stage-inner" ref={stageInnerRef}>
                {isDesktop ? (
                  <>
                    <div
                      className="bw-scene-layer"
                      ref={(el) => {
                        sceneLayerRefs.current[0] = el;
                      }}
                    >
                      <Scene01Input reducedMotion={reducedMotion} replayKey={replayKey} />
                    </div>
                    <div
                      className="bw-scene-layer"
                      ref={(el) => {
                        sceneLayerRefs.current[1] = el;
                      }}
                    >
                      <Scene02Analyze reducedMotion={reducedMotion} replayKey={replayKey} />
                    </div>
                    <div
                      className="bw-scene-layer"
                      ref={(el) => {
                        sceneLayerRefs.current[2] = el;
                      }}
                    >
                      <Scene03Clarify reducedMotion={reducedMotion} replayKey={replayKey} />
                    </div>
                    <div
                      className="bw-scene-layer"
                      ref={(el) => {
                        sceneLayerRefs.current[3] = el;
                      }}
                    >
                      <Scene04Structure reducedMotion={reducedMotion} replayKey={replayKey} />
                    </div>
                    <div
                      className="bw-scene-layer"
                      ref={(el) => {
                        sceneLayerRefs.current[4] = el;
                      }}
                    >
                      <Scene05Protect reducedMotion={reducedMotion} replayKey={replayKey} />
                    </div>
                  </>
                ) : (
                  <>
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
                  </>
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
          <div className="bw-ravel-rail" ref={railRef} aria-hidden="true">
            <div className="bw-ravel-line" />
            <svg
              ref={railBallRef}
              className="bw-ravel-ball"
              width="22"
              height="22"
              viewBox="0 0 22 22"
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
