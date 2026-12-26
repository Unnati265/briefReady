'use client';

export function LoadingSkeleton() {
  return (
    <div className="br-content" aria-busy="true" aria-label="Loading workspace">
      <div className="br-stats-grid">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="br-card"
            style={{ height: 98, opacity: 0.55, background: 'rgba(16, 32, 25, 0.45)' }}
          />
        ))}
      </div>
      <div className="br-card" style={{ height: 260, opacity: 0.5, background: 'rgba(16, 32, 25, 0.35)' }} />
    </div>
  );
}
