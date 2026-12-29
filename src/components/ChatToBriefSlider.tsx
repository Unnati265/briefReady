'use client';

import { useEffect, useRef, useState } from 'react';

export function ChatToBriefSlider() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leftLayerRef = useRef<HTMLDivElement | null>(null);
  const dividerRef = useRef<HTMLDivElement | null>(null);
  const splitRef = useRef(88);
  const [dragging, setDragging] = useState(false);
  const manualRef = useRef(false);

  const applySplitToDOM = (val: number) => {
    splitRef.current = val;
    if (leftLayerRef.current) {
      leftLayerRef.current.style.clipPath = `inset(0 ${(100 - val).toFixed(2)}% 0 0)`;
    }
    if (dividerRef.current) {
      dividerRef.current.style.left = `${val.toFixed(2)}%`;
    }
    if (containerRef.current) {
      containerRef.current.setAttribute('aria-valuenow', String(Math.round(val)));
    }
  };

  useEffect(() => {
    let raf = 0;
    let current = 88;
    applySplitToDOM(current);

    const tick = () => {
      const sec = sectionRef.current;
      if (sec && !manualRef.current && !dragging) {
        const rect = sec.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        // Start showing Before (88%) and sweep smoothly to After (12%) as you scroll down
        const raw = (vh * 0.78 - rect.top) / (vh * 0.65);
        const clamped = Math.min(1, Math.max(0, raw));
        const eased = clamped * clamped * (3 - 2 * clamped);
        const goal = 88 - eased * 76;
        current += (goal - current) * 0.1;
        if (Math.abs(goal - current) < 0.04) current = goal;
        if (Math.abs(current - splitRef.current) > 0.02) {
          applySplitToDOM(current);
        }
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [dragging]);

  function updateFromClientX(clientX: number) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    manualRef.current = true;
    applySplitToDOM(Math.min(94, Math.max(6, pct)));
  }

  return (
    <section
      id="before-after"
      ref={sectionRef}
      aria-label="Interactive before and after comparison"
      style={{
        position: 'relative',
        zIndex: 12,
        background: '#080b09',
        padding: '84px clamp(20px, 4vw, 64px)',
        borderTop: '1px solid rgba(215, 205, 183, 0.12)',
      }}
    >
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div
            className="mono"
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.16em',
              color: '#10b981',
              marginBottom: 10,
            }}
          >
            DRAG TO COMPARE // BEFORE &amp; AFTER
          </div>
          <h2
            style={{
              fontFamily: "'Sora', sans-serif",
              fontSize: 'clamp(28px, 3.6vw, 44px)',
              fontWeight: 700,
              letterSpacing: '-0.03em',
              color: '#f3f1eb',
              margin: 0,
            }}
          >
            Slide from Chaos to Locked Scope.
          </h2>
        </div>

        <div
          ref={containerRef}
          role="slider"
          tabIndex={0}
          aria-label="Before and after brief comparison slider"
          aria-valuemin={6}
          aria-valuemax={94}
          aria-valuenow={88}
          onKeyDown={(e) => {
            manualRef.current = true;
            if (e.key === 'ArrowLeft') applySplitToDOM(Math.max(6, splitRef.current - 4));
            if (e.key === 'ArrowRight') applySplitToDOM(Math.min(94, splitRef.current + 4));
          }}
          onPointerDown={(e) => {
            setDragging(true);
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (dragging) updateFromClientX(e.clientX);
          }}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          style={{
            position: 'relative',
            height: 410,
            borderRadius: 10,
            border: '1px solid rgba(215, 205, 183, 0.2)',
            overflow: 'hidden',
            userSelect: 'none',
            touchAction: 'none',
            cursor: 'ew-resize',
            boxShadow: '0 28px 70px rgba(0, 0, 0, 0.7)',
          }}
        >
          {/* RIGHT / UNDERLAY: VERIFIED BRIEFREADY OUTPUT */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(ellipse 75% 65% at 70% 45%, rgba(16, 185, 129, 0.16) 0%, #09120e 70%)',
              padding: '28px clamp(20px, 3.5vw, 44px)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: '#34d399', letterSpacing: '0.12em' }}>
                AFTER // BRIEFREADY VERIFIED BRIEF
              </span>
              <span
                className="mono"
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: '#a7f3d0',
                  background: 'rgba(16, 185, 129, 0.16)',
                  border: '1px solid #10b981',
                  padding: '4px 10px',
                }}
              >
                READINESS: 96% • SHA-256 LOCKED
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: 12,
              }}
            >
              <div style={{ border: '1px solid rgba(16, 185, 129, 0.45)', background: 'rgba(0,0,0,0.45)', padding: 14 }}>
                <div className="mono" style={{ fontSize: 10, color: '#34d399', marginBottom: 4 }}>✓ VERIFIED QUOTE</div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: '#f3f1eb' }}>Product Catalog + Cart</div>
                <div style={{ fontSize: 11.5, color: '#98a29c', marginTop: 4 }}>&ldquo;browse items &amp; add to cart&rdquo;</div>
              </div>

              <div style={{ border: '1px solid rgba(251, 191, 36, 0.5)', background: 'rgba(0,0,0,0.45)', padding: 14 }}>
                <div className="mono" style={{ fontSize: 10, color: '#fbbf24', marginBottom: 4 }}>⚠ CONTRADICTION CAUGHT</div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: '#f3f1eb' }}>1-Page vs Multi-Screen</div>
                <div style={{ fontSize: 11.5, color: '#98a29c', marginTop: 4 }}>Resolved via 1-tap A/B/C client portal</div>
              </div>

              <div style={{ border: '1px solid rgba(16, 185, 129, 0.45)', background: 'rgba(0,0,0,0.45)', padding: 14 }}>
                <div className="mono" style={{ fontSize: 10, color: '#34d399', marginBottom: 4 }}>🔒 HONEST TIMELINE</div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: '#f3f1eb' }}>8–11 Working Days</div>
                <div style={{ fontSize: 11.5, color: '#98a29c', marginTop: 4 }}>50% Upfront / 30% Staging / 20% Launch</div>
              </div>
            </div>

            <div className="mono" style={{ fontSize: 11, color: '#a7f3d0' }}>
              ✓ 100% Quote-Verified • ✓ Protection Clauses Attached • ✓ Scope-Creep Radar Armed
            </div>
          </div>

          {/* LEFT / OVERLAY: RAW MESSY WHATSAPP CHAT (clipped at split%) */}
          <div
            ref={leftLayerRef}
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: 'inset(0 12% 0 0)',
              willChange: 'clip-path',
              background:
                'radial-gradient(ellipse 75% 65% at 30% 45%, rgba(217, 107, 107, 0.14) 0%, #110c0c 72%)',
              padding: '28px clamp(20px, 3.5vw, 44px)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: '#f87171', letterSpacing: '0.12em' }}>
                BEFORE // RAW CLIENT WHATSAPP
              </span>
              <span
                className="mono"
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: '#fecaca',
                  background: 'rgba(239, 68, 68, 0.18)',
                  border: '1px solid #ef4444',
                  padding: '4px 10px',
                }}
              >
                READINESS: 18% • HIGH RISK
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 640 }}>
              <div style={{ alignSelf: 'flex-start', background: '#1e1b1b', border: '1px solid rgba(255,255,255,0.1)', padding: '10px 14px', borderRadius: 8, fontSize: 13.5, color: '#e5e5e5' }}>
                Hey bro need a <span style={{ color: '#fbbf24', textDecoration: 'underline wavy' }}>super simple 1-page site</span> for my clothing store, <span style={{ color: '#fbbf24', textDecoration: 'underline wavy' }}>like zara.com</span>!!
              </div>
              <div style={{ alignSelf: 'flex-start', background: '#1e1b1b', border: '1px solid rgba(255,255,255,0.1)', padding: '10px 14px', borderRadius: 8, fontSize: 13.5, color: '#e5e5e5' }}>
                Oh also customers must browse items, add to cart, pay online, login &amp; admin panel. <span style={{ color: '#f87171', textDecoration: 'underline wavy' }}>Need by Friday, budget ₹4,000 etc.</span>
              </div>
              <div style={{ alignSelf: 'flex-start', background: '#1e1b1b', border: '1px solid rgba(255,255,255,0.1)', padding: '10px 14px', borderRadius: 8, fontSize: 13.5, color: '#e5e5e5' }}>
                Voice note (0:42): &ldquo;uhh yeah make it modern and fast, unlimited tweaks ok?&rdquo;
              </div>
            </div>

            <div className="mono" style={{ fontSize: 11, color: '#fca5a5' }}>
              ✕ 3 Hidden Contradictions • ✕ 4 Trap Words (&ldquo;etc.&rdquo;, &ldquo;simple&rdquo;) • ✕ Zero Scope Protection
            </div>
          </div>

          {/* DRAGGABLE DIVIDER LINE + HANDLE */}
          <div
            ref={dividerRef}
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: '88%',
              willChange: 'left',
              width: 2,
              background: '#10b981',
              boxShadow: '0 0 18px rgba(16, 185, 129, 0.9)',
              transform: 'translateX(-1px)',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: '#0b1913',
                border: '2px solid #34d399',
                boxShadow: '0 0 20px rgba(16, 185, 129, 0.65)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#a7f3d0',
                fontFamily: 'monospace',
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              ⟨⟩
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
