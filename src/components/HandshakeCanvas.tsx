'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

declare global {
  interface Window {
    THREE?: any;
  }
}

export function HandshakeCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pathname = usePathname();
  const isIntro = pathname === '/';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let pollId: ReturnType<typeof setInterval> | null = null;
    let cleanupScene: (() => void) | null = null;

    const init = () => {
      if (disposed || !window.THREE) return false;
      const THREE = window.THREE;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.022);
    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0.35, 6.0);

    const shakeGroup = new THREE.Group();
    scene.add(shakeGroup);

    function wireBox(w: number, h: number, d: number, color: number, opacity: number, fillHex: number) {
      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
      const mesh = new THREE.LineSegments(edges, mat);
      const fill = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ color: fillHex, transparent: true, opacity: 0.88 })
      );
      const g = new THREE.Group();
      g.add(fill);
      g.add(mesh);
      return g;
    }

    // LEFT: Client Arm + Cuff + Hand
    [
      { x: -1.10, y: -0.17, w: 0.72, op: 0.75 },
      { x: -1.80, y: -0.30, w: 0.72, op: 0.35 },
      { x: -2.50, y: -0.43, w: 0.72, op: 0.08 },
    ].forEach((seg) => {
      const a = wireBox(seg.w, 0.44, 0.44, 0xffffff, seg.op, 0x1e2024);
      a.position.set(seg.x, seg.y, 0);
      a.rotation.z = 0.18;
      shakeGroup.add(a);
    });
    const clientCuff = wireBox(0.32, 0.5, 0.5, 0xfbbf24, 0.95, 0x2b2210);
    clientCuff.position.set(-0.65, -0.08, 0);
    clientCuff.rotation.z = 0.18;
    shakeGroup.add(clientCuff);

    const clientPalm = wireBox(0.68, 0.48, 0.26, 0xffffff, 0.98, 0x26292e);
    clientPalm.position.set(-0.18, 0.02, 0.05);
    clientPalm.rotation.z = 0.08;
    shakeGroup.add(clientPalm);

    for (let i = 0; i < 4; i++) {
      const f = wireBox(0.36, 0.1, 0.3, 0xffffff, 0.98, 0x2b2e33);
      f.position.set(0.14, 0.18 - i * 0.12, -0.02);
      f.rotation.z = -0.25;
      shakeGroup.add(f);
    }

    // RIGHT: Owner Arm + Cuff + Hand
    [
      { x: 1.10, y: -0.17, w: 0.72, op: 0.82 },
      { x: 1.80, y: -0.30, w: 0.72, op: 0.38 },
      { x: 2.50, y: -0.43, w: 0.72, op: 0.08 },
    ].forEach((seg) => {
      const a = wireBox(seg.w, 0.44, 0.44, 0x34d399, seg.op, 0x0f241d);
      a.position.set(seg.x, seg.y, 0);
      a.rotation.z = -0.18;
      shakeGroup.add(a);
    });
    const ownerCuff = wireBox(0.32, 0.5, 0.5, 0x34d399, 1.0, 0x103326);
    ownerCuff.position.set(0.65, -0.08, 0);
    ownerCuff.rotation.z = -0.18;
    shakeGroup.add(ownerCuff);

    const ownerPalm = wireBox(0.68, 0.48, 0.26, 0x34d399, 1.0, 0x14382b);
    ownerPalm.position.set(0.18, -0.02, -0.05);
    ownerPalm.rotation.z = -0.08;
    shakeGroup.add(ownerPalm);

    const ownerThumb = wireBox(0.34, 0.11, 0.2, 0x34d399, 1.0, 0x14382b);
    ownerThumb.position.set(-0.08, 0.26, 0.14);
    ownerThumb.rotation.z = 0.35;
    shakeGroup.add(ownerThumb);

    for (let i = 0; i < 4; i++) {
      const f = wireBox(0.36, 0.1, 0.3, 0x34d399, 1.0, 0x14382b);
      f.position.set(-0.14, -0.18 + i * 0.11, 0.02);
      f.rotation.z = 0.22;
      shakeGroup.add(f);
    }

    // Soft volumetric aura
    const gCanvas = document.createElement('canvas');
    gCanvas.width = 256; gCanvas.height = 256;
    const gCtx = gCanvas.getContext('2d')!;
    const rg = gCtx.createRadialGradient(128, 128, 4, 128, 128, 128);
    rg.addColorStop(0, 'rgba(52, 211, 153, 0.55)');
    rg.addColorStop(0.4, 'rgba(16, 185, 129, 0.22)');
    rg.addColorStop(0.75, 'rgba(251, 191, 36, 0.06)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gCtx.fillStyle = rg;
    gCtx.fillRect(0, 0, 256, 256);
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(gCanvas),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowSprite.scale.set(5.2, 5.2, 1);
    glowSprite.position.set(0, 0, -0.8);
    shakeGroup.add(glowSprite);

    // Rising bokeh particles
    const pCount = 220;
    const pPos = new Float32Array(pCount * 3);
    const pCol = new Float32Array(pCount * 3);
    const palette = [new THREE.Color(0x34d399), new THREE.Color(0xfbbf24), new THREE.Color(0xffffff)];
    const pMeta: { speed: number; drift: number; amp: number }[] = [];
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 9.5;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 5.5;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.5;
      const c = palette[i % 3];
      pCol[i * 3] = c.r; pCol[i * 3 + 1] = c.g; pCol[i * 3 + 2] = c.b;
      pMeta.push({ speed: 0.004 + Math.random() * 0.007, drift: Math.random() * Math.PI * 2, amp: 0.002 + Math.random() * 0.003 });
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

    const bCanvas = document.createElement('canvas');
    bCanvas.width = 64; bCanvas.height = 64;
    const bCtx = bCanvas.getContext('2d')!;
    const bg = bCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
    bg.addColorStop(0, 'rgba(255,255,255,1)');
    bg.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, 0, 64, 64);

    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        size: 0.14,
        map: new THREE.CanvasTexture(bCanvas),
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(particles);

    let mouseX = 0, mouseY = 0;
    const onMove = (e: PointerEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 0.45;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 0.25;
    };
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('resize', onResize);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = performance.now() * 0.0014;
      shakeGroup.position.x = -0.35;
      shakeGroup.position.y = -0.15 + Math.sin(t * 1.4) * 0.08;
      shakeGroup.rotation.z = Math.sin(t * 1.4) * 0.035;
      shakeGroup.rotation.y = mouseX * 0.4;
      shakeGroup.rotation.x = mouseY * 0.25;

      const gScale = 5.0 + Math.sin(t * 0.9) * 0.35;
      glowSprite.scale.set(gScale, gScale, 1);

      const posAttr = pGeo.attributes.position;
      for (let i = 0; i < pCount; i++) {
        let py = posAttr.getY(i) + pMeta[i].speed;
        const px = posAttr.getX(i) + Math.sin(t + pMeta[i].drift) * pMeta[i].amp;
        if (py > 2.8) py = -2.8;
        posAttr.setXY(i, px, py);
      }
      posAttr.needsUpdate = true;
      renderer.render(scene, camera);
    };
    animate();

      cleanupScene = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('resize', onResize);
        renderer.dispose();
      };
      return true;
    };

    if (!init()) {
      pollId = setInterval(() => {
        if (init() && pollId) {
          clearInterval(pollId);
          pollId = null;
        }
      }, 50);
    }

    return () => {
      disposed = true;
      if (pollId) clearInterval(pollId);
      cleanupScene?.();
    };
  }, []);

  return <canvas id="canvas3d" ref={canvasRef} className={isIntro ? '' : 'faded'} />;
}
