'use client';

import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    THREE?: any;
  }
}

interface Props {
  status: 'CONFIRMED' | 'UNCLEAR' | 'MISSING' | 'IDLE';
  quote: string;
}

export function VerifierPrism3D({ status, quote }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef(status);
  const pointerRef = useRef({ x: 0, y: 0, hover: false });

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const container = mountRef.current;
    const THREE = typeof window !== 'undefined' ? window.THREE : undefined;
    if (!container || !THREE) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 120;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xdff5ee, 0.8));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(2, 4, 5);
    scene.add(keyLight);

    const pointLight = new THREE.PointLight(0x10b981, 2.5, 14);
    pointLight.position.set(0, 0, 2.5);
    scene.add(pointLight);

    const rig = new THREE.Group();
    scene.add(rig);

    // Center 3D Verifier Crystal (Octahedron)
    const crystalGeo = new THREE.OctahedronGeometry(0.75, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.45,
      metalness: 0.7,
      roughness: 0.15,
      transparent: true,
      opacity: 0.88,
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    rig.add(crystal);

    const wireGeo = new THREE.OctahedronGeometry(0.88, 0);
    const wireMat = new THREE.MeshBasicMaterial({ color: 0xa7f3d0, wireframe: true, transparent: true, opacity: 0.35 });
    const wire = new THREE.Mesh(wireGeo, wireMat);
    rig.add(wire);

    // Left incoming quote laser beam & right verified output laser beam
    const beamGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.6, 12);
    beamGeo.rotateZ(Math.PI / 2);
    const leftBeamMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 });
    const leftBeam = new THREE.Mesh(beamGeo, leftBeamMat);
    leftBeam.position.x = -1.75;
    rig.add(leftBeam);

    const rightBeamMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 });
    const rightBeam = new THREE.Mesh(beamGeo, rightBeamMat);
    rightBeam.position.x = 1.75;
    rig.add(rightBeam);

    // Outer scanner ring
    const ringGeo = new THREE.TorusGeometry(1.08, 0.02, 12, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.4 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2.4;
    rig.add(ring);

    let animId = 0;
    let clock = 0;

    function targetColor(st: Props['status']) {
      if (st === 'CONFIRMED') return new THREE.Color(0x10b981);
      if (st === 'UNCLEAR') return new THREE.Color(0xf59e0b);
      if (st === 'MISSING') return new THREE.Color(0xef4444);
      return new THREE.Color(0x4b635e);
    }

    const animate = () => {
      animId = requestAnimationFrame(animate);
      clock += 0.03;

      const curStatus = statusRef.current;
      const col = targetColor(curStatus);
      crystalMat.color.lerp(col, 0.14);
      crystalMat.emissive.lerp(col, 0.14);
      pointLight.color.lerp(col, 0.14);
      leftBeamMat.color.lerp(col, 0.14);
      rightBeamMat.color.lerp(col, 0.14);
      ringMat.color.lerp(col, 0.14);

      crystal.rotation.y += curStatus === 'CONFIRMED' ? 0.022 : 0.012;
      wire.rotation.y -= 0.01;
      ring.rotation.z += 0.015;

      // Missing/blocked: deflect right beam; Unclear: pulse; Confirmed: steady laser pass-through
      if (curStatus === 'MISSING') {
        rightBeam.visible = false;
        leftBeamMat.opacity = 0.35 + Math.sin(clock * 4) * 0.15;
      } else if (curStatus === 'UNCLEAR') {
        rightBeam.visible = true;
        rightBeam.rotation.z = Math.sin(clock * 3) * 0.18;
        leftBeamMat.opacity = 0.85;
        rightBeamMat.opacity = 0.55;
      } else {
        rightBeam.visible = true;
        rightBeam.rotation.z = 0;
        leftBeamMat.opacity = 0.9;
        rightBeamMat.opacity = 0.9;
      }

      const targetY = pointerRef.current.hover ? pointerRef.current.x * 0.35 : 0;
      const targetX = pointerRef.current.hover ? -pointerRef.current.y * 0.25 : 0;
      rig.rotation.y += (targetY - rig.rotation.y) * 0.1;
      rig.rotation.x += (targetX - rig.rotation.x) * 0.1;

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
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      ro?.disconnect();
      crystalGeo.dispose();
      crystalMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      beamGeo.dispose();
      leftBeamMat.dispose();
      rightBeamMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
    };
  }, []);

  const badgeColor =
    status === 'CONFIRMED'
      ? 'var(--green)'
      : status === 'UNCLEAR'
        ? 'var(--amber)'
        : status === 'MISSING'
          ? 'var(--red)'
          : 'var(--muted)';

  const label =
    status === 'CONFIRMED'
      ? `LASER LOCK: VERIFIED QUOTE "${quote.slice(0, 32)}${quote.length > 32 ? '...' : ''}"`
      : status === 'UNCLEAR'
        ? `REFRACTED: VAGUE WORD "${quote}" — 3 READINGS`
        : status === 'MISSING'
          ? 'BLOCKED: NO CLIENT QUOTE — TO BE CONFIRMED'
          : 'SELECT A NODE TO FIRE VERIFIER LASER';

  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: ((e.clientX - r.left) / r.width) * 2 - 1,
          y: ((e.clientY - r.top) / r.height) * 2 - 1,
          hover: true,
        };
      }}
      onMouseLeave={() => {
        pointerRef.current.hover = false;
      }}
      style={{
        marginTop: 14,
        border: '1px solid var(--line)',
        background: 'radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.06), rgba(0, 0, 0, 0.65))',
        padding: '8px 12px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span className="mono" style={{ fontSize: 10, color: badgeColor, letterSpacing: '0.08em' }}>
          3D QUOTE LASER CHECK
        </span>
        <span className="mono" style={{ fontSize: 10, color: badgeColor }}>
          {label}
        </span>
      </div>
      <div ref={mountRef} style={{ width: '100%', height: 118 }} />
    </div>
  );
}
