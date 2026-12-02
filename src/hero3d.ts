import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  $,
  $$,
  bestPct,
  esc,
  isSoftwareGl,
  ratingOf,
  S,
  type Restaurant,
} from './data';

interface Hero3DHandle {
  renderer: THREE.WebGLRenderer;
  pmrem: THREE.PMREMGenerator;
  envRT: THREE.WebGLRenderTarget;
  scene: THREE.Scene;
  ro: ResizeObserver;
  raf: number;
  el: HTMLElement;
  focusById: (id: string) => void;
  cleanupEvents: () => void;
}

let H3: Hero3DHandle | null = null;

function buildDishForRestaurant(r: Restaurant, idx: number): THREE.Group {
  const g = new THREE.Group();
  const std = (color: THREE.ColorRepresentation, roughness = 0.5, metalness = 0.05) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  // Porcelain or stoneware base plate
  const plateColor = r.id === 'r_xanders' ? 0x261f1b : 0xfbf3e4;
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.98, 0.78, 0.09, 44),
    std(plateColor, 0.28, 0.08)
  );
  plate.position.y = 0.09;
  g.add(plate);

  // Inner plate rim gold inlay
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.018, 8, 44),
    std(0xe6b96e, 0.25, 0.85)
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.14;
  g.add(rim);

  if (r.id === 'r_haagen') {
    // Dessert coupe glass + 3 ice cream scoops + waffle cone + cherry
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6ecd9,
      roughness: 0.12,
      metalness: 0.05,
      transmission: 0.35,
      transparent: true,
      opacity: 0.85,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 24), glassMat);
    base.position.y = 0.16;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 16), glassMat);
    stem.position.y = 0.28;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.24, 0.28, 28), glassMat);
    bowl.position.y = 0.48;
    g.add(base, stem, bowl);

    const scoops: [number, number, number, number][] = [
      [-0.17, 0.65, 0.1, 0x4b2618], // Belgian chocolate
      [0.18, 0.64, 0.08, 0xe88ba4], // Strawberry cheesecake
      [0.0, 0.78, -0.09, 0xf6ebd2], // Vanilla bean
    ];
    scoops.forEach(([sx, sy, sz, col]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 16), std(col, 0.48, 0.02));
      s.position.set(sx, sy, sz);
      g.add(s);
    });

    // Waffle cone tucked on side
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.56, 16),
      std(0xc88e4b, 0.72, 0.0)
    );
    cone.position.set(0.24, 0.92, -0.14);
    cone.rotation.set(0.35, 0, -2.55);
    g.add(cone);

    // Cherry + gold spoon
    const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), std(0xb92232, 0.2, 0.05));
    cherry.position.set(0.0, 1.03, -0.06);
    const spoon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.65, 8),
      std(0xe6b96e, 0.22, 0.9)
    );
    spoon.position.set(-0.34, 0.68, -0.12);
    spoon.rotation.set(0.18, 0, 0.42);
    g.add(cherry, spoon);
  } else if (r.id === 'r_xanders') {
    // Cast-iron skillet, ribeye steak, herb butter, potato wedges & brass candle
    const iron = std(0x1b1918, 0.75, 0.45);
    const skillet = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 0.11, 32), iron);
    skillet.position.y = 0.19;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.1), iron);
    handle.position.set(0.84, 0.23, 0);
    handle.rotation.z = 0.18;
    g.add(skillet, handle);

    const steak = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.18, 0.46),
      std(0x6c2b1e, 0.68, 0.04)
    );
    steak.position.set(-0.04, 0.31, 0.04);
    steak.rotation.y = 0.25;
    g.add(steak);

    // Sear stripes + herb butter pat
    for (let i = -2; i <= 2; i++) {
      const char = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.02, 0.44),
        std(0x220e09, 0.85)
      );
      char.position.set(-0.04 + i * 0.12, 0.405, 0.04);
      char.rotation.y = 0.25;
      g.add(char);
    }
    const butter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.055, 16),
      std(0xf2cf78, 0.35, 0.02)
    );
    butter.position.set(0.02, 0.425, 0.02);
    g.add(butter);

    // Potato wedges & rosemary sprig
    const wedgeMat = std(0xd19546, 0.72);
    [
      [-0.36, -0.26, 0.4],
      [-0.22, -0.34, -0.3],
      [0.24, -0.28, 0.9],
    ].forEach(([wx, wz, wr]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.24, 6), wedgeMat);
      w.position.set(wx, 0.28, wz);
      w.rotation.set(Math.PI / 2, wr, 0.2);
      g.add(w);
    });
    const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 8), std(0x3a6e38, 0.75));
    sprig.position.set(0.28, 0.3, 0.22);
    sprig.rotation.z = 1.1;
    g.add(sprig);
  } else if (r.id === 'r_kolachi') {
    // Copper BBQ karahi / sigri grill with glowing charcoal embers & skewers
    const copper = std(0xc9763c, 0.28, 0.86);
    const karahi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.36, 0.26, 32),
      copper
    );
    karahi.position.y = 0.27;
    g.add(karahi);

    // Dual brass handles
    for (const sd of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 18), std(0xe6b96e, 0.25, 0.88));
      h.position.set(sd * 0.68, 0.36, 0);
      h.rotation.y = Math.PI / 2;
      g.add(h);
    }

    // Glowing charcoal ember bed
    const embers = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.05, 24),
      new THREE.MeshStandardMaterial({
        color: 0x3b1208,
        emissive: 0xff5a1a,
        emissiveIntensity: 1.3,
        roughness: 0.9,
      })
    );
    embers.position.y = 0.39;
    g.add(embers);

    // Seekh kebab skewers & grilled prawns
    const skewerMat = std(0xd9d4c4, 0.25, 0.9);
    const kebabMat = std(0x8c3a1f, 0.62, 0.05);
    [-0.18, 0.02, 0.22].forEach((kz, i) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.35, 8), skewerMat);
      rod.rotation.z = Math.PI / 2;
      rod.rotation.y = (i - 1) * 0.16;
      rod.position.set(0, 0.48, kz);
      g.add(rod);

      const meat = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.72, 12), kebabMat);
      meat.rotation.z = Math.PI / 2;
      meat.rotation.y = (i - 1) * 0.16;
      meat.position.set(0, 0.48, kz);
      g.add(meat);
    });

    // Small copper chutney katori bowl
    const katori = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.12, 18), copper);
    katori.position.set(0.56, 0.2, 0.46);
    const mint = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16), std(0x2f7d44, 0.5));
    mint.position.set(0.56, 0.26, 0.46);
    g.add(katori, mint);
  } else if (r.id === 'r_espresso') {
    // Specialty coffee flat white cup on saucer + croissant + copper tamper
    const cupMat = std(0xfaf2e4, 0.22, 0.08);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.32, 0.05, 30), cupMat);
    saucer.position.set(-0.2, 0.16, 0.05);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.32, 28), cupMat);
    cup.position.set(-0.2, 0.34, 0.05);
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.026, 8, 18), cupMat);
    ear.position.set(-0.48, 0.35, 0.05);
    const crema = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 24), std(0x8d522a, 0.45));
    crema.position.set(-0.2, 0.495, 0.05);
    const foamHeart = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), std(0xfaf0df, 0.6));
    foamHeart.scale.set(1.2, 0.25, 1.0);
    foamHeart.position.set(-0.2, 0.51, 0.05);
    g.add(saucer, cup, ear, crema, foamHeart);

    // Golden croissant
    const cro = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.1, 12, 20, Math.PI * 1.15),
      std(0xc88438, 0.62)
    );
    cro.rotation.set(Math.PI / 2, 0, -0.4);
    cro.position.set(0.32, 0.24, 0.16);
    g.add(cro);

    // Copper espresso tamper
    const tamperBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 20), std(0xc9d1d6, 0.2, 0.9));
    tamperBase.position.set(0.22, 0.17, -0.32);
    const tamperGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.24, 16), std(0x4a2a18, 0.45));
    tamperGrip.position.set(0.22, 0.31, -0.32);
    g.add(tamperBase, tamperGrip);
  } else {
    // Generic custom restaurant cloche & plated dish
    const palette = [0xe6b96e, 0xc0503a, 0x4f9a78, 0xb9852f];
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      std(palette[idx % palette.length], 0.32, 0.72)
    );
    dome.position.y = 0.14;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), std(0xe6b96e, 0.2, 0.9));
    knob.position.y = 0.62;
    g.add(dome, knob);
  }

  // Brass side spice/condiment vessel on every plate
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.14, 16),
    std(0xe6b96e, 0.28, 0.85)
  );
  cap.position.set(0.58, 0.2, -0.5);
  g.add(cap);

  return g;
}

export function stopHero3D(): void {
  if (!H3) return;
  cancelAnimationFrame(H3.raf);
  H3.ro.disconnect();
  H3.cleanupEvents();

  H3.scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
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
  H3.envRT.dispose();
  H3.pmrem.dispose();
  H3.renderer.dispose();
  if (H3.renderer.domElement.parentNode) {
    H3.renderer.domElement.parentNode.removeChild(H3.renderer.domElement);
  }
  H3 = null;
}

export function focusHeroRestaurant(id: string): void {
  if (H3) H3.focusById(id);
}

export function initHero3D(onSelectRestaurant: (id: string) => void): void {
  stopHero3D();
  const el = $<HTMLElement>('#heroGL');
  if (!el) return;

  const rs = S.restaurants;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tip = $<HTMLElement>('.gl-tip', el);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    el.innerHTML =
      '<div class="nogl3d"><p>3D preview unavailable in this browser context. Use the directory cards below to explore.</p></div>';
    return;
  }

  const sw = isSoftwareGl(renderer);
  renderer.setPixelRatio(sw ? 1 : Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  el.insertBefore(renderer.domElement, el.firstChild);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 100);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.65;

  scene.add(new THREE.HemisphereLight(0xffe9c4, 0x26150c, 0.95));
  const keyLight = new THREE.DirectionalLight(0xfff0d0, 1.35);
  keyLight.position.set(4.5, 9, 5.5);
  scene.add(keyLight);
  const warmAccent = new THREE.PointLight(0xe6b96e, 1.4, 22);
  warmAccent.position.set(-3.5, 4.2, 3.2);
  scene.add(warmAccent);

  const M = (c: THREE.ColorRepresentation, ro = 0.6, me = 0) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: ro, metalness: me });

  const grp = new THREE.Group();
  scene.add(grp);

  // Dark walnut & burnished brass turntable base
  const top = new THREE.Mesh(new THREE.CylinderGeometry(4.25, 4.15, 0.34, 72), M(0x3a2415, 0.5, 0.06));
  grp.add(top);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.13, 14, 72), M(0xe6b96e, 0.26, 0.88));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.16;
  grp.add(rim);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.52, 0.04, 8, 72), M(0xe6b96e, 0.25, 0.92));
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.175;
  grp.add(innerRing);

  const centerPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.25, 0.14, 40),
    M(0x24150d, 0.45, 0.25)
  );
  centerPedestal.position.y = 0.22;
  grp.add(centerPedestal);

  const picks: THREE.Group[] = [];
  const plateAngles = new Map<string, number>();
  const n = Math.max(1, rs.length);

  rs.forEach((x, i) => {
    const a = (i / n) * Math.PI * 2 + 0.35;
    plateAngles.set(x.id, a);
    const dish = buildDishForRestaurant(x, i);
    dish.position.set(Math.cos(a) * 2.55, 0.18, Math.sin(a) * 2.55);
    dish.userData.id = x.id;
    dish.traverse((o) => {
      o.userData.grp = dish;
    });
    grp.add(dish);
    picks.push(dish);
  });

  // Floating center Deal Token medallion
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const ctx = cv.getContext('2d')!;
  const td = [...S.deals].filter((d) => d.active).sort((a, b) => b.pct - a.pct)[0];
  const pc = td ? td.pct : Math.max(0, ...rs.map(bestPct)) || 35;

  ctx.fillStyle = '#24150d';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#e6b96e';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.fillStyle = '#f2d297';
  ctx.font = '700 100px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${pc}%`, 128, 140);
  ctx.fillStyle = '#f6ecd9';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GROUP DEAL TOKEN', 128, 190);
  ctx.fillStyle = '#e6b96e';
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(td && td.banks[0] ? td.banks[0] : 'Partner Banks', 128, 220);

  const tokenTex = new THREE.CanvasTexture(cv);
  tokenTex.colorSpace = THREE.SRGBColorSpace;
  const tkm = M(0xe6b96e, 0.28, 0.85);
  const tk = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.1, 1.78),
    [tkm, tkm, new THREE.MeshStandardMaterial({ map: tokenTex, roughness: 0.42, metalness: 0.15 }), tkm, tkm, tkm]
  );
  tk.position.y = 1.78;
  scene.add(tk);

  const coins = Array.from({ length: 8 }, (_, i) => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.05, 24),
      M(0xe6b96e, 0.22, 0.92)
    );
    m.userData.o = i;
    scene.add(m);
    return m;
  });

  // Floating warm golden embers
  const N = 64;
  const pg = new THREE.BufferGeometry();
  const pp = new Float32Array(N * 3);
  const ps: number[] = [];
  for (let i = 0; i < N; i++) {
    pp[i * 3] = (Math.random() - 0.5) * 8;
    pp[i * 3 + 1] = Math.random() * 4.8;
    pp[i * 3 + 2] = (Math.random() - 0.5) * 8;
    ps.push(0.004 + Math.random() * 0.009);
  }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const embers = new THREE.Points(
    pg,
    new THREE.PointsMaterial({
      color: 0xffcf80,
      size: 0.065,
      transparent: true,
      opacity: 0.78,
    })
  );
  scene.add(embers);

  const ray = new THREE.Raycaster();
  const mp = new THREE.Vector2();
  const P = { x: 0, y: 0 };
  let hover: THREE.Group | null = null;
  let drag: { x: number } | null = null;
  let yaw = 0;
  let targetYaw: number | null = null;
  let activeFocusId = rs[0]?.id || '';
  let vel = 0;
  let moved = 0;

  const updateSwitcherUI = (id: string) => {
    $$<HTMLButtonElement>('.scene-switcher button').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.heroFocus === id);
    });
  };
  updateSwitcherUI(activeFocusId);

  const focusById = (id: string) => {
    const a = plateAngles.get(id);
    if (a === undefined) return;
    activeFocusId = id;
    updateSwitcherUI(id);
    // Bring plate toward +Z facing camera: world angle = a - yaw => want a - yaw ≡ PI/2 (mod 2PI)
    const desired = a - Math.PI / 2;
    const diff = ((desired - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    targetYaw = yaw + diff;
    vel = 0;
  };

  function size() {
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    cam.aspect = w / h;
    cam.position.set(0, w < 520 ? 10.2 : 8.2, w < 520 ? 7.6 : 6.7);
    cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(size);
  ro.observe(el);
  size();

  const hit = (e: PointerEvent) => {
    const b = el.getBoundingClientRect();
    mp.set(((e.clientX - b.left) / b.width) * 2 - 1, -(((e.clientY - b.top) / b.height) * 2 - 1));
    ray.setFromCamera(mp, cam);
    const h = ray.intersectObjects(picks, true)[0];
    return { h, b };
  };

  const onMove = (e: PointerEvent) => {
    const { h, b } = hit(e);
    P.x = mp.x;
    P.y = mp.y;
    if (drag) {
      const dx = e.clientX - drag.x;
      drag.x = e.clientX;
      moved += Math.abs(dx);
      yaw += dx * 0.008;
      vel = dx * 0.008;
      targetYaw = null;
    }
    hover = h ? ((h.object.userData.grp as THREE.Group) || null) : null;
    el.style.cursor = hover ? 'pointer' : drag ? 'grabbing' : 'grab';
    if (hover && tip) {
      const x = rs.find((q) => q.id === hover!.userData.id);
      if (x) {
        const rt = ratingOf(x.id);
        tip.innerHTML = `<b>${esc(x.name)}</b>${esc(x.category)} · ${rt.count ? `${rt.avg.toFixed(1)} ★` : 'new'} · up to ${bestPct(x)}% off`;
        tip.style.opacity = '1';
        tip.style.left = `${e.clientX - b.left}px`;
        tip.style.top = `${e.clientY - b.top}px`;
      }
    } else if (tip) {
      tip.style.opacity = '0';
    }
  };

  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX };
    moved = 0;
    targetYaw = null;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const onUp = () => {
    drag = null;
    if (moved < 6 && hover) {
      onSelectRestaurant(String(hover.userData.id));
    }
  };

  const onLeave = () => {
    hover = null;
    if (tip) tip.style.opacity = '0';
  };

  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    stopHero3D();
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointerleave', onLeave);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  let t = 0;
  const one = new THREE.Vector3(1, 1, 1);

  H3 = {
    renderer,
    pmrem,
    envRT,
    scene,
    ro,
    raf: 0,
    el,
    focusById,
    cleanupEvents: () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointerleave', onLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    },
  };

  const loop = () => {
    if (!H3) return;
    H3.raf = requestAnimationFrame(loop);
    if (!document.body.contains(el)) {
      stopHero3D();
      return;
    }

    t += 0.016;
    if (targetYaw !== null) {
      const diff = targetYaw - yaw;
      yaw += diff * 0.1;
      if (Math.abs(diff) < 0.002) {
        yaw = targetYaw;
        targetYaw = null;
      }
    } else if (!still && !drag && !hover) {
      yaw += 0.0028 + vel;
      vel *= 0.94;
    } else if (!drag) {
      yaw += vel;
      vel *= 0.94;
    }

    grp.rotation.y = yaw;
    grp.rotation.x += (P.y * 0.1 - grp.rotation.x) * 0.06;
    grp.rotation.z += (P.x * 0.08 - grp.rotation.z) * 0.06;

    picks.forEach((g) => {
      const s = g === hover || (targetYaw !== null && g.userData.id === activeFocusId) ? 1.18 : 1;
      g.scale.lerp(one.set(s, s, s), 0.15);
    });

    tk.rotation.y = still ? 0 : t * 0.85;
    tk.position.y = 1.82 + (still ? 0 : Math.sin(t * 1.6) * 0.14);

    coins.forEach((m) => {
      const a = t * 0.7 + (m.userData.o as number) * 0.785;
      m.position.set(Math.cos(a) * 3.9, 2.35 + Math.sin(a * 1.7) * 0.55, Math.sin(a) * 3.9);
      m.rotation.x = t * 2 + (m.userData.o as number);
    });

    const a = pg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      a.array[i * 3 + 1] += ps[i];
      if (a.array[i * 3 + 1] > 4.8) a.array[i * 3 + 1] = 0;
    }
    a.needsUpdate = true;

    cam.lookAt(0, 0.58, 0);
    renderer.render(scene, cam);
  };

  loop();
}
