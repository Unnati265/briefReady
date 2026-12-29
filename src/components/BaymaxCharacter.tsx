'use client';

interface BaymaxProps {
  variant: 'peeking' | 'marching';
  side?: 'left' | 'right';
  winking?: boolean;
  className?: string;
}

/**
 * Pure Baymax (Big Hero 6 style):
 * - Smooth pearl-white inflatable vinyl head & chubby marshmallow body
 * - Iconic two black circle eyes connected by a thin black line (no visor/mouth/antenna)
 * - Round chest access port
 */
export function BaymaxCharacter({ variant, side = 'left', winking = false, className }: BaymaxProps) {
  if (variant === 'marching') {
    return (
      <svg
        viewBox="0 0 200 240"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{
          width: 118,
          height: 132,
          transform: side === 'right' ? 'scaleX(-1)' : undefined,
        }}
      >
        <defs>
          <radialGradient id="bMarchHead" cx="35%" cy="26%" r="76%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="60%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </radialGradient>
          <radialGradient id="bMarchBody" cx="38%" cy="28%" r="76%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#94a3b8" />
          </radialGradient>
        </defs>

        {/* Stubby Baymax Legs */}
        <rect x="64" y="184" width="28" height="44" rx="14" fill="url(#bMarchBody)" stroke="#cbd5e1" strokeWidth="1.5" />
        <rect x="108" y="184" width="28" height="44" rx="14" fill="url(#bMarchBody)" stroke="#cbd5e1" strokeWidth="1.5" />

        {/* Chubby Arms */}
        <path d="M50 112 C28 124, 24 156, 40 174" stroke="url(#bMarchBody)" strokeWidth="26" strokeLinecap="round" fill="none" />
        <path d="M150 112 C172 124, 176 156, 160 174" stroke="url(#bMarchBody)" strokeWidth="26" strokeLinecap="round" fill="none" />

        {/* Plump Marshmallow Belly */}
        <ellipse cx="100" cy="144" rx="64" ry="60" fill="url(#bMarchBody)" stroke="#ffffff" strokeWidth="2" />
        {/* Chest Access Port */}
        <circle cx="122" cy="122" r="10" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />

        {/* Smooth White Oval Baymax Head */}
        <ellipse cx="100" cy="64" rx="48" ry="36" fill="url(#bMarchHead)" stroke="#ffffff" strokeWidth="2" />
        {/* Iconic Baymax Eyes + Connecting Line */}
        <line x1="78" y1="64" x2="122" y2="64" stroke="#111827" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="78" cy="64" r="6.8" fill="#111827" />
        <circle cx="122" cy="64" r="6.8" fill="#111827" />
      </svg>
    );
  }

  // 'peeking' variant: Big Baymax gripping the left edge of the screen & winking!
  return (
    <svg
      className={className}
      viewBox="0 0 340 360"
      preserveAspectRatio="xMinYMid meet"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id="bPeekHead" cx="36%" cy="26%" r="76%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="56%" stopColor="#f1f5f9" />
          <stop offset="88%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#94a3b8" />
        </radialGradient>
        <radialGradient id="bPeekBelly" cx="40%" cy="28%" r="74%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="62%" stopColor="#e2e8f0" />
          <stop offset="92%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#94a3b8" />
        </radialGradient>
      </defs>

      {/* Chubby Baymax Marshmallow Belly + Head + Right Arm (pivots from gripping hand) */}
      <g
        className="bot-peek-body"
        style={{ transformBox: 'view-box', transformOrigin: '12px 192px' }}
      >
        <ellipse
          cx="188"
          cy="268"
          rx="116"
          ry="96"
          fill="url(#bPeekBelly)"
          stroke="rgba(255, 255, 255, 0.96)"
          strokeWidth="3"
        />
        <path
          d="M124 226 C154 206, 214 206, 246 224"
          stroke="rgba(255, 255, 255, 0.92)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Signature Baymax Round Chest Access Port */}
        <circle cx="226" cy="238" r="19" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2.2" />
        <line x1="215" y1="238" x2="237" y2="238" stroke="#cbd5e1" strokeWidth="1.8" />

        {/* Chubby Right Arm */}
        <path
          d="M278 226 C308 244, 316 294, 296 330"
          stroke="url(#bPeekBelly)"
          strokeWidth="44"
          strokeLinecap="round"
          fill="none"
        />

        {/* Chubby Left Arm connecting to gripping hand */}
        <path
          d="M96 228 C54 228, 28 214, 12 192"
          stroke="url(#bPeekBelly)"
          strokeWidth="44"
          strokeLinecap="round"
          fill="none"
        />

        {/* Smooth Pure White Oval Baymax Head */}
        <ellipse
          cx="182"
          cy="118"
          rx="98"
          ry="72"
          fill="url(#bPeekHead)"
          stroke="rgba(255, 255, 255, 0.96)"
          strokeWidth="3"
        />
        <path
          d="M126 64 C156 52, 208 52, 238 64"
          stroke="rgba(255, 255, 255, 0.95)"
          strokeWidth="7"
          strokeLinecap="round"
        />

        {/* Iconic Baymax Connecting Line */}
        <line x1="142" y1="118" x2="222" y2="118" stroke="#111827" strokeWidth="5.5" strokeLinecap="round" />

        {/* Left Eye (Open Black Circle) */}
        <circle cx="142" cy="118" r="12.5" fill="#111827" />
        <circle cx="138" cy="113" r="3.2" fill="rgba(255,255,255,0.45)" />

        {/* Right Eye (Winks reliably via React state + SVG ry) */}
        <ellipse
          cx="222"
          cy="118"
          rx="13"
          ry={winking ? 1.8 : 12.5}
          fill="#111827"
          style={{ transition: 'ry 0.14s ease-in-out' }}
        />

        {/* Cute Wink Sparkle + Mini Stars */}
        <g
          style={{
            opacity: winking ? 1 : 0,
            transition: 'opacity 0.15s ease-in-out',
          }}
        >
          <path
            d="M248 92 L251 99 L258 102 L251 105 L248 112 L245 105 L238 102 L245 99 Z"
            fill="#fbbf24"
          />
          <path
            d="M264 78 L266 83 L271 85 L266 87 L264 92 L262 87 L257 85 L262 83 Z"
            fill="#34d399"
          />
          <circle cx="236" cy="84" r="3" fill="#fde68a" />
        </g>
      </g>

      {/* Plump Marshmallow Hand & 4 Curled Fingers gripping the left border FIRST */}
      <g className="bot-grip-hand">
        <ellipse cx="6" cy="188" rx="18" ry="30" fill="url(#bPeekHead)" stroke="#cbd5e1" strokeWidth="2" />
        <rect x="2" y="156" width="32" height="14" rx="7" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
        <rect x="4" y="172" width="34" height="14" rx="7" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
        <rect x="4" y="188" width="34" height="14" rx="7" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
        <rect x="2" y="204" width="30" height="13" rx="6.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
      </g>
    </svg>
  );
}
