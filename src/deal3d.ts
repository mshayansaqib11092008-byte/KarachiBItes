import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { $, isSoftwareGl } from './data';

interface DealCoinHandle {
  renderer: THREE.WebGLRenderer;
  pmrem: THREE.PMREMGenerator;
  envRT: THREE.WebGLRenderTarget | null;
  scene: THREE.Scene;
  ro: ResizeObserver;
  raf: number;
  el: HTMLElement;
  redrawFace: (pct: number, sublabel: string) => void;
  cleanup: () => void;
}

let D3: DealCoinHandle | null = null;

function drawCoinFace(
  ctx: CanvasRenderingContext2D,
  pct: number,
  sublabel: string,
  isBack = false
): void {
  const W = 512;
  ctx.clearRect(0, 0, W, W);

  if (!isBack) {
    const grad = ctx.createRadialGradient(170, 150, 20, 256, 256, 256);
    grad.addColorStop(0, '#fae0a8');
    grad.addColorStop(0.58, '#d49a45');
    grad.addColorStop(1, '#7a4b1e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(256, 256, 256, 0, Math.PI * 2);
    ctx.fill();

    // Inner milled border
    ctx.strokeStyle = '#3d220e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([6, 10]);
    ctx.strokeStyle = 'rgba(23,14,9,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(256, 256, 204, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#170e09';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 154px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(`${pct}%`, 256, 232);

    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#2d190d';
    ctx.fillText(sublabel.toUpperCase(), 256, 338);

    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText('KARACHI-BITES', 256, 126);
  } else {
    const grad = ctx.createRadialGradient(180, 160, 20, 256, 256, 256);
    grad.addColorStop(0, '#3a2214');
    grad.addColorStop(0.7, '#1c110b');
    grad.addColorStop(1, '#100906');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(256, 256, 256, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e6b96e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();

    // Central emblem square + K monogram
    ctx.fillStyle = '#e6b96e';
    ctx.fillRect(196, 152, 120, 120);
    ctx.strokeStyle = '#170e09';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(234, 178);
    ctx.lineTo(234, 246);
    ctx.moveTo(234, 212);
    ctx.lineTo(278, 176);
    ctx.moveTo(246, 206);
    ctx.lineTo(280, 248);
    ctx.stroke();

    ctx.fillStyle = '#e6b96e';
    ctx.textAlign = 'center';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('VERIFIED REWARD', 256, 326);
    ctx.fillStyle = '#d4b895';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('REDEEM IN RESTAURANT', 256, 366);
  }
}

export function stopDealCoin3D(): void {
  if (!D3) return;
  cancelAnimationFrame(D3.raf);
  D3.ro.disconnect();
  D3.cleanup();

  D3.scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.dispose();
      });
    }
  });
  if (D3.envRT) D3.envRT.dispose();
  if (D3.pmrem) D3.pmrem.dispose();
  try {
    D3.renderer.forceContextLoss();
  } catch {
    // ignore
  }
  D3.renderer.dispose();
  if (D3.renderer.domElement.parentNode) {
    D3.renderer.domElement.parentNode.removeChild(D3.renderer.domElement);
  }
  D3 = null;
}

export function updateDealCoin3D(pct: number, sublabel = 'GROUP DEAL'): void {
  if (D3) D3.redrawFace(pct, sublabel);
}

function createCoinRenderer(): THREE.WebGLRenderer {
  const configs: THREE.WebGLRendererParameters[] = [
    { antialias: true, alpha: true, powerPreference: 'high-performance' },
    { antialias: true, alpha: true },
    { antialias: false, alpha: true },
    { antialias: false, alpha: false },
  ];
  let lastErr: unknown;
  for (const cfg of configs) {
    try {
      const r = new THREE.WebGLRenderer(cfg);
      if (r && r.getContext()) return r;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('WebGL context unavailable');
}

export function initDealCoin3D(pct: number, sublabel = 'GROUP DEAL'): void {
  stopDealCoin3D();
  const el = $<HTMLElement>('#dealCoin3D');
  if (!el) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = createCoinRenderer();
  } catch {
    el.innerHTML = `<div class="coin"><div class="coin-in"><div class="coin-face f"><div><b>${pct}%</b><small>${sublabel}</small></div></div><div class="coin-face k"><div><small>Karachi-Bites</small></div></div></div></div>`;
    return;
  }

  const sw = isSoftwareGl(renderer);
  renderer.setPixelRatio(sw ? 1 : Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  el.innerHTML = '';
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  cam.position.set(0, 0.15, 5.2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT: THREE.WebGLRenderTarget | null = null;
  try {
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.9;
  } catch {
    // optional PMREM fallback
  }

  scene.add(new THREE.HemisphereLight(0xffe9c4, 0x2a1810, 1.0));
  const key = new THREE.DirectionalLight(0xfff1cf, 1.8);
  key.position.set(3, 5, 6);
  scene.add(key);
  const rimL = new THREE.PointLight(0xe6b96e, 1.4, 16);
  rimL.position.set(-4, -2, 3);
  scene.add(rimL);

  const coin = new THREE.Group();
  scene.add(coin);

  // Front & back face CanvasTextures
  const frontCv = document.createElement('canvas');
  frontCv.width = frontCv.height = 512;
  const frontCtx = frontCv.getContext('2d')!;
  drawCoinFace(frontCtx, pct, sublabel, false);
  const frontTex = new THREE.CanvasTexture(frontCv);
  frontTex.colorSpace = THREE.SRGBColorSpace;

  const backCv = document.createElement('canvas');
  backCv.width = backCv.height = 512;
  const backCtx = backCv.getContext('2d')!;
  drawCoinFace(backCtx, pct, sublabel, true);
  const backTex = new THREE.CanvasTexture(backCv);
  backTex.colorSpace = THREE.SRGBColorSpace;

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b96e,
    roughness: 0.22,
    metalness: 0.92,
  });

  // Coin core cylinder (oriented with flat faces along Z)
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.22, 0.18, 64),
    goldMat
  );
  core.rotation.x = Math.PI / 2;
  coin.add(core);

  // Outer milled rim ring
  const bezel = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.095, 16, 64),
    goldMat
  );
  coin.add(bezel);

  // Reeded edge notches around perimeter
  const reedCount = 48;
  const reedGeo = new THREE.BoxGeometry(0.03, 0.06, 0.2);
  for (let i = 0; i < reedCount; i++) {
    const a = (i / reedCount) * Math.PI * 2;
    const reed = new THREE.Mesh(reedGeo, goldMat);
    reed.position.set(Math.cos(a) * 1.29, Math.sin(a) * 1.29, 0);
    reed.rotation.z = a;
    coin.add(reed);
  }

  // Front and back discs
  const frontDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.16, 64),
    new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.3,
      metalness: 0.55,
    })
  );
  frontDisc.position.z = 0.096;
  coin.add(frontDisc);

  const backDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.16, 64),
    new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.35,
      metalness: 0.45,
    })
  );
  backDisc.rotation.y = Math.PI;
  backDisc.position.z = -0.096;
  coin.add(backDisc);

  // Orbiting mini spark accents
  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.014, 8, 64),
    new THREE.MeshStandardMaterial({
      color: 0xf2d297,
      roughness: 0.3,
      metalness: 0.9,
      transparent: true,
      opacity: 0.5,
    })
  );
  orbitRing.rotation.x = 1.15;
  orbitRing.rotation.y = 0.35;
  scene.add(orbitRing);

  const size = () => {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(el);
  size();

  let drag: { x: number; y: number } | null = null;
  let ry = 0;
  let rx = 0.12;
  let vy = 0;

  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX, y: e.clientY };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    ry += dx * 0.015;
    rx = Math.max(-0.55, Math.min(0.55, rx + dy * 0.01));
    vy = dx * 0.015;
  };
  const onUp = () => {
    drag = null;
  };

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);

  let t = 0;
  D3 = {
    renderer,
    pmrem,
    envRT,
    scene,
    ro,
    raf: 0,
    el,
    redrawFace: (nextPct: number, nextSub: string) => {
      drawCoinFace(frontCtx, nextPct, nextSub, false);
      frontTex.needsUpdate = true;
    },
    cleanup: () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
    },
  };

  const loop = () => {
    if (!D3) return;
    D3.raf = requestAnimationFrame(loop);
    if (!document.body.contains(el)) {
      stopDealCoin3D();
      return;
    }

    t += 0.016;
    if (!drag) {
      if (!still) ry += 0.01 + vy;
      else ry += vy;
      vy *= 0.94;
      rx += (0.08 - rx) * 0.04;
    }

    coin.rotation.y = ry;
    coin.rotation.x = rx;
    coin.position.y = still ? 0 : Math.sin(t * 1.8) * 0.06;
    orbitRing.rotation.z = still ? 0 : t * 0.35;

    cam.lookAt(0, 0, 0);
    renderer.render(scene, cam);
  };
  loop();
}
