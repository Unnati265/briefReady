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

    const leftHandGroup = new THREE.Group();
    const rightHandGroup = new THREE.Group();
    shakeGroup.add(leftHandGroup);
    shakeGroup.add(rightHandGroup);

    // LEFT: Client Arm + Cuff + Hand
    [
      { x: -1.10, y: -0.17, w: 0.72, op: 0.75 },
      { x: -1.80, y: -0.30, w: 0.72, op: 0.35 },
      { x: -2.50, y: -0.43, w: 0.72, op: 0.08 },
    ].forEach((seg) => {
      const a = wireBox(seg.w, 0.44, 0.44, 0xffffff, seg.op, 0x1e2024);
      a.position.set(seg.x, seg.y, 0);
      a.rotation.z = 0.18;
      leftHandGroup.add(a);
    });
    const clientCuff = wireBox(0.32, 0.5, 0.5, 0xfbbf24, 0.95, 0x2b2210);
    clientCuff.position.set(-0.65, -0.08, 0);
    clientCuff.rotation.z = 0.18;
    leftHandGroup.add(clientCuff);

    const clientPalm = wireBox(0.68, 0.48, 0.26, 0xffffff, 0.98, 0x26292e);
    clientPalm.position.set(-0.18, 0.02, 0.05);
    clientPalm.rotation.z = 0.08;
    leftHandGroup.add(clientPalm);

    for (let i = 0; i < 4; i++) {
      const f = wireBox(0.36, 0.1, 0.3, 0xffffff, 0.98, 0x2b2e33);
      f.position.set(0.14, 0.18 - i * 0.12, -0.02);
      f.rotation.z = -0.25;
      leftHandGroup.add(f);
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
      rightHandGroup.add(a);
    });
    const ownerCuff = wireBox(0.32, 0.5, 0.5, 0x34d399, 1.0, 0x103326);
    ownerCuff.position.set(0.65, -0.08, 0);
    ownerCuff.rotation.z = -0.18;
    rightHandGroup.add(ownerCuff);

    const ownerPalm = wireBox(0.68, 0.48, 0.26, 0x34d399, 1.0, 0x14382b);
    ownerPalm.position.set(0.18, -0.02, -0.05);
    ownerPalm.rotation.z = -0.08;
    rightHandGroup.add(ownerPalm);

    const ownerThumb = wireBox(0.34, 0.11, 0.2, 0x34d399, 1.0, 0x14382b);
    ownerThumb.position.set(-0.08, 0.26, 0.14);
    ownerThumb.rotation.z = 0.35;
    rightHandGroup.add(ownerThumb);

    for (let i = 0; i < 4; i++) {
      const f = wireBox(0.36, 0.1, 0.3, 0x34d399, 1.0, 0x14382b);
      f.position.set(-0.14, -0.18 + i * 0.11, 0.02);
      f.rotation.z = 0.22;
      rightHandGroup.add(f);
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

    // Tiny glowing flying BriefReady mini-bots behind the handshake (drifting like the original dots)
    function makeMiniBotTexture(glowHex: string, eyeHex: string) {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, 96, 96);

      // Soft ambient halo
      const halo = ctx.createRadialGradient(48, 50, 6, 48, 50, 44);
      halo.addColorStop(0, glowHex);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, 96, 96);

      // Antenna stem + glowing tip
      ctx.strokeStyle = eyeHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(48, 28);
      ctx.lineTo(48, 17);
      ctx.stroke();

      ctx.fillStyle = eyeHex;
      ctx.beginPath();
      ctx.arc(48, 15, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Sleek rounded bot head
      ctx.fillStyle = 'rgba(10, 20, 16, 0.92)';
      ctx.strokeStyle = eyeHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(24, 28, 48, 38, 11);
      ctx.fill();
      ctx.stroke();

      // Tiny side ears / thrusters
      ctx.fillStyle = eyeHex;
      ctx.fillRect(19, 41, 4, 12);
      ctx.fillRect(73, 41, 4, 12);

      // Two glowing eyes
      ctx.shadowColor = eyeHex;
      ctx.shadowBlur = 8;
      ctx.fillStyle = eyeHex;
      ctx.beginPath();
      ctx.arc(39, 47, 4.2, 0, Math.PI * 2);
      ctx.arc(57, 47, 4.2, 0, Math.PI * 2);
      ctx.fill();

      return new THREE.CanvasTexture(c);
    }

    const botTextures = [
      makeMiniBotTexture('rgba(16, 185, 129, 0.32)', '#34d399'),
      makeMiniBotTexture('rgba(251, 191, 36, 0.28)', '#fbbf24'),
      makeMiniBotTexture('rgba(226, 232, 240, 0.24)', '#f8fafc'),
    ];

    const botCount = 46;
    const botItems: {
      sprite: any;
      mat: any;
      speed: number;
      drift: number;
      amp: number;
      baseScale: number;
      tiltAmp: number;
    }[] = [];

    for (let i = 0; i < botCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: botTextures[i % botTextures.length],
        transparent: true,
        opacity: 0.55 + (i % 4) * 0.11,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const baseScale = 0.2 + (i % 5) * 0.045;
      sprite.scale.set(baseScale, baseScale, 1);
      sprite.position.set(
        (Math.random() - 0.5) * 9.8,
        (Math.random() - 0.5) * 5.8,
        -0.8 - Math.random() * 3.0
      );
      scene.add(sprite);
      botItems.push({
        sprite,
        mat,
        speed: 0.004 + Math.random() * 0.0065,
        drift: Math.random() * Math.PI * 2,
        amp: 0.002 + Math.random() * 0.0035,
        baseScale,
        tiltAmp: 0.08 + Math.random() * 0.12,
      });
    }

    let mouseX = 0, mouseY = 0;
    let smoothScrollY = window.scrollY || 0;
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
      const targetScroll = window.scrollY || 0;
      smoothScrollY += (targetScroll - smoothScrollY) * 0.14;

      // Active handshake zone: as user scrolls down a bit (20px..680px) before reaching workflow
      const enter = Math.min(1, Math.max(0, (smoothScrollY - 15) / 90));
      const exit = 1 - Math.min(1, Math.max(0, (smoothScrollY - 520) / 260));
      const shakePower = enter * exit;
      const shakeWave = Math.sin(smoothScrollY * 0.042);

      const idleY = Math.sin(t * 1.4) * 0.08;
      const idleRot = Math.sin(t * 1.4) * 0.035;
      const pumpY = shakeWave * 0.26 * shakePower;
      const pumpFlex = shakeWave * 0.11 * shakePower;

      // Both hands pump up & down together evenly (symmetrical wrist flex, no seesaw)
      leftHandGroup.position.y = pumpY;
      rightHandGroup.position.y = pumpY;
      leftHandGroup.rotation.z = pumpFlex;
      rightHandGroup.rotation.z = -pumpFlex;

      shakeGroup.position.x = -0.35;
      shakeGroup.position.y = -0.15 + idleY;
      shakeGroup.rotation.z = idleRot;
      shakeGroup.rotation.y = mouseX * 0.4;
      shakeGroup.rotation.x = mouseY * 0.25;

      const gScale = 5.0 + Math.sin(t * 0.9) * 0.35 + shakePower * 1.15;
      glowSprite.scale.set(gScale, gScale, 1);

      // Animate tiny glowing mini-bots rising and swaying like bokeh fireflies
      for (let i = 0; i < botItems.length; i++) {
        const b = botItems[i];
        let py = b.sprite.position.y + b.speed;
        const px = b.sprite.position.x + Math.sin(t * 1.1 + b.drift) * b.amp;
        if (py > 3.0) py = -3.0;
        b.sprite.position.set(px, py, b.sprite.position.z);
        b.mat.rotation = Math.sin(t * 1.6 + b.drift) * b.tiltAmp;
      }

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
