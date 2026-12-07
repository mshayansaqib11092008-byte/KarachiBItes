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
  envRT: THREE.WebGLRenderTarget | null;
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

  // Base platter configuration
  const isDarkPlate = r.id === 'r_xanders';
  const isKolachi = r.id === 'r_kolachi';

  if (!isKolachi) {
    // Wide porcelain base plate with double gold inlaid rims
    const plateColor = isDarkPlate ? 0x1f1a16 : 0xfcf8f0;
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.15, 0.11, 48),
      std(plateColor, isDarkPlate ? 0.35 : 0.2, 0.06)
    );
    plate.position.y = 0.1;
    plate.receiveShadow = true;
    g.add(plate);

    // Outer polished gold rim
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.26, 0.028, 10, 48),
      std(0xe6b96e, 0.22, 0.92)
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.17;
    g.add(rim);

    // Inner gold filigree ring
    const innerRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.015, 8, 48),
      std(0xe6b96e, 0.22, 0.92)
    );
    innerRim.rotation.x = Math.PI / 2;
    innerRim.position.y = 0.165;
    g.add(innerRim);
  }

  if (r.id === 'r_haagen') {
    // =========================================================================
    // HÄAGEN-DAZS: LUXURY ICE CREAM SUNDAE COUPE & BIG PROMINENT ARTISAN DONUTS
    // =========================================================================

    // Crystal dessert coupe glass
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfcf9f2,
      roughness: 0.08,
      metalness: 0.04,
      transmission: 0.7,
      transparent: true,
      opacity: 0.88,
    });
    const coupeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.05, 24), glassMat);
    coupeBase.position.set(-0.3, 0.17, -0.2);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.32, 16), glassMat);
    stem.position.set(-0.3, 0.35, -0.2);
    const coupeBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.3, 0.38, 28), glassMat);
    coupeBowl.position.set(-0.3, 0.66, -0.2);
    g.add(coupeBase, stem, coupeBowl);

    // 3 Generous gourmet ice cream scoops
    const scoops: [number, number, number, number][] = [
      [-0.46, 0.86, -0.16, 0x341407], // Belgian Dark Chocolate
      [-0.14, 0.84, -0.16, 0xef3a64], // Wild Strawberry Cream
      [-0.3, 0.98, -0.32, 0xfdf4dc], // Madagascar Vanilla Bean
    ];
    scoops.forEach(([sx, sy, sz, col]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.23, 22, 18), std(col, 0.42, 0.02));
      s.position.set(sx, sy, sz);
      g.add(s);
    });

    // Dark vanilla bean specks on vanilla scoop
    for (let vb = 0; vb < 18; vb++) {
      const spk = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), std(0x221308, 0.8));
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI;
      spk.position.set(
        -0.3 + Math.sin(ph) * Math.cos(th) * 0.235,
        0.98 + Math.cos(ph) * 0.235,
        -0.32 + Math.sin(ph) * Math.sin(th) * 0.235
      );
      g.add(spk);
    }

    // Hot fudge chocolate drizzle trails dripping over scoops
    for (let i = 0; i < 5; i++) {
      const drip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.018, 0.22, 8),
        std(0x1e0b04, 0.15, 0.08)
      );
      drip.position.set(-0.42 + i * 0.08, 0.82 - (i % 3) * 0.03, -0.06 + (i % 2) * 0.04);
      drip.rotation.z = (i - 2) * 0.16;
      g.add(drip);
    }

    // Swirled mountain of fluffy whipped cream
    for (let k = 0; k < 4; k++) {
      const creamSwirl = new THREE.Mesh(
        new THREE.SphereGeometry(0.13 - k * 0.022, 14, 10),
        std(0xffffff, 0.25, 0.0)
      );
      creamSwirl.position.set(-0.3, 1.1 + k * 0.08, -0.2);
      g.add(creamSwirl);
    }

    // Glossy bright-red Maraschino Cherry with golden stem
    const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), std(0xd81024, 0.15, 0.1));
    cherry.position.set(-0.3, 1.44, -0.2);
    const cherryStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.18, 6), std(0xb8860b, 0.3, 0.8));
    cherryStem.position.set(-0.28, 1.55, -0.2);
    cherryStem.rotation.z = 0.35;
    g.add(cherry, cherryStem);

    // Pirouette chocolate-striped wafer roll stick
    const wafer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.95, 12),
      std(0x5a2d18, 0.5)
    );
    wafer.position.set(-0.19, 1.05, -0.06);
    wafer.rotation.set(0.35, 0.25, -0.48);
    g.add(wafer);

    // Golden waffle cone with embossed criss-cross lines on the side
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.19, 0.7, 18),
      std(0xc98c48, 0.65, 0.0)
    );
    cone.position.set(0.58, 0.28, -0.38);
    cone.rotation.set(0.42, 0, -2.35);
    g.add(cone);

    // -------------------------------------------------------------------------
    // BIG PROMINENT ARTISAN DONUTS ON THE PLATTER (PROPPED UPRIGHT TOWARDS USER)
    // -------------------------------------------------------------------------

    // DONUT 1: Artisan Belgian Dark Chocolate Glazed Donut with Rainbow Sprinkles
    const donut1 = new THREE.Group();
    donut1.position.set(0.48, 0.28, 0.24);
    donut1.rotation.set(-0.35, 0.32, 0.1); // Tilted upright toward camera
    g.add(donut1);

    const dough1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.14, 24, 48),
      std(0xde9e52, 0.55)
    );
    dough1.rotation.x = Math.PI / 2;
    donut1.add(dough1);

    const chocoGlaze = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.125, 24, 48),
      std(0x1e0b04, 0.12, 0.08)
    );
    chocoGlaze.rotation.x = Math.PI / 2;
    chocoGlaze.position.y = 0.042;
    donut1.add(chocoGlaze);

    // Thick chocolate glaze drips on Donut 1
    for (let dr = 0; dr < 6; dr++) {
      const drip = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 10, 8),
        std(0x1e0b04, 0.12, 0.08)
      );
      const a = (dr / 6) * Math.PI * 2;
      drip.position.set(Math.cos(a) * 0.38, -0.03 - (dr % 2) * 0.025, Math.sin(a) * 0.38);
      donut1.add(drip);
    }

    // 40 Bright Rainbow Sprinkles on Donut 1
    const rainbow = [0xff1493, 0x00f0ff, 0xffd700, 0x39ff14, 0xffffff, 0xff6600, 0xbf00ff];
    for (let s = 0; s < 40; s++) {
      const angle = (s / 40) * Math.PI * 2 + Math.random() * 0.12;
      const rad = 0.31 + (Math.random() - 0.5) * 0.12;
      const sp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.08, 6),
        std(rainbow[s % rainbow.length], 0.2)
      );
      sp.position.set(Math.cos(angle) * rad, 0.165, Math.sin(angle) * rad);
      sp.rotation.set(Math.PI / 2, Math.random() * Math.PI, Math.random() * Math.PI);
      donut1.add(sp);
    }

    // DONUT 2: Strawberry Pink Glazed Donut with Vanilla Royal Icing Drizzle & Pearls
    const donut2 = new THREE.Group();
    donut2.position.set(-0.48, 0.26, 0.32);
    donut2.rotation.set(-0.32, -0.32, 0.12); // Tilted upright toward camera
    g.add(donut2);

    const dough2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.13, 24, 44),
      std(0xe2a35a, 0.55)
    );
    dough2.rotation.x = Math.PI / 2;
    donut2.add(dough2);

    const pinkGlaze = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.112, 24, 44),
      std(0xf83271, 0.14, 0.06)
    );
    pinkGlaze.rotation.x = Math.PI / 2;
    pinkGlaze.position.y = 0.038;
    donut2.add(pinkGlaze);

    // Vanilla royal icing drizzle ribbons across strawberry donut
    for (let d = -5; d <= 5; d++) {
      const drizzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6),
        std(0xffffff, 0.22)
      );
      drizzle.position.set(d * 0.045, 0.155, (d % 2) * 0.035);
      drizzle.rotation.z = Math.PI / 3.2;
      donut2.add(drizzle);
    }

    // White candy pearl sprinkles on strawberry donut
    for (let p = 0; p < 18; p++) {
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), std(0xffffff, 0.15, 0.25));
      const pAngle = (p / 18) * Math.PI * 2 + 0.1;
      pearl.position.set(Math.cos(pAngle) * 0.32, 0.155, Math.sin(pAngle) * 0.32);
      donut2.add(pearl);
    }

    // DONUT 3: Golden Honey Glazed Cruller / Cinnamon Sugar in the center-front
    const donut3 = new THREE.Group();
    donut3.position.set(0.02, 0.22, 0.58);
    donut3.rotation.set(-0.25, 0.08, 0);
    g.add(donut3);

    const dough3 = new THREE.Mesh(
      new THREE.TorusGeometry(0.25, 0.095, 20, 36),
      std(0xde9845, 0.52)
    );
    dough3.rotation.x = Math.PI / 2;
    donut3.add(dough3);

    const honeyGlaze = new THREE.Mesh(
      new THREE.TorusGeometry(0.25, 0.078, 20, 36),
      std(0xd9822b, 0.18, 0.1)
    );
    honeyGlaze.rotation.x = Math.PI / 2;
    honeyGlaze.position.y = 0.028;
    donut3.add(honeyGlaze);

    // White sugar crystals on honey donut
    for (let sg = 0; sg < 14; sg++) {
      const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.016), std(0xffffff, 0.2, 0.3));
      const ca = (sg / 14) * Math.PI * 2;
      crystal.position.set(Math.cos(ca) * 0.24, 0.11, Math.sin(ca) * 0.24);
      crystal.rotation.set(Math.random(), Math.random(), Math.random());
      donut3.add(crystal);
    }

    // Sprinkles on the strawberry ice cream scoop
    for (let is = 0; is < 14; is++) {
      const spk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.07, 6),
        std(rainbow[is % rainbow.length], 0.22)
      );
      spk.position.set(
        -0.1 + (Math.random() - 0.5) * 0.28,
        1.0 + Math.random() * 0.12,
        -0.12 + (Math.random() - 0.5) * 0.25
      );
      spk.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      g.add(spk);
    }

    // Fresh cut ruby strawberries with leaves on plate
    for (const [stx, stz] of [
      [0.08, 0.44],
      [-0.18, 0.52],
      [0.72, 0.08],
    ]) {
      const berry = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 14), std(0xd81c34, 0.26));
      berry.position.set(stx, 0.21, stz);
      berry.rotation.set(0.42, 0, 0.5);
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.08, 6), std(0x287d32, 0.5));
      leaf.position.set(stx - 0.04, 0.19, stz - 0.045);
      g.add(berry, leaf);
    }
  } else if (r.id === 'r_xanders') {
    // =========================================================================
    // XANDER'S: CONTEMPORARY BISTRO CAST-IRON SKILLET STEAK & SHOESTRING FRIES
    // =========================================================================

    // Rustic dark wood sizzler underliner platter
    const woodUnderliner = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 0.98, 0.07, 40),
      std(0x382214, 0.72, 0.05)
    );
    woodUnderliner.position.set(-0.06, 0.17, -0.05);
    g.add(woodUnderliner);

    // Heavy cast iron sizzler skillet with long handle
    const iron = std(0x1a1918, 0.78, 0.45);
    const skillet = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.86, 0.15, 36), iron);
    skillet.position.set(-0.06, 0.23, -0.05);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.13), iron);
    handle.position.set(0.98, 0.29, -0.05);
    handle.rotation.z = 0.18;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 12), std(0xe6b96e, 0.3, 0.8));
    hole.position.set(1.26, 0.34, -0.05);
    g.add(skillet, handle, hole);

    // Thick marbled Prime Ribeye Steak
    const steak = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.26, 0.62),
      std(0x5a1e12, 0.6, 0.04)
    );
    steak.position.set(-0.16, 0.38, -0.05);
    steak.rotation.y = 0.2;
    g.add(steak);

    // Deep Diamond Cross-Hatch Charcoal Sear Grill Marks
    for (let i = -3; i <= 3; i++) {
      const char1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.024, 0.62),
        std(0x100402, 0.96)
      );
      char1.position.set(-0.16 + i * 0.12, 0.51, -0.05);
      char1.rotation.y = 0.65;
      g.add(char1);

      const char2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.024, 0.62),
        std(0x100402, 0.96)
      );
      char2.position.set(-0.16 + i * 0.12, 0.512, -0.05);
      char2.rotation.y = -0.45;
      g.add(char2);
    }

    // Melting garlic-herb compound butter medallion
    const butter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.17, 0.075, 18),
      std(0xffe26c, 0.28, 0.02)
    );
    butter.position.set(-0.12, 0.54, -0.05);
    g.add(butter);

    // Melting pool of herb butter dripping down steak
    const butterPool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.02, 16),
      std(0xffdc54, 0.22, 0.05)
    );
    butterPool.position.set(-0.12, 0.505, -0.05);
    g.add(butterPool);

    for (let f = 0; f < 10; f++) {
      const herb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), std(0x22781f, 0.6));
      herb.position.set(-0.18 + Math.random() * 0.14, 0.58, -0.1 + Math.random() * 0.1);
      g.add(herb);
    }

    // Stack of golden crispy shoestring french fries
    const fryMat = std(0xdfb44a, 0.62);
    for (let fi = 0; fi < 16; fi++) {
      const fry = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.072, 0.54), fryMat);
      fry.position.set(0.36 + (fi % 3) * 0.08, 0.35 + Math.floor(fi / 3) * 0.07, -0.18 + (fi % 2) * 0.18);
      fry.rotation.set((Math.random() - 0.5) * 0.32, fi * 0.38 - 0.6, (Math.random() - 0.5) * 0.22);
      g.add(fry);
    }

    // Blistered red vine cherry tomatoes
    for (let t = 0; t < 3; t++) {
      const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), std(0xdc1e14, 0.2, 0.05));
      tomato.position.set(-0.48 + t * 0.16, 0.38, 0.32);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6), std(0x2b7826, 0.5));
      stem.position.set(-0.48 + t * 0.16, 0.49, 0.32);
      g.add(tomato, stem);
    }

    // Whole roasted garlic bulb
    const garlic = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), std(0xe8dcc8, 0.65));
    garlic.scale.set(1.15, 0.85, 1.15);
    garlic.position.set(0.28, 0.35, 0.36);
    g.add(garlic);

    // Fresh aromatic rosemary branch
    const sprig = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.65, 8), std(0x286524, 0.7));
    sprig.position.set(-0.16, 0.53, 0.1);
    sprig.rotation.set(0.2, 0.8, 1.3);
    g.add(sprig);

    // White porcelain peppercorn sauce ramekin
    const ramekin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.14, 20), std(0xfdfdfd, 0.25));
    ramekin.position.set(-0.52, 0.28, -0.42);
    const jus = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16), std(0x38180c, 0.35));
    jus.position.set(-0.52, 0.34, -0.42);
    g.add(ramekin, jus);
  } else if (r.id === 'r_kolachi') {
    // =========================================================================
    // KOLACHI: DO DARYA SEASIDE SIZZLING BBQ SIGRI, SEEKH KEBABS & MUTTON RIBS
    // =========================================================================

    // Traditional hammered copper Karahi / Sigri grill base
    const copper = std(0xcb6e35, 0.26, 0.88);
    const sigri = new THREE.Mesh(
      new THREE.CylinderGeometry(0.98, 0.62, 0.32, 40),
      copper
    );
    sigri.position.set(0, 0.28, 0);
    g.add(sigri);

    // Twin ornate forged brass loop handles
    for (const sd of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.034, 10, 24), std(0xe6b96e, 0.2, 0.95));
      h.position.set(sd * 1.0, 0.42, 0);
      h.rotation.y = Math.PI / 2;
      g.add(h);
    }

    // Red-hot glowing charcoal ember bed
    const embers = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.86, 0.06, 32),
      new THREE.MeshStandardMaterial({
        color: 0x2e0c05,
        emissive: 0xff3b00,
        emissiveIntensity: 2.8,
        roughness: 0.9,
      })
    );
    embers.position.y = 0.41;
    g.add(embers);

    // Charcoal lumps on the ember bed
    for (let c = 0; c < 14; c++) {
      const coal = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.08 + (c % 3) * 0.03),
        new THREE.MeshStandardMaterial({
          color: 0x140502,
          emissive: 0xff2800,
          emissiveIntensity: (c % 2 === 0 ? 1.6 : 0.8),
          roughness: 0.95,
        })
      );
      const ca = (c / 14) * Math.PI * 2;
      coal.position.set(Math.cos(ca) * 0.55, 0.44, Math.sin(ca) * 0.55);
      g.add(coal);
    }

    // Heavy stainless steel grill grate bars
    const grateMat = std(0xd8dce2, 0.18, 0.92);
    for (let gr = -5; gr <= 5; gr++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.65, 8), grateMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.47, gr * 0.16);
      g.add(bar);
    }

    // -------------------------------------------------------------------------
    // 3 LARGE JUICY SEEKH KEBABS with authentic grill char rings & skewers
    // -------------------------------------------------------------------------
    const skewerMat = std(0xe8edf2, 0.12, 0.98);
    const kebabMat = std(0x6f2410, 0.58, 0.04);
    const charMat = std(0x100402, 0.96);

    [-0.24, 0.0, 0.24].forEach((kz, i) => {
      // Flat stainless steel skewer
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.8, 8), skewerMat);
      rod.rotation.z = Math.PI / 2;
      rod.rotation.y = (i - 1) * 0.11;
      rod.position.set(0, 0.58, kz);
      g.add(rod);

      // Skewer handle ring
      const ringHandle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 16), std(0xe6b96e, 0.2, 0.95));
      ringHandle.position.set(-0.94, 0.58, kz);
      ringHandle.rotation.y = Math.PI / 2;
      g.add(ringHandle);

      // Succulent Seekh Kebab minced meat cylinder
      const meat = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.11, 1.25, 20), kebabMat);
      meat.rotation.z = Math.PI / 2;
      meat.rotation.y = (i - 1) * 0.11;
      meat.position.set(0, 0.58, kz);
      g.add(meat);

      // Charcoal grill char rings on the kebab
      for (let c = -4; c <= 4; c++) {
        const ringChar = new THREE.Mesh(
          new THREE.TorusGeometry(0.118, 0.015, 6, 16),
          charMat
        );
        ringChar.rotation.y = Math.PI / 2;
        ringChar.position.set(c * 0.13, 0.58, kz + (i - 1) * 0.03 * c);
        g.add(ringChar);
      }

      // Fresh green cilantro coriander specks
      for (let cs = 0; cs < 6; cs++) {
        const speck = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), std(0x287d22, 0.5));
        speck.position.set(-0.4 + cs * 0.16, 0.69, kz + (Math.random() - 0.5) * 0.06);
        g.add(speck);
      }
    });

    // -------------------------------------------------------------------------
    // 2 SIZZLING BBQ MUTTON RIBS / CHOPS (CHAMP) WITH BONES
    // -------------------------------------------------------------------------
    const boneMat = std(0xeee7db, 0.6, 0.02);
    const chopMat = std(0x52150a, 0.45, 0.05);

    for (let ch = 0; ch < 2; ch++) {
      const chopGrp = new THREE.Group();
      chopGrp.position.set(-0.48 + ch * 0.38, 0.62, -0.48);
      chopGrp.rotation.set(0.3, ch * 0.5 - 0.25, -0.2);
      g.add(chopGrp);

      // Ivory Rib Bone Handle
      const ribBone = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.48, 10), boneMat);
      ribBone.rotation.z = 0.45;
      chopGrp.add(ribBone);

      // Thick juicy grilled mutton cutlet
      const ribMeat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.18), chopMat);
      ribMeat.position.set(-0.09, -0.06, 0);
      chopGrp.add(ribMeat);

      // Char marks on the rib meat
      for (let rc = -1; rc <= 1; rc++) {
        const charStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.2), charMat);
        charStrip.position.set(-0.09 + rc * 0.08, 0.07, 0);
        chopGrp.add(charStrip);
      }
    }

    // -------------------------------------------------------------------------
    // TANDOORI CHICKEN TIKKA BOTI SKEWER
    // -------------------------------------------------------------------------
    for (let b = 0; b < 4; b++) {
      const boti = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.16, 0.17),
        std(0xd93f12, 0.56)
      );
      boti.position.set(0.24 + b * 0.22, 0.68, -0.46);
      boti.rotation.set(0.3, b * 0.45, 0.2);
      g.add(boti);
    }
    const botiRod = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.4, 6), skewerMat);
    botiRod.rotation.z = Math.PI / 2;
    botiRod.position.set(0.55, 0.68, -0.46);
    g.add(botiRod);

    // Warm Folded Tandoori Naan bread with toasted blisters
    const naan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 0.05, 18, 1, false, 0, Math.PI * 0.78),
      std(0xdfb068, 0.65)
    );
    naan.position.set(0.52, 0.52, 0.28);
    naan.rotation.set(0.32, 0.85, -0.22);
    g.add(naan);

    // Black kalonji (nigella) seeds on naan
    for (let ns = 0; ns < 12; ns++) {
      const seed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), std(0x111111, 0.9));
      seed.position.set(0.46 + (Math.random() - 0.5) * 0.22, 0.57, 0.26 + (Math.random() - 0.5) * 0.2);
      g.add(seed);
    }

    // Sliced onion rings with red sumac
    for (let o = 0; o < 4; o++) {
      const onion = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 18), std(0xf6edf0, 0.38));
      onion.rotation.x = Math.PI / 2;
      onion.position.set(0.58, 0.5 + o * 0.028, 0.38 + o * 0.08);
      g.add(onion);
    }

    // 2 Blistered spicy green chilies (Pakistani Hari Mirch)
    for (let gc = 0; gc < 2; gc++) {
      const chili = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 10), std(0x24781a, 0.45));
      chili.rotation.set(Math.PI / 2, 0, 0.8 + gc * 0.3);
      chili.position.set(-0.56 - gc * 0.08, 0.52, 0.38 + gc * 0.12);
      const chiliTip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), std(0x100802, 0.88));
      chiliTip.position.set(-0.72 - gc * 0.08, 0.52, 0.52 + gc * 0.12);
      g.add(chili, chiliTip);
    }

    // Fresh yellow lemon wedge
    const lemon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12, 1, false, 0, Math.PI), std(0xf5d018, 0.28));
    lemon.rotation.set(Math.PI / 2, 0, 0.4);
    lemon.position.set(0.18, 0.52, 0.58);
    g.add(lemon);

    // Hammered copper Katori bowl with fresh Mint-Coriander Raita & dahi cream swirl
    const katori = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.16, 22), copper);
    katori.position.set(-0.28, 0.54, 0.52);
    const mint = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 18), std(0x2f7a3c, 0.45));
    mint.position.set(-0.28, 0.62, 0.52);
    const raitaSwirl = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.024, 6, 16), std(0xfdfcf8, 0.35));
    raitaSwirl.rotation.x = Math.PI / 2;
    raitaSwirl.position.set(-0.28, 0.635, 0.52);
    g.add(katori, mint, raitaSwirl);
  } else if (r.id === 'r_espresso') {
    // =========================================================================
    // ESPRESSO: ARTISANAL COFFEE, FRENCH CROISSANT & CARAMEL GLAZED DONUT
    // =========================================================================

    const cupMat = std(0xfcf8f0, 0.18, 0.08);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.38, 0.07, 32), cupMat);
    saucer.position.set(-0.25, 0.17, -0.1);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.38, 28), cupMat);
    cup.position.set(-0.25, 0.38, -0.1);
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 8, 20), cupMat);
    ear.position.set(-0.58, 0.4, -0.1);
    const crema = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24), std(0x783f1a, 0.42));
    crema.position.set(-0.25, 0.55, -0.1);
    const foamHeart = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), std(0xfcf9f4, 0.45));
    foamHeart.scale.set(1.35, 0.25, 1.05);
    foamHeart.position.set(-0.25, 0.565, -0.1);
    g.add(saucer, cup, ear, crema, foamHeart);

    // Golden French Butter Croissant
    const cro = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.13, 14, 24, Math.PI * 1.25),
      std(0xd28c3a, 0.58)
    );
    cro.rotation.set(Math.PI / 2, 0, -0.4);
    cro.position.set(0.4, 0.28, 0.22);
    g.add(cro);

    // Glazed Caramel Donut
    const don = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.135, 18, 32), std(0xdca562, 0.55));
    don.rotation.set(-0.35, 0.3, 0.1);
    don.position.set(0.46, 0.28, -0.34);
    const donGlaze = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.105, 18, 32, Math.PI * 1.5), std(0xab6420, 0.18, 0.1));
    donGlaze.rotation.set(Math.PI / 2, 0, 0.4);
    donGlaze.position.y = 0.04;
    don.add(donGlaze);
    g.add(don);

    // Roasted Coffee Beans on the plate
    for (let cb = 0; cb < 12; cb++) {
      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), std(0x321c12, 0.45));
      bean.scale.set(1.4, 0.8, 1.0);
      bean.position.set(-0.2 + (Math.random() - 0.5) * 0.9, 0.17, 0.36 + (Math.random() - 0.5) * 0.48);
      bean.rotation.set(Math.random(), Math.random(), Math.random());
      g.add(bean);
    }
  } else {
    // Custom restaurant cloche
    const palette = [0xe6b96e, 0xc0503a, 0x4f9a78, 0xb9852f];
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      std(palette[idx % palette.length], 0.32, 0.72)
    );
    dome.position.y = 0.14;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), std(0xe6b96e, 0.2, 0.9));
    knob.position.y = 0.68;
    g.add(dome, knob);
  }

  // Polished Brass Condiment Shaker on every plate
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.14, 0.18, 18),
    std(0xe6b96e, 0.25, 0.88)
  );
  cap.position.set(0.68, 0.22, -0.58);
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
  if (H3.envRT) H3.envRT.dispose();
  if (H3.pmrem) H3.pmrem.dispose();
  try {
    H3.renderer.forceContextLoss();
  } catch {
    // ignore
  }
  H3.renderer.dispose();
  if (H3.renderer.domElement.parentNode) {
    H3.renderer.domElement.parentNode.removeChild(H3.renderer.domElement);
  }
  H3 = null;
}

export function focusHeroRestaurant(id: string): void {
  if (H3) H3.focusById(id);
}

function createHeroRenderer(): THREE.WebGLRenderer {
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

export function initHero3D(onSelectRestaurant: (id: string) => void): void {
  stopHero3D();
  const el = $<HTMLElement>('#heroGL');
  if (!el) return;

  // Clean previous canvas or error banners while preserving .gl-tip
  el.querySelectorAll('canvas, .nogl3d').forEach((c) => c.remove());
  let tip = $<HTMLElement>('.gl-tip', el);
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'gl-tip';
    el.appendChild(tip);
  }

  const rs = S.restaurants;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = createHeroRenderer();
  } catch {
    const fallback = document.createElement('div');
    fallback.className = 'nogl3d';
    fallback.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center">
        <p style="margin:0;color:var(--sand);font-size:0.95rem">WebGL 3D preview is currently paused by browser context.</p>
        <button type="button" class="btn btn-sm btn-sage" id="heroRetryBtn" style="pointer-events:auto">Launch 3D Table</button>
      </div>`;
    el.insertBefore(fallback, el.firstChild);
    const retryBtn = fallback.querySelector<HTMLButtonElement>('#heroRetryBtn');
    if (retryBtn) {
      retryBtn.onclick = () => initHero3D(onSelectRestaurant);
    }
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
  let envRT: THREE.WebGLRenderTarget | null = null;
  try {
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;
  } catch {
    // PMREM optional fallback
  }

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

  // Floating center Deal Token medallion (Upright vertical gold coin / medallion)
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const ctx = cv.getContext('2d')!;
  const td = [...S.deals].filter((d) => d.active).sort((a, b) => b.pct - a.pct)[0];
  const pc = td ? td.pct : Math.max(0, ...rs.map(bestPct)) || 35;

  ctx.fillStyle = '#20130a';
  ctx.fillRect(0, 0, 512, 512);

  // Outer gold borders with decorative inlays
  ctx.strokeStyle = '#e6b96e';
  ctx.lineWidth = 16;
  ctx.strokeRect(18, 18, 476, 476);

  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 34, 444, 444);

  // Header
  ctx.fillStyle = '#e6b96e';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ KARACHI-BITES ★', 256, 88);

  // Big bold discount percentage
  ctx.fillStyle = '#f5d398';
  ctx.font = '800 164px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(`${pc}%`, 256, 248);

  // Subtitle & bank details
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GROUP DEAL TOKEN', 256, 320);

  ctx.fillStyle = '#e6b96e';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(td && td.banks[0] ? `${td.banks[0]} Verified` : 'Partner Banks', 256, 380);

  ctx.fillStyle = '#9e8c75';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Instant Table Discount', 256, 430);

  const tokenTex = new THREE.CanvasTexture(cv);
  tokenTex.colorSpace = THREE.SRGBColorSpace;
  const tkm = M(0xe6b96e, 0.22, 0.92);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tokenTex,
    roughness: 0.35,
    metalness: 0.18,
  });

  // Upright vertical medallion standing above turntable center
  const tk = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 1.68, 0.12),
    [tkm, tkm, tkm, tkm, faceMat, faceMat]
  );
  tk.position.y = 2.25;

  const tokenRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.032, 10, 48),
    M(0xf2cf8a, 0.2, 0.95)
  );
  tk.add(tokenRim);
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
  let activeFocusId = rs[0]?.id || '';
  const initAngle = plateAngles.get(activeFocusId);
  // Start with the primary restaurant dish directly in front facing the camera
  let yaw = initAngle !== undefined ? initAngle - Math.PI / 2 : 0;
  let targetYaw: number | null = null;
  let vel = 0;
  let moved = 0;
  let pauseAutoRotateUntil = performance.now() + 7000; // Showcase initial dish for 7s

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
    // Bring selected plate toward +Z facing camera: world angle = a - yaw => want a - yaw ≡ PI/2 (mod 2PI)
    const desired = a - Math.PI / 2;
    const diff = ((desired - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    targetYaw = yaw + diff;
    vel = 0;
    pauseAutoRotateUntil = performance.now() + 10000; // Keep selected dish front-and-center for 10s
  };

  let baseCamY = 3.6;
  let baseCamZ = 6.2;
  let userZoom = 0;

  function updateCam() {
    cam.position.set(0, baseCamY + userZoom * 0.45, baseCamZ + userZoom);
    cam.updateProjectionMatrix();
  }

  function size() {
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    cam.aspect = w / h;
    const isMobile = w < 520;
    // Perfectly framed gourmet perspective with comfortable headroom & plate margins
    baseCamY = isMobile ? 4.5 : 3.6;
    baseCamZ = isMobile ? 7.6 : 6.2;
    updateCam();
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
      pauseAutoRotateUntil = performance.now() + 6000;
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
    pauseAutoRotateUntil = performance.now() + 6000;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const onUp = () => {
    drag = null;
    pauseAutoRotateUntil = performance.now() + 6000; // Pause after user finishes manual rotating
    if (moved < 6 && hover) {
      onSelectRestaurant(String(hover.userData.id));
    }
  };

  const onLeave = () => {
    hover = null;
    if (tip) tip.style.opacity = '0';
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    userZoom = Math.max(-1.8, Math.min(2.8, userZoom + (e.deltaY > 0 ? 0.35 : -0.35)));
    updateCam();
  };

  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    stopHero3D();
  };
  const onContextRestored = () => {
    initHero3D(onSelectRestaurant);
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointerleave', onLeave);
  el.addEventListener('wheel', onWheel, { passive: false });
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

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
      el.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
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
    const now = performance.now();
    const isPaused = now < pauseAutoRotateUntil;

    if (targetYaw !== null) {
      const diff = targetYaw - yaw;
      yaw += diff * 0.08;
      if (Math.abs(diff) < 0.001) {
        yaw = targetYaw;
        targetYaw = null;
      }
    } else if (!still && !drag && !hover && !isPaused) {
      yaw += 0.0022 + vel;
      vel *= 0.92;
    } else if (!drag) {
      // Subtle gentle breathing movement while paused so the scene stays dynamic without spinning away
      yaw += (isPaused ? Math.sin(t * 1.5) * 0.0003 : 0) + vel;
      vel *= 0.92;
    }

    grp.rotation.y = yaw;
    grp.rotation.x += (P.y * 0.08 - grp.rotation.x) * 0.06;
    grp.rotation.z += (P.x * 0.06 - grp.rotation.z) * 0.06;

    picks.forEach((g) => {
      const s = g === hover || (targetYaw !== null && g.userData.id === activeFocusId) ? 1.15 : 1;
      g.scale.lerp(one.set(s, s, s), 0.15);
    });

    tk.rotation.y = still ? 0 : t * 0.85;
    tk.position.y = 2.25 + (still ? 0 : Math.sin(t * 1.6) * 0.12);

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

    // Center view comfortably on the gourmet dish with generous framing
    cam.lookAt(0, 0.45, 0.6);
    renderer.render(scene, cam);
  };

  loop();
}
