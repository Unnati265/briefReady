'use client';

import { useEffect, useRef, useState } from 'react';

function DancingBot({
  src,
  joined,
  progress,
  side,
}: {
  src: string;
  joined: boolean;
  progress: number;
  side: 'left' | 'right';
}) {
  // Crisp left-right-left marching cadence pivoted at the feet (no vertical bouncing)
  const stepPhase = progress * Math.PI * 8;
  const marchTilt = joined ? 0 : Math.sin(stepPhase) * 10;
  const marchSway = joined ? 0 : Math.sin(stepPhase) * 4;
  const marchX = (1 - progress) * (side === 'left' ? -56 : 56) + marchSway;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 118,
        height: 118,
        flexShrink: 0,
        transformOrigin: '50% 92%',
        transform: `translateX(${marchX.toFixed(1)}px) rotate(${marchTilt.toFixed(1)}deg)`,
        transition: 'transform 0.06s linear',
      }}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={116}
        height={116}
        style={{
          width: 116,
          height: 116,
          objectFit: 'contain',
          transform: side === 'right' ? 'scaleX(-1)' : undefined,
          filter: joined
            ? 'drop-shadow(0 10px 22px rgba(16, 185, 129, 0.42))'
            : 'drop-shadow(0 8px 18px rgba(0, 0, 0, 0.55))',
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

export function TornPaperBotsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0); // 0 (torn apart) -> 1 (joined)

  useEffect(() => {
    const update = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh * 0.85 - rect.top) / (vh * 0.55);
      const clamped = Math.max(0, Math.min(1, raw));
      setProgress(clamped);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const gapPx = Math.round((1 - progress) * 96);
  const leftTilt = ((1 - progress) * -5.5).toFixed(2);
  const rightTilt = ((1 - progress) * 5.5).toFixed(2);
  const joined = progress >= 0.88;

  return (
    <section
      ref={sectionRef}
      style={{
        position: 'relative',
        zIndex: 4,
        maxWidth: 1120,
        margin: '0 auto',
        padding: '32px 24px 56px',
      }}
    >
      {/* Stage: Exact 3D Dancing Bots + Joining Torn Papers (no text over bots) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <DancingBot src="/crew/cite.png" joined={joined} progress={progress} side="left" />

        {/* Two Torn Paper Halves that slide together on scroll */}
        <div
          style={{
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'center',
            gap: `${gapPx}px`,
            transition: 'gap 0.06s linear',
            maxWidth: '100%',
          }}
        >
          {/* Left Torn Paper Half */}
          <div
            style={{
              position: 'relative',
              width: 'min(290px, 42vw)',
              background: 'linear-gradient(135deg, #f3efe4 0%, #e7e0cf 100%)',
              color: '#1b2421',
              padding: '20px 22px 20px 18px',
              transform: `rotate(${leftTilt}deg)`,
              boxShadow: joined
                ? '0 14px 36px rgba(16, 185, 129, 0.28)'
                : '0 14px 30px rgba(0, 0, 0, 0.55)',
              clipPath:
                'polygon(0% 0%, 96% 0%, 100% 12%, 93% 24%, 100% 38%, 94% 52%, 100% 66%, 93% 80%, 100% 92%, 95% 100%, 0% 100%)',
              transition: 'box-shadow 0.3s ease',
            }}
          >
            <div className="mono" style={{ fontSize: 9.5, fontWeight: 700, color: '#9a5500', letterSpacing: '0.1em' }}>
              RAW TORN MESSAGE
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 8, lineHeight: 1.5 }}>
              &ldquo;Hey! Build a <span style={{ background: '#fde68a', padding: '0 3px' }}>modern</span> website{' '}
              <span style={{ background: '#fde68a', padding: '0 3px' }}>quickly</span>...&rdquo;
            </div>
            <div className="mono" style={{ fontSize: 10.5, color: '#5c6662', marginTop: 10 }}>
              • No pages stated<br />
              • No budget or owner
            </div>
          </div>

          {/* Right Torn Paper Half */}
          <div
            style={{
              position: 'relative',
              width: 'min(290px, 42vw)',
              background: 'linear-gradient(135deg, #f3efe4 0%, #e4ecdf 100%)',
              color: '#1b2421',
              padding: '20px 18px 20px 24px',
              transform: `rotate(${rightTilt}deg)`,
              boxShadow: joined
                ? '0 14px 36px rgba(16, 185, 129, 0.28)'
                : '0 14px 30px rgba(0, 0, 0, 0.55)',
              clipPath:
                'polygon(4% 0%, 100% 0%, 100% 100%, 3% 100%, 8% 92%, 1% 80%, 8% 66%, 1% 52%, 7% 38%, 0% 24%, 6% 12%)',
              transition: 'box-shadow 0.3s ease',
            }}
          >
            <div className="mono" style={{ fontSize: 9.5, fontWeight: 700, color: '#0f5c3b', letterSpacing: '0.1em' }}>
              VERIFIED BRIEFREADY OUTPUT
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 8, lineHeight: 1.55 }}>
              <div style={{ color: '#0f5c3b' }}>✓ CONFIRMED: &ldquo;website&rdquo;</div>
              <div style={{ color: '#9a5500' }}>? UNCLEAR: &ldquo;modern&rdquo;, &ldquo;quickly&rdquo;</div>
              <div style={{ color: '#9e2a2a' }}>! MISSING: pages, budget</div>
            </div>
          </div>
        </div>

        <DancingBot src="/crew/relay.png" joined={joined} progress={progress} side="right" />
      </div>
    </section>
  );
}
