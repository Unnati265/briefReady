'use client';

import { Plus, Sparkles } from 'lucide-react';

interface WelcomeSectionProps {
  onCreateNew: () => void;
  onExploreDemo: () => void;
}

export function WelcomeSection({ onCreateNew, onExploreDemo }: WelcomeSectionProps) {
  return (
    <section className="br-welcome">
      <div>
        <div className="br-kicker" style={{ marginBottom: 6 }}>
          PROJECT COMMAND CENTRE
        </div>
        <h1 className="br-h1">Your workspace.</h1>
        <p className="br-lead">
          Every project, requirement, client response and scope change — in one place.
        </p>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="br-btn-primary" onClick={onCreateNew}>
          <Plus size={14} />
          <span>+ Create New Brief</span>
        </button>
        <button type="button" className="br-btn-secondary" onClick={onExploreDemo}>
          <Sparkles size={14} color="#c49a53" />
          <span>Explore Demo Project</span>
        </button>
      </div>
    </section>
  );
}
