'use client';

import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    THREE?: any;
  }
}

interface WalkthroughScene3DProps {
  activeStep: number;
  visible: boolean;
  reducedMotion: boolean;
}

/**
 * Lightweight, lazy Three.js backdrop behind the sticky walkthrough stage.
 * - Renders only when `visible` is true (paused offscreen).
 * - Cleans up all geometries, materials, and WebGL renderer on unmount.
 * - Falls back gracefully to CSS atmosphere if WebGL / Three.js is unavailable.
 */
export function WalkthroughScene3D({
  activeStep,
  visible,
  reducedMotion,
}: WalkthroughScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stepRef = useRef(activeStep);
  const visibleRef = useRef(visible);
  const reducedRef = useRef(reducedMotion);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    stepRef.current = activeStep;
  }, [activeStep]);

  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    const container = containerRef.current;
    const THREE = typeof window !== 'undefined' ? window.THREE : undefined;
    if (!container || !THREE) {
      setWebglReady(false);
      return;
    }

    let renderer: any;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = container.clientWidth || 680;
    const height = container.clientHeight || 560;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.3, 6.8);

    // Controlled studio lighting
    scene.add(new THREE.AmbientLight(0xd7cdb7, 0.45));
    const emeraldLight = new THREE.PointLight(0x10b981, 2.2, 18);
    emeraldLight.position.set(-2.2, 1.8, 4.2);
    scene.add(emeraldLight);

    const goldLight = new THREE.PointLight(0xe6b85c, 1.0, 14);
    goldLight.position.set(3.2, -1.6, 3.6);
    scene.add(goldLight);

    // Precision architectural floor plane
    const grid = new THREE.GridHelper(18, 22, 0x087a50, 0x102019);
    grid.position.y = -2.35;
    if (grid.material) {
      grid.material.transparent = true;
      grid.material.opacity = 0.28;
    }
    scene.add(grid);

    // Central geometric analysis / locking rig
    const rig = new THREE.Group();
    scene.add(rig);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    // Outer precision ring (morphs scale/tilt per step)
    const outerRingGeo = track(new THREE.TorusGeometry(2.05, 0.018, 12, 96));
    const outerRingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x087a50,
        transparent: true,
        opacity: 0.45,
      })
    );
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    rig.add(outerRing);

    // Inner scanner ring
    const innerRingGeo = track(new THREE.TorusGeometry(1.48, 0.014, 12, 72));
    const innerRingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xd7cdb7,
        transparent: true,
        opacity: 0.22,
      })
    );
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    rig.add(innerRing);

    // Analysis engine wireframe octahedron (Scene 02 focus, subtle elsewhere)
    const coreEdges = track(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.95, 0)));
    const coreMat = track(
      new THREE.LineBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.28,
      })
    );
    const coreWire = new THREE.LineSegments(coreEdges, coreMat);
    rig.add(coreWire);

    // Protective rectangular frame (Scene 04/05 focus)
    const frameEdges = track(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.45, 2.35, 0.16)));
    const frameMat = track(
      new THREE.LineBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.08,
      })
    );
    const frameBox = new THREE.LineSegments(frameEdges, frameMat);
    rig.add(frameBox);

    // Restrained depth nodes (minimal count for clean SaaS feel)
    const nodeCount = 28;
    const nodePos = new Float32Array(nodeCount * 3);
    for (let i = 0; i < nodeCount; i++) {
      const ang = (i / nodeCount) * Math.PI * 2;
      const rad = 2.6 + (i % 3) * 0.45;
      nodePos[i * 3] = Math.cos(ang) * rad;
      nodePos[i * 3 + 1] = ((i % 5) - 2) * 0.55;
      nodePos[i * 3 + 2] = Math.sin(ang) * 1.4 - 1.2;
    }
    const ptsGeo = track(new THREE.BufferGeometry());
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
    const ptsMat = track(
      new THREE.PointsMaterial({
        color: 0x10b981,
        size: 0.055,
        transparent: true,
        opacity: 0.35,
      })
    );
    const pts = new THREE.Points(ptsGeo, ptsMat);
    scene.add(pts);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 680;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    let lastTime = performance.now();
    const renderFrame = (now: number) => {
      raf = requestAnimationFrame(renderFrame);
      if (!visibleRef.current) return;

      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      const t = now * 0.001;
      const s = stepRef.current;

      // Step-specific target geometry states
      const targets = [
        // 01 Input: calm open rings
        { ringScale: 1.15, innerOp: 0.16, coreOp: 0.12, frameOp: 0.06, ringRotX: 1.15, ringColor: 0x087a50 },
        // 02 Analyze: active geometric core + tilted scanner rings
        { ringScale: 1.0, innerOp: 0.42, coreOp: 0.55, frameOp: 0.08, ringRotX: 0.45, ringColor: 0x10b981 },
        // 03 Clarify: horizontal communication plane
        { ringScale: 1.08, innerOp: 0.3, coreOp: 0.16, frameOp: 0.12, ringRotX: 1.38, ringColor: 0x10b981 },
        // 04 Structure: rectangular document frame rises
        { ringScale: 1.18, innerOp: 0.18, coreOp: 0.08, frameOp: 0.36, ringRotX: 0.9, ringColor: 0xd7cdb7 },
        // 05 Protect: locked emerald perimeter + gold radar hint
        { ringScale: 1.24, innerOp: 0.36, coreOp: 0.14, frameOp: 0.52, ringRotX: 0.2, ringColor: 0xe6b85c },
      ];
      const tgt = targets[s] ?? targets[0];
      const lerp = reducedRef.current ? 1 : Math.min(dt * 4.5, 1);

      outerRing.scale.x += (tgt.ringScale - outerRing.scale.x) * lerp;
      outerRing.scale.y += (tgt.ringScale - outerRing.scale.y) * lerp;
      outerRing.rotation.x += (tgt.ringRotX - outerRing.rotation.x) * lerp;
      innerRingMat.opacity += (tgt.innerOp - innerRingMat.opacity) * lerp;
      coreMat.opacity += (tgt.coreOp - coreMat.opacity) * lerp;
      frameMat.opacity += (tgt.frameOp - frameMat.opacity) * lerp;
      outerRingMat.color.lerp(new THREE.Color(tgt.ringColor), lerp * 0.6);

      if (!reducedRef.current) {
        outerRing.rotation.z += dt * (s === 1 ? 0.38 : 0.12);
        innerRing.rotation.y += dt * (s === 1 ? 0.48 : 0.16);
        innerRing.rotation.x = Math.sin(t * 0.4) * 0.28 + 0.35;
        coreWire.rotation.y += dt * (s === 1 ? 0.55 : 0.15);
        coreWire.rotation.x += dt * 0.18;
        frameBox.rotation.y = Math.sin(t * 0.35) * 0.08;
        frameBox.rotation.x = Math.cos(t * 0.28) * 0.04;
        pts.rotation.y = t * 0.05;
      }

      renderer.render(scene, camera);
    };

    raf = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      disposables.forEach((d) => d.dispose());
      if (grid.geometry) grid.geometry.dispose();
      if (grid.material) {
        if (Array.isArray(grid.material)) grid.material.forEach((m: any) => m.dispose());
        else grid.material.dispose();
      }
      renderer.dispose();
    };
  }, []);

  if (!webglReady) {
    return (
      <div
        className="bw-webgl-layer"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.16) 0%, transparent 62%)',
        }}
      />
    );
  }

  return <div className="bw-webgl-layer" ref={containerRef} aria-hidden="true" />;
}
