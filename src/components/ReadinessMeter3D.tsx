'use client';

import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    THREE?: any;
  }
}

interface Props {
  value: number; // 0..100
  confirmed: number;
  unclear: number;
  missing: number;
  compact?: boolean;
  meterOnly?: boolean;
  onClick?: () => void;
}

export function ReadinessMeter3D({
  value,
  confirmed,
  unclear,
  missing,
  compact = false,
  meterOnly = false,
  onClick,
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const targetValRef = useRef(Math.max(0, Math.min(100, value)));
  const pointerRef = useRef({ x: 0, y: 0, hover: false });
  const [hoveredPart, setHoveredPart] = useState<'CONFIRMED' | 'UNCLEAR' | 'MISSING' | null>(null);

  useEffect(() => {
    targetValRef.current = Math.max(0, Math.min(100, value));
  }, [value]);

  useEffect(() => {
    const container = mountRef.current;
    const THREE = typeof window !== 'undefined' ? window.THREE : undefined;
    if (!container || !THREE) return;

    const width = container.clientWidth || (meterOnly ? 248 : compact ? 220 : 340);
    const height = container.clientHeight || (meterOnly ? 200 : compact ? 140 : 210);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0, meterOnly ? 6.5 : compact ? 5.2 : 4.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting for metallic 3D depth
    scene.add(new THREE.AmbientLight(0xdff5ee, 0.8));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(3, 5, 6);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x10b981, 2.4, 16);
    rimLight.position.set(-3, -1, 3);
    scene.add(rimLight);

    const rig = new THREE.Group();
    rig.position.y = meterOnly ? -0.22 : -0.18;
    scene.add(rig);

    const START_ANGLE = Math.PI * 1.18; // ~212 deg (bottom-left)
    const SWEEP_TOTAL = Math.PI * 1.36; // ~245 deg arc
    const RADIUS = 1.45;

    // 1. Dark brushed metallic outer housing ring
    const bezelGeo = new THREE.TorusGeometry(RADIUS + 0.18, 0.055, 18, 72, SWEEP_TOTAL);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x1b2b28,
      metalness: 0.85,
      roughness: 0.25,
    });
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    bezel.rotation.z = START_ANGLE - SWEEP_TOTAL;
    rig.add(bezel);

    // 2. Track background arc
    const trackGeo = new THREE.TorusGeometry(RADIUS, 0.11, 20, 72, SWEEP_TOTAL);
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x0f1917,
      metalness: 0.5,
      roughness: 0.55,
    });
    const track = new THREE.Mesh(trackGeo, trackMat);
    track.rotation.z = START_ANGLE - SWEEP_TOTAL;
    rig.add(track);

    // 3. Tick marks around the 3D dial (21 ticks: 0%..100%)
    const ticks: any[] = [];
    const tickMatBase = new THREE.MeshStandardMaterial({ color: 0x4b635e, metalness: 0.5, roughness: 0.4 });
    const tickGeo = new THREE.BoxGeometry(0.032, 0.12, 0.05);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const ang = START_ANGLE - t * SWEEP_TOTAL;
      const tick = new THREE.Mesh(tickGeo, tickMatBase.clone());
      tick.position.set(Math.cos(ang) * (RADIUS - 0.24), Math.sin(ang) * (RADIUS - 0.24), 0.05);
      tick.rotation.z = ang + Math.PI / 2;
      if (i % 5 === 0) tick.scale.set(1.3, 1.35, 1.2);
      rig.add(tick);
      ticks.push(tick);
    }

    // 4. Segmented glowing 3D fill blocks along the arc (40 segments for smooth animation)
    const SEG_COUNT = 40;
    const segGeo = new THREE.BoxGeometry(0.095, 0.17, 0.14);
    const segments: any[] = [];
    for (let i = 0; i < SEG_COUNT; i++) {
      const t = (i + 0.5) / SEG_COUNT;
      const ang = START_ANGLE - t * SWEEP_TOTAL;
      const mat = new THREE.MeshStandardMaterial({
        color: 0x1e2e2b,
        emissive: 0x000000,
        emissiveIntensity: 0,
        metalness: 0.4,
        roughness: 0.3,
      });
      const seg = new THREE.Mesh(segGeo, mat);
      seg.position.set(Math.cos(ang) * RADIUS, Math.sin(ang) * RADIUS, 0.07);
      seg.rotation.z = ang + Math.PI / 2;
      rig.add(seg);
      segments.push(seg);
    }

    // 5. 3D Sweeping Needle + Center Hub
    const hubGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.16, 32);
    hubGeo.rotateX(Math.PI / 2);
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x1f3632, metalness: 0.9, roughness: 0.2 });
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.z = 0.1;
    rig.add(hub);

    const needlePivot = new THREE.Group();
    needlePivot.position.z = 0.15;
    rig.add(needlePivot);

    const needleGeo = new THREE.ConeGeometry(0.045, 1.18, 16);
    needleGeo.translate(0, 0.58, 0);
    const needleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x10b981,
      emissiveIntensity: 0.85,
      metalness: 0.6,
      roughness: 0.2,
    });
    const needle = new THREE.Mesh(needleGeo, needleMat);
    needlePivot.add(needle);

    // Subtle floating orbit ring behind hub
    const auraGeo = new THREE.TorusGeometry(0.42, 0.015, 12, 48);
    const auraMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.45 });
    const aura = new THREE.Mesh(auraGeo, auraMat);
    aura.position.z = 0.02;
    rig.add(aura);

    let animId = 0;
    let currentVal = 0;
    let clock = 0;

    function getStatusColor(pct: number) {
      if (pct >= 75) return new THREE.Color(0x10b981); // emerald green
      if (pct >= 45) return new THREE.Color(0xf59e0b); // amber
      return new THREE.Color(0xef4444); // coral red
    }

    const animate = () => {
      animId = requestAnimationFrame(animate);
      clock += 0.03;

      // Smooth spring-like interpolation toward target readiness
      currentVal += (targetValRef.current - currentVal) * 0.24;
      const ratio = currentVal / 100;
      const activeColor = getStatusColor(currentVal);

      // Update rim light & needle glow
      rimLight.color.copy(activeColor);
      needleMat.emissive.copy(activeColor);
      auraMat.color.copy(activeColor);
      aura.scale.setScalar(1 + Math.sin(clock * 1.8) * 0.04);

      // Sweep needle (pointing along -Z rotation from +Y)
      const needleAngle = START_ANGLE - ratio * SWEEP_TOTAL;
      needlePivot.rotation.z = needleAngle - Math.PI / 2;

      // Light up 3D arc segments
      const activeCount = Math.round(ratio * SEG_COUNT);
      for (let i = 0; i < SEG_COUNT; i++) {
        const seg = segments[i];
        const mat = seg.material;
        if (i < activeCount) {
          mat.color.copy(activeColor);
          mat.emissive.copy(activeColor);
          mat.emissiveIntensity = currentVal >= 99.5 ? 0.9 + Math.sin(clock * 3 + i * 0.3) * 0.25 : 0.65;
          seg.scale.z = 1.15;
        } else {
          mat.color.setHex(0x182523);
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
          seg.scale.z = 0.85;
        }
      }

      // Highlight major ticks up to active ratio
      for (let i = 0; i < ticks.length; i++) {
        const mat = ticks[i].material;
        if (i / 20 <= ratio + 0.01 && currentVal > 0.5) {
          mat.color.copy(activeColor);
        } else {
          mat.color.setHex(0x3b504c);
        }
      }

      // Interactive 3D tilt from pointer + gentle idle float
      const targetRotY = pointerRef.current.hover ? pointerRef.current.x * 0.38 : Math.sin(clock * 0.55) * 0.1;
      const targetRotX = pointerRef.current.hover ? -pointerRef.current.y * 0.28 : Math.cos(clock * 0.45) * 0.06;
      rig.rotation.y += (targetRotY - rig.rotation.y) * 0.1;
      rig.rotation.x += (targetRotX - rig.rotation.x) * 0.1;

      renderer.render(scene, camera);
    };

    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || width;
      const h = container.clientHeight || height;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      bezelGeo.dispose();
      bezelMat.dispose();
      trackGeo.dispose();
      trackMat.dispose();
      tickGeo.dispose();
      segGeo.dispose();
      hubGeo.dispose();
      hubMat.dispose();
      needleGeo.dispose();
      needleMat.dispose();
      auraGeo.dispose();
      auraMat.dispose();
      segments.forEach((s) => s.material.dispose());
      ticks.forEach((t) => t.material.dispose());
      renderer.dispose();
    };
  }, [compact]);

  const accentColor = value >= 75 ? 'var(--green)' : value >= 45 ? 'var(--amber)' : 'var(--red)';
  const statusLabel =
    value >= 100
      ? 'BRIEF LOCKED & READY'
      : value >= 75
        ? 'NEARLY READY'
        : value >= 45
          ? 'NEEDS CLARIFICATION'
          : value > 0
            ? 'EARLY DRAFT'
            : 'AWAITING INPUT';

  return (
    <div
      onClick={onClick}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
          y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
          hover: true,
        };
      }}
      onMouseLeave={() => {
        pointerRef.current.hover = false;
      }}
      style={{
        position: 'relative',
        border: meterOnly ? 'none' : '1px solid var(--line)',
        background: meterOnly
          ? 'transparent'
          : 'radial-gradient(circle at 50% 40%, rgba(16, 185, 129, 0.08), rgba(0, 0, 0, 0.68))',
        padding: meterOnly ? 0 : compact ? '10px 12px' : '14px 16px',
        cursor: onClick ? 'pointer' : 'grab',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      {!meterOnly && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span className="mono" style={{ fontSize: 10, color: accentColor, letterSpacing: '0.1em' }}>
            3D READINESS METER // {statusLabel}
          </span>
          <span className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
            MOVE CURSOR TO TILT
          </span>
        </div>
      )}

      <div style={{ position: 'relative', width: '100%', height: meterOnly ? 190 : compact ? 140 : 195 }}>
        {/* Watch-dial face branding on full/compact meter (omitted in widget meterOnly mode) */}
        {!meterOnly && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '31%',
              transform: 'translate(-50%, -50%)',
              textAlign: 'center',
              pointerEvents: 'none',
              userSelect: 'none',
              zIndex: 1,
            }}
          >
            <div
              className="mono"
              style={{
                fontSize: compact ? 6.5 : 7.5,
                fontWeight: 500,
                letterSpacing: '0.28em',
                color: accentColor,
                opacity: 0.85,
                marginBottom: 2,
              }}
            >
              BRIEFREADY
            </div>
            <div
              className="mono"
              style={{
                fontSize: compact ? 8.5 : 10,
                fontWeight: 600,
                letterSpacing: '0.2em',
                color: '#dde7e5',
                opacity: 0.82,
                whiteSpace: 'nowrap',
                textShadow: '0 1px 6px rgba(0,0,0,0.9)',
              }}
            >
              READINESS METER
            </div>
          </div>
        )}
        <div ref={mountRef} style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%' }} />
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: meterOnly ? 16 : compact ? 10 : 14,
            transform: 'translateX(-50%)',
            textAlign: 'center',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        >
          <div style={{ fontSize: compact || meterOnly ? 24 : 30, fontWeight: 600, color: accentColor, lineHeight: 1 }}>
            {value}%
          </div>
          {!meterOnly && (
            <div className="mono" style={{ fontSize: 9, color: 'var(--muted)', letterSpacing: '0.12em', marginTop: 2 }}>
              READINESS
            </div>
          )}
        </div>
      </div>

      {/* Interactive breakdown pills */}
      {!meterOnly && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 6 }}>
        <div
          onMouseEnter={() => setHoveredPart('CONFIRMED')}
          onMouseLeave={() => setHoveredPart(null)}
          style={{
            border: `1px solid ${hoveredPart === 'CONFIRMED' ? 'var(--green)' : 'var(--line)'}`,
            padding: '6px 8px',
            textAlign: 'center',
            background: 'rgba(16, 185, 129, 0.08)',
          }}
        >
          <div className="mono" style={{ fontSize: 9.5, color: 'var(--green)' }}>
            CONFIRMED
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{confirmed}</div>
        </div>
        <div
          onMouseEnter={() => setHoveredPart('UNCLEAR')}
          onMouseLeave={() => setHoveredPart(null)}
          style={{
            border: `1px solid ${hoveredPart === 'UNCLEAR' ? 'var(--amber)' : 'var(--line)'}`,
            padding: '6px 8px',
            textAlign: 'center',
            background: 'rgba(245, 158, 11, 0.08)',
          }}
        >
          <div className="mono" style={{ fontSize: 9.5, color: 'var(--amber)' }}>
            UNCLEAR
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{unclear}</div>
        </div>
        <div
          onMouseEnter={() => setHoveredPart('MISSING')}
          onMouseLeave={() => setHoveredPart(null)}
          style={{
            border: `1px solid ${hoveredPart === 'MISSING' ? 'var(--red)' : 'var(--line)'}`,
            padding: '6px 8px',
            textAlign: 'center',
            background: 'rgba(239, 68, 68, 0.08)',
          }}
        >
          <div className="mono" style={{ fontSize: 9.5, color: 'var(--red)' }}>
            MISSING
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{missing}</div>
        </div>
      </div>
      )}
    </div>
  );
}
