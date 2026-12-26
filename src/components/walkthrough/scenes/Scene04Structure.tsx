'use client';

import { DEMO_BRIEF_SECTIONS } from '../walkthroughData';

interface SceneProps {
  reducedMotion: boolean;
  replayKey: number;
}

export function Scene04Structure({ reducedMotion, replayKey }: SceneProps) {
  return (
    <div
      key={replayKey}
      className="bw-scene bw-s4-wrap"
      aria-label="Scene 04 Structure demonstration"
    >
      <div className="bw-s4-doc">
        <div className="bw-s4-doc-hdr">
          <div>
            <div className="bw-s4-kicker">STRUCTURED PROJECT BRIEF · DEMO</div>
            <div className="bw-s4-doc-title">E-COMMERCE WEBSITE</div>
          </div>
          <div className="bw-s4-pdf-chip">PDF EXPORT READY</div>
        </div>

        <div className="bw-s4-sections">
          {DEMO_BRIEF_SECTIONS.map((sec, idx) => (
            <div
              key={sec.title}
              className="bw-s4-sec"
              style={{
                animationDelay: reducedMotion ? '0s' : `${idx * 0.1}s`,
              }}
            >
              <div className="bw-s4-sec-title">{sec.title}</div>
              {sec.items.map((item) => (
                <div key={item.text} className="bw-s4-item">
                  <span>• {item.text}</span>
                  <span
                    className="bw-s4-prov"
                    style={{
                      color:
                        item.provenance === 'TO BE CONFIRMED' ||
                        item.provenance === 'TO BE DEFINED'
                          ? 'var(--bw-gold)'
                          : 'var(--bw-emerald-bright)',
                    }}
                  >
                    {item.provenance}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="bw-s4-footer">
          <span>EDITABLE &amp; SHAREABLE BRIEF</span>
          <span>✓ VERIFIED SOURCES LINKED</span>
        </div>
      </div>
    </div>
  );
}
