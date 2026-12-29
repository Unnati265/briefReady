'use client';

import { useEffect, useState } from 'react';

const SECTIONS = [
  { id: 'intro-top', label: '01 INTRO' },
  { id: 'before-after', label: '02 COMPARE' },
  { id: 'how-it-works', label: '03 WORKFLOW' },
] as const;

export function LandingScrollNav() {
  const [pct, setPct] = useState(0);
  const [activeId, setActiveId] = useState<string>('intro-top');
  const [showPill, setShowPill] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const y = window.scrollY || 0;
      setPct(Math.min(100, Math.max(0, (y / maxScroll) * 100)));
      setShowPill(y > 140);

      let current = 'intro-top';
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= window.innerHeight * 0.45) {
          current = s.id;
        }
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <>
      {/* 2px top emerald progress hairline */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 2,
          zIndex: 60,
          background: 'rgba(255,255,255,0.06)',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pct.toFixed(2)}%`,
            background: 'linear-gradient(90deg, #10b981, #34d399, #fbbf24)',
            boxShadow: '0 0 10px rgba(16, 185, 129, 0.8)',
          }}
        />
      </div>

      {/* Floating glass section navigator */}
      <nav
        aria-label="Landing section navigation"
        style={{
          position: 'fixed',
          top: 14,
          left: '50%',
          transform: `translateX(-50%) translateY(${showPill ? '0px' : '-16px'})`,
          opacity: showPill ? 1 : 0,
          pointerEvents: showPill ? 'auto' : 'none',
          zIndex: 55,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '5px 8px',
          borderRadius: 99,
          border: '1px solid rgba(215, 205, 183, 0.2)',
          background: 'rgba(8, 11, 9, 0.82)',
          backdropFilter: 'blur(12px)',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.55)',
          transition: 'opacity 0.25s ease, transform 0.25s ease',
        }}
      >
        {SECTIONS.map((s) => {
          const isAct = activeId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="mono"
              style={{
                fontSize: 10,
                fontWeight: isAct ? 700 : 500,
                letterSpacing: '0.1em',
                padding: '5px 10px',
                borderRadius: 99,
                border: isAct ? '1px solid rgba(16, 185, 129, 0.5)' : '1px solid transparent',
                background: isAct ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                color: isAct ? '#34d399' : '#98a29c',
                cursor: 'pointer',
              }}
            >
              {s.label}
            </button>
          );
        })}
      </nav>
    </>
  );
}
