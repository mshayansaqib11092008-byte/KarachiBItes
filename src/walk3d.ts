import * as THREE from 'three';
import { syncTokenToCloud, syncSeatConfigToCloud } from './firebase';
import {
  $,
  $$,
  S as APP_STATE,
  BANKS,
  RS,
  TOKEN_DAYS,
  LS_KEY,
  allDiscs,
  barcodeSVG,
  drawTokenCanvas,
  esc,
  fmt,
  getEffectiveWalkTable,
  getMine,
  getWalkTableBlueprint,
  getWalkVoucherQuote,
  isSoftwareGl,
  makeCode,
  matchDeals,
  menu3d,
  pad,
  reloadState,
  save as saveAppState,
  setMine,
  setSeatOverride,
  theme3d,
  uid,
  type Branch,
  type Restaurant,
  type TokenMenuItem,
  type TokenRecord,
  type WalkTableBlueprint,
  type WalkTheme,
  type WalkZoneKey,
} from './data';

interface WalkTable {
  id: number;
  z: ZoneKey;
  x: number;
  zz: number;
  s: number;
  b: boolean;
  bookedSeats: number[];
  remainingSeats: number[];
  remainingCount: number;
  removed?: boolean;
  bp?: WalkTableBlueprint;
  y?: number;
  baseY?: number;
  g?: THREE.Group;
  ring?: THREE.Mesh;
  card?: THREE.Mesh;
  chairs?: THREE.Group[];
  seatRings?: THREE.Mesh[];
  reservedTag?: THREE.Mesh;
  lab?: THREE.Sprite;
}

type ZoneKey = WalkZoneKey;
type MoodKey = 'day' | 'sunset' | 'night';

interface ZoneMeta {
  n: string;
  p: number;
  tag: string;
}

export type WalkDealsCallback = (info: { rid: string; bid: string; n: number; tokenId?: string }) => void;

interface ActiveWalkSession {
  restId: string;
  branchId: string;
  onDeals?: WalkDealsCallback;
  lastBooking?: { rid: string; bid: string; n: number; tokenId?: string };
  disposeRoom: () => void;
  closeOverlay: () => void;
}

let WALK_SESSION: ActiveWalkSession | null = null;

const dineCode = (r: Restaurant): string =>
  (r.name.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'KB').toUpperCase();

const lockBodyScroll = () => {
  const n = Number(document.body.dataset.scrollLocks || '0') + 1;
  document.body.dataset.scrollLocks = String(n);
  document.body.style.overflow = 'hidden';
};

const unlockBodyScroll = () => {
  const n = Math.max(0, Number(document.body.dataset.scrollLocks || '0') - 1);
  document.body.dataset.scrollLocks = String(n);
  if (n === 0 && !document.querySelector('.modal-wrap') && !document.querySelector('#admin-root.open')) {
    document.body.style.overflow = '';
  }
};

export function walkClose(): void {
  if (!WALK_SESSION) return;
  WALK_SESSION.closeOverlay();
  WALK_SESSION = null;
}

export function walkOpen(restId?: string, onDeals?: WalkDealsCallback): void {
  if (!APP_STATE.restaurants.length) return;
  const r = RS(restId || '') || APP_STATE.restaurants[0];
  if (WALK_SESSION) {
    WALK_SESSION.disposeRoom();
    const old = $<HTMLElement>('.walk-ov');
    if (old) old.remove();
    unlockBodyScroll();
    WALK_SESSION = null;
  }

  const ov = document.createElement('div');
  ov.className = 'walk-ov';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', 'Interactive 3D Dining Room');

  ov.innerHTML = `
    <div class="walk-bar">
      <div class="walk-bar-top">
        <span class="wt">Karachi<b>-Bites</b></span>
        <button type="button" class="wx" id="walkX">Close 3D</button>
      </div>
      <div class="walk-tabs">
        ${APP_STATE.restaurants
          .map(
            (x) =>
              `<button type="button" data-w="${esc(x.id)}" class="${x.id === r.id ? 'on' : ''}">${esc(x.name)}</button>`
          )
          .join('')}
      </div>
      <div class="walk-bar-bot">
        <label class="sr" for="walkBranch">Branch you plan to visit</label>
        <select id="walkBranch"></select>
      </div>
    </div>
    <div class="walk-stage" id="walkStage">
      <div class="walk-canvas" id="walkCanvas"></div>
      <div class="walk-vig"></div>
      <div class="walk-badge" id="walkBadge"></div>
      <div class="walk-mobile-dpad" aria-label="Movement Controls">
        <div class="dpad-row">
          <button type="button" data-dir="w" aria-label="Forward">▲</button>
        </div>
        <div class="dpad-row">
          <button type="button" data-dir="a" aria-label="Left">◀</button>
          <button type="button" data-dir="s" aria-label="Backward">▼</button>
          <button type="button" data-dir="d" aria-label="Right">▶</button>
        </div>
      </div>
      <div class="walk-intro" id="walkIntro">
        <div>
          <h2 id="walkIntroTitle"></h2>
          <p id="walkIntroSub"></p>
        </div>
        <button class="btn btn-primary" id="walkEnter" type="button">Walk in</button>
      </div>
      <div class="walk-seatbar" id="walkSeatbar">
        <div class="nm" id="walkBn"></div>
        <button class="btn btn-sm" id="walkBc" type="button">Clear</button>
        <button class="btn btn-sm" id="walkSit" type="button">Sit here</button>
        <button class="btn btn-sm" id="walkSeatMenu" type="button">Menu / Deals</button>
        <button class="btn btn-sm btn-primary" id="walkBr" type="button">Confirm Seats &amp; Voucher</button>
      </div>
      <div class="walk-sitbar" id="walkSitbar">
        <span>You’re seated</span>
        <button class="btn btn-sm" id="walkLook" type="button">Look at the view</button>
        <button class="btn btn-sm btn-primary" id="walkUp" type="button">Stand up</button>
      </div>
      <aside class="walk-plan-panel" id="walkPlanPanel">
        <h3>Choose your table</h3>
        <p class="sub" id="walkPsub" style="color:var(--sand);font-size:0.8rem"></p>
        <ul class="walk-zl" id="walkZl"></ul>
        <button class="btn btn-sm btn-block" id="walkRt" type="button" style="margin-bottom:8px">Show rooftop</button>
        <button class="btn btn-sm btn-primary btn-block" id="walkBack" type="button">← Back to walking</button>
      </aside>
      <div id="walkChips"></div>
      <div class="walk-tip" id="walkTip"></div>
      <div class="walk-bridge" id="walkBridge"></div>
      <div class="walk-dock-wrap" id="walkDockWrap">
        <button class="walk-dock-toggle" id="walkDockToggle" type="button">Hide controls ▾</button>
        <div class="walk-dock" id="walkDock">
          <div class="walk-mood" role="group" aria-label="Time of day">
            <button type="button" data-m="day">Day</button>
            <button type="button" data-m="sunset" aria-pressed="true">Sunset</button>
            <button type="button" data-m="night">Night</button>
          </div>
          <div class="walk-gpill" title="Party size">
            <span>Guests</span>
            <button type="button" id="walkGm" aria-label="Fewer guests">−</button>
            <b id="walkGn">3</b>
            <button type="button" id="walkGp" aria-label="More guests">+</button>
          </div>
          <select class="wk-sel" id="walkWd" aria-label="Visit date"></select>
          <select class="wk-sel" id="walkWt" aria-label="Visit time"></select>
          <select class="wk-sel" id="walkViews" aria-label="Camera views"></select>
          <button type="button" class="wk-btn" id="walkPv">Floor plan (M)</button>
          <button type="button" class="wk-btn" id="walkOrderBtn">Menu (O)</button>
          <button type="button" class="wk-btn" id="walkBarBtn">Drinks (B)</button>
          <button type="button" class="wk-btn" id="walkMl" aria-pressed="true">Mouse look</button>
          <button type="button" class="wk-btn" id="walkSnd" aria-pressed="false" aria-label="Ambient sound">♪</button>
        </div>
      </div>
      <div class="walk-veil" id="walkVeil">
        <div class="walk-sheet" id="walkSheet" role="dialog" aria-modal="true" aria-label="Reservation and menu"></div>
      </div>
    </div>
  `;

  document.body.appendChild(ov);
  lockBodyScroll();

  let roomDispose: () => void = () => {};

  const closeOverlay = () => {
    roomDispose();
    ov.remove();
    unlockBodyScroll();
  };

  const dockWrap = $<HTMLElement>('#walkDockWrap', ov)!;
  const dockToggle = $<HTMLButtonElement>('#walkDockToggle', ov)!;
  dockToggle.onclick = () => {
    const collapsed = dockWrap.classList.toggle('collapsed');
    dockToggle.textContent = collapsed ? 'Controls & Views ▴' : 'Hide controls ▾';
  };

  const loadRestaurant = (targetId: string) => {
    const rest = RS(targetId) || APP_STATE.restaurants[0];
    if (!rest) return;
    roomDispose();
    const branchSel = $<HTMLSelectElement>('#walkBranch', ov)!;
    branchSel.innerHTML = rest.branches
      .map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`)
      .join('');
    $$<HTMLButtonElement>('.walk-tabs button', ov).forEach((b) =>
      b.classList.toggle('on', b.dataset.w === rest.id)
    );
    $<HTMLElement>('#walkBridge', ov)!.classList.remove('on');
    if (WALK_SESSION) {
      WALK_SESSION.restId = rest.id;
      WALK_SESSION.branchId = branchSel.value;
    }
    const getBranch = (): Branch | undefined =>
      rest.branches.find((b) => b.id === branchSel.value) || rest.branches[0];
    branchSel.onchange = () => {
      if (WALK_SESSION) WALK_SESSION.branchId = branchSel.value;
      ov.dispatchEvent(new CustomEvent('kb-branch-change'));
    };
    roomDispose = mountDiningRoom(ov, rest, getBranch, (booking) => {
      if (!WALK_SESSION) return;
      const bid = branchSel.value || (rest.branches[0]?.id ?? '');
      WALK_SESSION.lastBooking = { rid: rest.id, bid, n: booking.guests, tokenId: booking.tokenId };
      const br = $<HTMLElement>('#walkBridge', ov)!;
      br.innerHTML = `
        <h3>Voucher Confirmed · ${booking.pct}% Off</h3>
        <p><b>${esc(booking.code)}</b> · ${esc(booking.zone)}, Table ${booking.table} (${esc(booking.seatsLabel)}) · ${esc(booking.date)} ${esc(booking.time)}</p>
        <p>${booking.menuCount ? `Pre-ordered <b>${booking.menuCount} dish${booking.menuCount === 1 ? '' : 'es'}</b> with your guaranteed website discount.` : `Your table seats are confirmed with <b>${booking.pct}% off</b> your bill.`}</p>
        <div class="row">
          <button class="btn btn-sm btn-primary" id="walkSeeDeals" type="button">View saved voucher</button>
          <button class="btn btn-sm" id="walkStay" type="button">Keep exploring</button>
        </div>`;
      br.classList.add('on');
      $<HTMLButtonElement>('#walkSeeDeals', br)!.onclick = () => {
        if (onDeals && WALK_SESSION?.lastBooking) {
          onDeals(WALK_SESSION.lastBooking);
        }
      };
      $<HTMLButtonElement>('#walkStay', br)!.onclick = () => br.classList.remove('on');
    });
    if (WALK_SESSION) WALK_SESSION.disposeRoom = roomDispose;
  };

  $$<HTMLButtonElement>('.walk-tabs button', ov).forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.w || '';
      if (id && WALK_SESSION && WALK_SESSION.restId !== id) {
        loadRestaurant(id);
      }
    };
  });

  $<HTMLButtonElement>('#walkX', ov)!.onclick = () => walkClose();

  WALK_SESSION = {
    restId: r.id,
    branchId: r.branches[0]?.id || '',
    onDeals,
    disposeRoom: () => roomDispose(),
    closeOverlay,
  };

  loadRestaurant(r.id);
  $<HTMLButtonElement>('#walkX', ov)?.focus();
}

/* =====================================================================
   MOUNT THREE.JS DINING ROOM
   ===================================================================== */
function mountDiningRoom(
  ov: HTMLElement,
  restaurant: Restaurant,
  getBranch: () => Branch | undefined,
  onBooking: (info: {
    code: string;
    tokenId: string;
    pct: number;
    seatsLabel: string;
    menuCount: number;
    zone: string;
    table: number;
    date: string;
    time: string;
    guests: number;
  }) => void
): () => void {
  const stage = $<HTMLElement>('#walkStage', ov)!;
  const glHost = $<HTMLElement>('#walkCanvas', ov)!;
  glHost.innerHTML = '';

  const TH: WalkTheme = theme3d(restaurant);
  const kScale = (+restaurant.avgBill || 3200) / 3200;
  const codePrefix = dineCode(restaurant);
  const MN = menu3d(restaurant);

  // Badge + intro copy
  const introEl = $<HTMLElement>('#walkIntro', ov)!;
  introEl.classList.remove('off');
  $<HTMLElement>('#walkIntroTitle', ov)!.textContent = restaurant.name;
  $<HTMLElement>('#walkIntroSub', ov)!.textContent =
    restaurant.about || 'Walk through the dining room, inspect the view, and reserve your table.';
  $<HTMLElement>('#walkBadge', ov)!.innerHTML = `
    <b>${esc(restaurant.name)} · ${esc(TH.viewLabel)}</b>
    <span>WASD walk · Click chair to select · E reserve · F sit · O menu · M plan</span>
  `;

  const seaside = TH.kind === 'seaside';
  const parlour = TH.deco === 'parlour';
  const bistro = restaurant.id === 'r_xanders';
  const barBtnEl = $<HTMLButtonElement>('#walkBarBtn', ov);
  if (barBtnEl) barBtnEl.textContent = parlour ? 'Ice Cream (B)' : bistro ? 'Coffee & Bar (B)' : 'Drinks (B)';

  const Zn: Record<ZoneKey, ZoneMeta> = {
    window: {
      n: seaside ? 'Sea-View Windows' : bistro ? 'Sunny Window Bistro' : 'Window Tables',
      p: 5850,
      tag: seaside
        ? 'Tall glass looking out across Do Darya waves.'
        : bistro
          ? 'Crittall steel glass bays overlooking the outdoor terrace.'
          : 'Tall windows onto the terrace.',
    },
    dining: {
      n: bistro ? 'Bistro & Communal Hall' : 'Dining Room',
      p: 3900,
      tag: bistro
        ? 'Warm oak 2-tops, 4-tops & social communal tables surrounded by indoor greenery.'
        : 'Pendant light, cane chairs, signature seating.',
    },
    lounge: {
      n: bistro ? 'Cognac Banquettes' : 'Banquette Lounge',
      p: 3250,
      tag: bistro ? 'Cushioned leather booths along the exposed brick & art gallery wall.' : 'Deep banquettes along the wall.',
    },
    bar: {
      n: parlour ? 'Ice Cream Area' : bistro ? 'Coffee & Grab-and-Go' : 'Bar Counter',
      p: 1950,
      tag: parlour
        ? 'Chilled gelato tubs, Belgian waffle press, shakes & creamery seating.'
        : bistro
          ? 'Espresso station, cold-brew & pastry vitrine, glassware and counter stools.'
          : 'Back-lit niches and walnut counter.',
    },
    terrace: {
      n: seaside ? 'Sea-Side Deck' : 'Garden Terrace',
      p: 6500,
      tag: seaside
        ? 'Open air on the wooden stilt deck right above the Arabian Sea.'
        : 'Open air, down the steps, on the terrace deck.',
    },
    cabana: {
      n: seaside ? 'Do Darya Pier Cabanas' : 'Garden Pavilion',
      p: 19500,
      tag: seaside
        ? 'Private seaside canopies perched over the surf.'
        : 'A private canopy on the lawn.',
    },
    roof: { n: 'Rooftop Lounge', p: 8500, tag: 'Under string lights above the skyline.' },
  };
  (Object.values(Zn) as ZoneMeta[]).forEach((z) => {
    z.p = Math.max(50, Math.round((z.p * kScale) / 50) * 50);
  });

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dateOf = (i: number) => {
    const d = new Date(Date.now() + i * 864e5);
    return `${DAYS[d.getDay()]}, ${d.getDate()} ${d.toLocaleString('en', { month: 'short' })}`;
  };
  const inr = (n: number) => fmt(n);

  const S = {
    g: 3,
    time: '18:30',
    date: 0,
    sel: null as WalkTable | null,
    seat: 1,
    seats: [1] as number[],
    occ: 'None',
    plan: false,
    intro: true,
    go: 0,
    goto: null as { x: number; z: number } | null,
    sitting: false,
    stand: { x: 23.5, y: 1.7, z: 2.6, yaw: Math.PI / 2, pitch: 0.03 },
    sitYaw: 0,
    look: false,
    lvl: 0,
    hh: 0,
    roofPlan: false,
    zone: null as ZoneKey | null,
    fly: 0,
    sp: 0,
    barBusy: 0,
    ml: true,
    noLock: false,
    rel: 0,
    grab: null as WalkTable | null,
    mx: undefined as number | undefined,
    my: undefined as number | undefined,
    over: false,
  };

  let R: THREE.WebGLRenderer;
  try {
    const configs: THREE.WebGLRendererParameters[] = [
      { antialias: true, powerPreference: 'high-performance' },
      { antialias: true },
      { antialias: false },
    ];
    let candidate: THREE.WebGLRenderer | null = null;
    let lastErr: unknown;
    for (const cfg of configs) {
      try {
        candidate = new THREE.WebGLRenderer(cfg);
        if (candidate && candidate.getContext()) break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!candidate) throw lastErr || new Error('WebGL unavailable');
    R = candidate;
  } catch {
    glHost.innerHTML =
      '<div class="nogl3d"><p>WebGL could not initialize for the 3D dining room.</p></div>';
    return () => {};
  }
  const sw = isSoftwareGl(R);
  R.setPixelRatio(sw ? 1 : Math.min(devicePixelRatio, 2));
  R.shadowMap.enabled = !sw;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  glHost.appendChild(R.domElement);
  const maxAniso = Math.min(8, R.capabilities.getMaxAnisotropy() || 1);
  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    glHost.innerHTML =
      '<div class="nogl3d"><p>3D display paused — switch view or reopen Walk-in 3D to restore.</p></div>';
  };
  R.domElement.addEventListener('webglcontextlost', onContextLost);

  const sc = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(66, 1, 0.1, 180);
  cam.rotation.order = 'YXZ';
  sc.background = new THREE.Color('#120c09');

  const texturesToDispose: THREE.Texture[] = [];
  const FX: ((now: number, dt: number) => void)[] = [];
  const cv = (
    w: number,
    h: number,
    f: (g: CanvasRenderingContext2D, w: number, h: number) => void
  ): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    f(c.getContext('2d')!, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    texturesToDispose.push(t);
    return t;
  };

  const M = (c: THREE.ColorRepresentation, r = 0.8, m = 0) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

  const occ: THREE.Object3D[] = [];
  const bx = (
    w: number,
    h: number,
    d: number,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    p: THREE.Object3D = sc
  ) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    occ.push(o);
    return o;
  };
  const cy = (
    r1: number,
    r2: number,
    h: number,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    p: THREE.Object3D = sc,
    s = 20
  ) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, s), m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  };

  const wood = M(TH.wood, 0.55);
  const plas = M(TH.wall, 0.95);
  const cane = M(TH.cane, 0.7);
  const vel = M(TH.vel, 0.95);
  const rust = M(TH.rust, 0.95);
  const brass = M(TH.brass, 0.28, 0.84);
  const glow = new THREE.MeshStandardMaterial({
    color: '#c98f3d',
    emissive: '#ffb45e',
    emissiveIntensity: 0,
  });
  const candle = new THREE.MeshStandardMaterial({
    color: '#ffe2a8',
    emissive: '#ffc46a',
    emissiveIntensity: 0,
  });
  const glB = new THREE.MeshStandardMaterial({
    color: '#e8f6ff',
    transparent: true,
    opacity: 0.4,
    roughness: 0.05,
    metalness: 0.3,
    depthWrite: false,
  });

  // Floor (marble/stone checkerboard with brass grout)
  const mt = cv(512, 512, (g, w, h) => {
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        g.fillStyle = (x + y) % 2 ? TH.f1 : TH.f2;
        g.fillRect(x * 128, y * 128, 128, 128);
        for (let k = 0; k < 6; k++) {
          g.strokeStyle = (x + y) % 2 ? '#b9a98a55' : '#6b5a4a44';
          g.lineWidth = 1 + Math.random() * 2;
          g.beginPath();
          g.moveTo(x * 128 + Math.random() * 128, y * 128);
          g.bezierCurveTo(
            x * 128 + Math.random() * 128,
            y * 128 + 40,
            x * 128 + Math.random() * 128,
            y * 128 + 90,
            x * 128 + Math.random() * 128,
            y * 128 + 128
          );
          g.stroke();
        }
      }
    }
    g.strokeStyle = TH.brass;
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(i * 128, 0);
      g.lineTo(i * 128, h);
      g.moveTo(0, i * 128);
      g.lineTo(w, i * 128);
      g.stroke();
    }
  });
  mt.wrapS = mt.wrapT = THREE.RepeatWrapping;
  mt.repeat.set(7, 3.5);
  const fl = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 14),
    new THREE.MeshStandardMaterial({ map: mt, roughness: 0.35 })
  );
  fl.rotation.x = -Math.PI / 2;
  fl.position.x = -4;
  fl.receiveShadow = true;
  sc.add(fl);

  // Ceiling & beams
  const ceil = new THREE.Group();
  sc.add(ceil);
  bx(28, 0.3, 5.6, wood, -4, 5.15, -4.2, ceil);
  bx(28, 0.3, 5.6, wood, -4, 5.15, 4.2, ceil);
  bx(25.9, 0.3, 2.8, wood, -2.95, 5.15, 0, ceil);
  for (let i = 0; i < 8; i++) bx(0.3, 0.45, 14, M('#3e2315', 0.6), -14 + i * 3, 4.8, 0, ceil);
  for (let i = 0; i < 4; i++) bx(25.8, 0.3, 0.3, M('#3e2315', 0.6), -2.9, 4.85, -5 + i * 3.3, ceil);

  // Structural walls + double glass entry doors
  bx(28, 5, 0.3, plas, -4, 2.5, -7.15);
  bx(0.3, 5, 14, plas, -18.15, 2.5, 0);
  bx(0.3, 5, 6, plas, 10.15, 2.5, -4);
  bx(0.3, 5, 6, plas, 10.15, 2.5, 4);
  bx(0.3, 2.4, 2, plas, 10.15, 3.8, 0);
  bx(0.3, 0.3, 2, wood, 10.15, 2.65, 0);

  const glassM = new THREE.MeshStandardMaterial({
    color: '#a9d0d8',
    transparent: true,
    opacity: 0.2,
    roughness: 0.1,
    metalness: 0.3,
    depthWrite: false,
  });
  let doorO = 0;
  const dkMat = M('#1a1410', 0.4);
  const dl = [-1, 1].map((sd) => {
    const g = new THREE.Group();
    g.position.set(10.15, 0, sd * 0.5);
    sc.add(g);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.4, 0.96), glassM);
    p.position.y = 1.25;
    g.add(p);
    bx(0.08, 0.1, 1, dkMat, 0, 0.05, 0, g);
    bx(0.08, 0.1, 1, dkMat, 0, 2.5, 0, g);
    bx(0.08, 2.5, 0.05, dkMat, 0, 1.25, 0.48, g);
    bx(0.08, 2.5, 0.05, dkMat, 0, 1.25, -0.48, g);
    bx(0.05, 1, 0.04, brass, 0.05, 1.2, -sd * 0.4, g);
    return g;
  });
  bx(0.14, 2.6, 0.1, dkMat, 10.15, 1.3, 1.03);
  bx(0.14, 2.6, 0.1, dkMat, 10.15, 1.3, -1.03);
  bx(0.14, 0.2, 2.2, dkMat, 10.15, 2.55, 0);
  bx(1.8, 0.1, 3.2, M('#2a1d15', 0.5), 10.9, 2.8, 0);

  // Exterior restaurant fascia sign
  const fcTex = cv(1024, 376, (g, w, h) => {
    g.fillStyle = TH.sign;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#00000030';
    for (let i = 0; i < w; i += 14) g.fillRect(i, 0, 5, h);
    const tx = restaurant.name.toUpperCase().split('').join(' ');
    g.fillStyle = TH.signFg;
    g.font = `600 ${Math.min(110, Math.floor(900 / (tx.length * 0.55)))}px "Cormorant Garamond", Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(tx, w / 2, h / 2);
  });
  const fcMat = new THREE.MeshStandardMaterial({
    map: fcTex,
    roughness: 0.75,
    emissiveMap: fcTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0,
  });
  const fc = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), fcMat);
  fc.rotation.y = Math.PI / 2;
  fc.position.set(10.32, 3.8, 0);
  sc.add(fc);

  for (const z of [-2.4, -3.9, -5.4, -6.6, 2.4, 3.9, 5.4, 6.6]) {
    bx(0.12, 0.3, 0.16, glow, 10.38, 2.9, z);
    bx(0.2, 0.06, 0.2, brass, 10.38, 3.1, z);
  }
  for (const [px, pz] of [
    [13, -2.2],
    [13, 2.2],
    [17, -5.5],
    [17, 5.5],
    [21, -2.2],
    [21, 2.2],
  ]) {
    cy(0.05, 0.06, 3, brass, px, 1.5, pz);
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), glow);
    o.position.set(px, 3.15, pz);
    sc.add(o);
  }
  for (let i = 0; i < 8; i++) {
    for (const sd of [-1, 1]) {
      cy(0.08, 0.1, 0.5, wood, 12 + i * 1.8, 0.25, sd * 1.5);
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), candle);
      o.position.set(12 + i * 1.8, 0.55, sd * 1.5);
      sc.add(o);
    }
  }
  // Sidewall & portico warm windows (glow warmly inside at sunset & night)
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a6',
    emissive: '#ffb85c',
    emissiveIntensity: 0.25,
    roughness: 0.2,
    metalness: 0.1,
  });
  for (const z of [-3.4, -5.6, 3.4, 5.6]) {
    bx(0.06, 1.55, 1.25, winGlowMat, 10.31, 2.5, z);
    bx(0.1, 0.08, 1.4, wood, 10.35, 1.68, z);
    bx(0.1, 0.08, 1.4, wood, 10.35, 3.3, z);
    bx(0.09, 1.6, 0.05, dkMat, 10.34, 2.5, z);
  }
  // Entrance brass coach lanterns beside main glass doors
  for (const sd of [-1, 1]) {
    bx(0.14, 0.08, 0.14, brass, 10.42, 2.25, sd * 1.35);
    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.28, 8), glow);
    lanternGlass.position.set(10.42, 2.08, sd * 1.35);
    sc.add(lanternGlass);
    bx(0.18, 0.06, 0.18, brass, 10.42, 1.92, sd * 1.35);
  }

  // Soft additive glow sprite texture (shared by lighting washes, candles, chandeliers & stars)
  const gl2 = cv(64, 64, (g) => {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, '#ffffff');
    q.addColorStop(0.25, '#ffd9a0cc');
    q.addColorStop(1, '#00000000');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });

  // Dynamic light-wash cones & halos modulated smoothly with day/sunset/night moods
  const washMats: { m: THREE.MeshBasicMaterial | THREE.SpriteMaterial; base: number }[] = [];
  const addWashCone = (
    x: number,
    y: number,
    z: number,
    rTop: number,
    rBot: number,
    h: number,
    col = '#ffd58a',
    base = 0.085,
    par: THREE.Object3D = sc
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: base,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 14, 1, true), mat);
    m.position.set(x, y, z);
    par.add(m);
    washMats.push({ m: mat, base });
    return m;
  };
  const addHalo = (
    x: number,
    y: number,
    z: number,
    size = 1.6,
    col = '#ffd996',
    base = 0.28,
    par: THREE.Object3D = sc
  ) => {
    const mat = new THREE.SpriteMaterial({
      map: gl2,
      color: col,
      transparent: true,
      opacity: base,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const s = new THREE.Sprite(mat);
    s.scale.set(size, size, 1);
    s.position.set(x, y, z);
    par.add(s);
    washMats.push({ m: mat, base });
    return s;
  };

  // Brass gooseneck exterior floodlights illuminating the restaurant sign plaque
  for (const fz of [-2.2, 0, 2.2]) {
    bx(0.55, 0.04, 0.04, brass, 10.58, 5.02, fz);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 12), brass);
    hood.position.set(10.82, 4.9, fz);
    hood.rotation.z = -0.22;
    sc.add(hood);
    const fBulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glow);
    fBulb.position.set(10.8, 4.82, fz);
    sc.add(fBulb);
    const wc = addWashCone(10.56, 3.85, fz, 0.14, 1.05, 1.95, '#ffdf9e', 0.095);
    wc.rotation.z = 0.18;
  }

  // Warm halos around exterior courtyard bollard lampposts
  for (const [px, pz] of [
    [13, -2.2],
    [13, 2.2],
    [17, -5.5],
    [17, 5.5],
    [21, -2.2],
    [21, 2.2],
  ]) {
    addHalo(px, 3.15, pz, 2.1, '#ffd485', 0.34);
  }

  // Front window wall overlooking terrace / sea + stone plinth + upper cornice
  bx(28.4, 0.34, 0.4, M('#382b24', 0.85), -4, 0.17, 7.18);
  bx(0.4, 0.34, 14.4, M('#382b24', 0.85), 10.18, 0.17, 0);
  bx(28.6, 0.22, 0.48, M('#e6d2ad', 0.65), -4, 5.02, 7.22);
  bx(0.48, 0.22, 14.6, M('#e6d2ad', 0.65), 10.22, 5.02, 0);
  bx(17.25, 1, 0.3, plas, -9.375, 0.5, 7.15);
  bx(9.25, 1, 0.3, plas, 5.375, 0.5, 7.15);
  bx(28, 1.3, 0.3, plas, -4, 4.35, 7.15);
  for (const x of [-17.8, -14, -10.5, -7, -3.5, 3.5, 7, 9.8]) bx(0.5, 5, 0.4, wood, x, 2.5, 7.15);
  for (const x of [-15.75, -12.25, -8.75, -5.25, -1.75, 1.75, 5.25]) {
    for (let i = -2; i <= 2; i++) bx(0.04, 3.6, 0.04, wood, x + i * 0.5, 2.8, 7.0);
    bx(2.4, 0.04, 0.04, wood, x, 2.4, 7.0);
    bx(2.6, 0.1, 0.22, M('#d4c2a2', 0.7), x, 1.02, 7.2);
  }

  // Interior architectural trim: wainscoting moldings, warm walnut/oak baseboards & ceiling beam LED cove strips
  const trimMat = bistro ? M('#4d3320', 0.55) : M('#2d1b11', 0.55);
  bx(27.8, 0.22, 0.08, trimMat, -4, 0.11, -6.96);
  bx(0.08, 0.22, 13.8, trimMat, -17.96, 0.11, 0);
  bx(0.08, 0.22, 5.6, trimMat, 9.96, 0.11, -4.1);
  bx(0.08, 0.22, 5.6, trimMat, 9.96, 0.11, 4.1);
  bx(27.8, 0.06, 0.08, bistro ? M('#1d1e20', 0.45, 0.5) : brass, -4, 1.04, -6.96);
  bx(0.08, 0.06, 13.8, bistro ? M('#1d1e20', 0.45, 0.5) : brass, -17.96, 1.04, 0);
  for (let wz = -5.6; wz <= 5.6; wz += 2.8) {
    bx(0.05, 0.72, 2.2, trimMat, -17.95, 0.58, wz);
    if (Math.abs(wz) > 1.8) bx(0.05, 0.72, 1.8, trimMat, 9.95, 0.58, wz);
  }
  for (let i = 0; i < 8; i++) {
    bx(0.18, 0.025, 13.4, glow, -14 + i * 3, 4.56, 0, ceil);
  }
  // Twin-globe brass interior wall sconces + soft warm wash cones
  const addSconce = (x: number, y: number, z: number, nx: number, nz: number) => {
    cy(0.11, 0.11, 0.04, brass, x, y, z, sc, 12);
    bx(nx ? 0.16 : 0.04, 0.03, nz ? 0.16 : 0.04, brass, x + nx * 0.08, y, z + nz * 0.08);
    const gx = x + nx * 0.15;
    const gz = z + nz * 0.15;
    for (const yOff of [-0.12, 0.12]) {
      const glb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), glow);
      glb.position.set(gx, y + yOff, gz);
      sc.add(glb);
    }
    addHalo(gx + nx * 0.05, y, gz + nz * 0.05, 1.35, '#ffcf86', 0.24);
    addWashCone(gx + nx * 0.04, y - 0.58, gz + nz * 0.04, 0.08, 0.42, 1.0, '#ffd48c', 0.07);
  };
  const northSconces = parlour
    ? [-15.2, -13.2, -11.1]
    : bistro
      ? [-15.4, -13.0, -10.4]
      : [-15.2, -11.4, -7.8, 7.6];
  for (const sx of northSconces) addSconce(sx, 2.35, -6.96, 0, 1);
  for (const sx of [-14, -7, 3.5, 7]) addSconce(sx, 2.35, 6.92, 0, -1);
  for (const sz of [-4.2, 0, 4.2]) addSconce(-17.94, 2.35, sz, 1, 0);

  // Main service counter (Ice Cream Area for Häagen-Dazs, Coffee & Grab-and-Go for Xander's, Bar Counter elsewhere)
  const barX = bistro ? -0.4 : 0;
  const barW = bistro ? 11.0 : 12;
  bx(barW, 1.1, 0.9, wood, barX, 0.55, -5.3);
  bx(barW + 0.3, 0.07, 1.15, parlour ? M('#f6ede2', 0.2) : bistro ? M('#f2eadf', 0.22) : brass, barX, 1.13, -5.3);
  bx(barW + 0.1, 0.035, 0.04, glow, barX, 1.08, -4.74);
  bx(0.04, 0.035, 0.95, glow, barX - barW / 2 - 0.04, 1.08, -5.3);
  bx(0.04, 0.035, 0.95, glow, barX + barW / 2 + 0.04, 1.08, -5.3);
  if (parlour) {
    // Sleek brass-and-glass creamery guard rail along the Ice Cream Area front counter
    bx(11.6, 0.24, 0.03, glB, 0, 1.29, -4.82);
    bx(11.64, 0.025, 0.04, brass, 0, 1.42, -4.82);
  }
  addHalo(barX, 1.45, -5.1, 3.4, '#ffd086', 0.2);
  const parlourPintCols = ['#3b1a14', '#f6e7cb', '#e57b98', '#d4883a', '#b94c70', '#88b878'];
  const bistroJarCols = ['#7c4b27', '#365846', '#d9a452', '#8f4f32', '#2b241f', '#b86b3a'];
  const nicheXs = parlour
    ? [-4.8, -2.4, 0, 2.4, 4.8]
    : bistro
      ? [-4.6, -2.5, -0.4, 1.7, 3.8]
      : [-6, -3, 0, 3, 6];
  for (const x of nicheXs) {
    bx(parlour || bistro ? 1.55 : 1.7, 1.3, 0.1, glow, x, 2.3, -6.95);
    const a = new THREE.Mesh(new THREE.CircleGeometry(parlour || bistro ? 0.78 : 0.85, 24), glow);
    a.position.set(x, 2.95, -6.94);
    sc.add(a);
    addHalo(x, 2.55, -6.6, 2.1, '#ffd48a', 0.22);
    for (let i = 0; i < 6; i++) {
      if (parlour) {
        // Hand-packed pint tubs & topping jars instead of liquor bottles
        const px = x - 0.55 + i * 0.22;
        const py = 1.82 + (i % 2) * 0.56;
        cy(0.075, 0.064, 0.2, M(parlourPintCols[i % parlourPintCols.length], 0.4), px, py, -6.85, sc, 12);
        cy(0.08, 0.08, 0.028, M('#f7e8cc', 0.35), px, py + 0.11, -6.85, sc, 12);
      } else if (bistro) {
        // Roasted bean canisters, glass espresso carafes & stacked ceramic mugs
        const px = x - 0.52 + i * 0.21;
        const py = 1.82 + (i % 2) * 0.56;
        cy(0.068, 0.068, 0.24, M(bistroJarCols[i % bistroJarCols.length], 0.32), px, py, -6.85, sc, 10);
        cy(0.072, 0.072, 0.03, brass, px, py + 0.13, -6.85, sc, 10);
      } else {
        cy(
          0.05,
          0.06,
          0.34 + Math.random() * 0.2,
          M(['#2d4a2a', '#6b2a1f', '#c9a36a'][i % 3], 0.2),
          x - 0.6 + i * 0.24,
          1.9 + (i % 2) * 0.55,
          -6.85,
          sc,
          8
        );
      }
    }
  }
  bx(bistro ? 9.8 : 11, 0.05, 0.3, brass, barX, 1.62, -6.8);
  bx(parlour ? 12.4 : bistro ? 10.2 : 14.4, 0.02, 0.04, glow, barX, parlour || bistro ? 2.26 : 2.48, -6.72);
  bx(parlour ? 12.4 : bistro ? 10.2 : 14.4, 0.02, 0.04, glow, barX, parlour || bistro ? 2.96 : 3.08, -6.72);
  // Bookable interactive bar counter stools are created per Bar table inside the TB loop.

  // Banquette seating with velvet bolsters & gallery picture lamps over art
  bx(parlour || bistro ? 6.8 : 8, 0.45, 0.6, rust, parlour || bistro ? -14.1 : -13.5, 0.28, -6.6);
  bx(parlour || bistro ? 6.8 : 8, 0.9, 0.25, rust, parlour || bistro ? -14.1 : -13.5, 0.8, -6.9);
  const bolCount = parlour || bistro ? 5 : 6;
  for (let i = 0; i < bolCount; i++) {
    const bol = cy(0.11, 0.11, 0.46, vel, -16.8 + i * 1.32, 0.6, -6.58, sc, 12);
    bol.rotation.z = Math.PI / 2;
  }
  const parlorGallery = [
    ['MANGO', 'SORBET', '#e6982e'],
    ['SALTED', 'CARAMEL', '#c47b33'],
    ['COOKIES', '& CREAM', '#473026'],
  ];
  const bistroGallery = [
    ['WOOD-FIRED', 'SOURDOUGH', '#b85a2a'],
    ['SINGLE ORIGIN', 'ESPRESSO', '#3b2416'],
    ['CLIFTON', 'BISTRO', '#365846'],
  ];
  const artXs = parlour || bistro ? [-16.2, -14.2, -12.2] : [-16.2, -14.0, -11.8, -9.6];
  for (let i = 0; i < artXs.length; i++) {
    const ax = artXs[i];
    bx(1.06, 1.46, 0.05, bistro ? M('#1c1d1f', 0.4, 0.4) : brass, ax, 2.6, -6.97);
    if (parlour) {
      const [g1, g2, gCol] = parlorGallery[i];
      const gTex = cv(192, 256, (g, w, h) => {
        g.fillStyle = '#faf2e8';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#541628';
        g.lineWidth = 8;
        g.strokeRect(10, 10, w - 20, h - 20);
        // Illustrated ice cream cone / scoop artwork
        g.fillStyle = '#d99e52';
        g.beginPath();
        g.moveTo(w / 2 - 32, 128);
        g.lineTo(w / 2 + 32, 128);
        g.lineTo(w / 2, 198);
        g.closePath();
        g.fill();
        g.fillStyle = gCol;
        g.beginPath();
        g.arc(w / 2, 104, 38, 0, 7);
        g.fill();
        g.fillStyle = '#fff3dc';
        g.beginPath();
        g.arc(w / 2 - 14, 92, 10, 0, 7);
        g.fill();
        g.fillStyle = '#541628';
        g.font = '700 20px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText(g1, w / 2, 46);
        g.fillText(g2, w / 2, 230);
      });
      const gPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.96, 1.36),
        new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.4 })
      );
      gPlane.position.set(ax, 2.6, -6.93);
      sc.add(gPlane);
    } else if (bistro) {
      const [b1, b2, bCol] = bistroGallery[i];
      const bTex = cv(192, 256, (g, w, h) => {
        g.fillStyle = '#f5ede0';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#1c1d1f';
        g.lineWidth = 8;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = bCol;
        g.beginPath();
        g.arc(w / 2, 118, 42, 0, 7);
        g.fill();
        g.strokeStyle = '#e7cf9f';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(w / 2, 118, 30, 0, 7);
        g.stroke();
        g.fillStyle = '#1c1d1f';
        g.font = '700 18px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText(b1, w / 2, 48);
        g.fillText(b2, w / 2, 224);
      });
      const bPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.96, 1.36),
        new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.45 })
      );
      bPlane.position.set(ax, 2.6, -6.93);
      sc.add(bPlane);
    } else {
      bx(0.96, 1.36, 0.07, M(['#a2402c', '#2f5f6b', '#c58f3a', '#5d3a6b'][i], 0.5), ax, 2.6, -6.95);
    }
    bx(0.45, 0.03, 0.14, brass, ax, 3.48, -6.88);
    bx(0.4, 0.025, 0.05, glow, ax, 3.45, -6.82);
    addWashCone(ax, 2.85, -6.84, 0.18, 0.55, 1.15, '#ffe0a2', 0.065);
  }

  // Entrance Host Reception Podium (clickable shortcut to Seats & Voucher Confirmation)
  const hostStand = new THREE.Group();
  hostStand.position.set(8.45, 0, 2.05);
  sc.add(hostStand);
  bx(0.75, 1.12, 1.15, wood, 0, 0.56, 0, hostStand);
  bx(0.84, 0.06, 1.24, M('#efe4cf', 0.22), 0, 1.15, 0, hostStand);
  bx(0.86, 0.04, 1.26, brass, 0, 1.1, 0, hostStand);
  // Brass banker's lamp & reservation ledger on podium
  cy(0.11, 0.13, 0.04, brass, 0.1, 1.2, -0.34, hostStand, 12);
  cy(0.02, 0.02, 0.28, brass, 0.1, 1.34, -0.34, hostStand, 8);
  const lampShade = bx(0.18, 0.1, 0.26, glow, 0.1, 1.48, -0.34, hostStand);
  lampShade.rotation.z = 0.2;
  addHalo(8.55, 1.48, 1.71, 1.2, '#ffd88a', 0.25);
  const hostLedger = bx(0.32, 0.04, 0.42, M('#28160e', 0.6), -0.08, 1.21, 0.12, hostStand);
  hostLedger.rotation.y = 0.15;
  hostLedger.userData.cabin = 1;
  occ.push(hostLedger);

  // Marble-Topped Service Credenza & Interactive Signature Tasting Cloches (x = -7.8, z = -6.2)
  if (TH.deco !== 'parlour') {
    const cred = new THREE.Group();
    cred.position.set(-7.8, 0, -6.2);
    sc.add(cred);
    bx(2.3, 0.92, 0.68, wood, 0, 0.46, 0, cred);
    bx(2.4, 0.06, 0.76, M('#f0e7d6', 0.18), 0, 0.95, 0, cred);
    bx(2.42, 0.03, 0.78, brass, 0, 0.91, 0, cred);
    for (const cx of [-0.65, 0]) {
      cy(0.24, 0.24, 0.03, M('#f4eee2', 0.25), cx, 1.0, 0, cred, 16);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        M('#e2bb78', 0.18, 0.9)
      );
      dome.position.set(cx, 1.01, 0);
      dome.userData.dishMenu = 1;
      cred.add(dome);
      occ.push(dome);
      cy(0.03, 0.03, 0.04, brass, cx, 1.22, 0, cred, 8);
    }
    for (let p = 0; p < 5; p++) cy(0.16, 0.16, 0.02, M('#f7f2e8', 0.2), 0.72, 1.0 + p * 0.025, 0.06, cred, 14);
    const dishCardTex = cv(160, 96, (g, w, h) => {
      g.fillStyle = '#1b110c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e6b96e';
      g.lineWidth = 4;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#e6b96e';
      g.font = '700 22px "Cormorant Garamond", Georgia, serif';
      g.textAlign = 'center';
      g.fillText('TASTING MENU', w / 2, 42);
      g.fillStyle = '#f6ecd9';
      g.font = '600 16px "Plus Jakarta Sans", sans-serif';
      g.fillText('Click to Pre-Order', w / 2, 70);
    });
    const dishCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.26, 0.03),
      new THREE.MeshStandardMaterial({ map: dishCardTex, emissive: '#c9a05a', emissiveIntensity: 0.35 })
    );
    dishCard.position.set(-0.32, 1.15, 0.24);
    dishCard.rotation.x = -0.22;
    dishCard.userData.dishMenu = 1;
    cred.add(dishCard);
    occ.push(dishCard);
  }

  // Lights (indoor + bar + host/gallery accents + exterior architectural + outdoor terrace / cabanas / pier)
  const lights: THREE.PointLight[] = [];
  const nightLights: { l: THREE.PointLight; mult: number }[] = [];
  const fireLights: { l: THREE.PointLight; base: number; ph: number }[] = [];

  for (const [x, z] of [
    [-4, 1.8],
    [4, 1.8],
    [-4, -1.5],
    [4, -1.5],
    [-11.5, 0.2],
  ]) {
    bx(0.02, 1.5, 0.02, wood, x, 4.2, z);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), glow);
    l.scale.y = 0.8;
    l.position.set(x, 3.35, z);
    sc.add(l);
    addHalo(x, 3.35, z, 2.4, '#ffd48a', 0.32);
    const p = new THREE.PointLight('#ffb45e', 0, 11);
    p.position.set(x, 3.2, z);
    sc.add(p);
    lights.push(p);
  }
  for (const x of [-3.5, 3.5]) {
    const p = new THREE.PointLight('#ffbe70', 0, 9);
    p.position.set(x, 2.5, -5.8);
    sc.add(p);
    lights.push(p);
  }
  // Extra interior accent lights: west banquette gallery + east host reception foyer
  for (const [ax, ay, az, ad] of [
    [-13.5, 3.2, -5.2, 10],
    [8.2, 3.1, 1.2, 9],
  ]) {
    const ap = new THREE.PointLight('#ffc880', 0, ad);
    ap.position.set(ax, ay, az);
    sc.add(ap);
    lights.push(ap);
  }

  // Exterior entrance portico & terrace night lights
  const addNightLight = (x: number, y: number, z: number, col: string, dist: number, mult = 1.25) => {
    const p = new THREE.PointLight(col, 0, dist);
    p.position.set(x, y, z);
    sc.add(p);
    nightLights.push({ l: p, mult });
    return p;
  };
  addNightLight(11.8, 3.4, 0, '#ffbf6e', 16, 1.65);
  addNightLight(17.5, 3.3, 0, '#ffc47a', 15, 1.35);
  addNightLight(0, 3.4, seaside ? 18.8 : 11.2, '#ffbe6a', 20, 1.75);
  addNightLight(-5.5, 2.7, seaside ? 26.2 : 22, '#ffc57a', 14, 1.45);
  addNightLight(5.5, 2.7, seaside ? 26.2 : 22, '#ffc57a', 14, 1.45);
  if (seaside) {
    addNightLight(0, 2.3, 31.4, '#ffd088', 18, 1.4);
  } else {
    addNightLight(21.5, 1.45, 6.2, '#5ce4ff', 13, 1.55);
  }

  // Sky dome / backdrop planes
  const sky = [0, 1, 2].map((i) => {
    const t = cv(1024, 512, (g, w, h) => {
      const P = [
        ['#5aa9e6', '#cfe9f5', '#b9b3a6', '#8a8478'],
        ['#2b1a3a', '#f0a050', '#6b4a44', '#2e1f22'],
        ['#020612', '#101d3f', '#0a1228', '#040814'],
      ][i];
      let q = g.createLinearGradient(0, 0, 0, h * 0.58);
      q.addColorStop(0, P[0]);
      q.addColorStop(1, P[1]);
      g.fillStyle = q;
      g.fillRect(0, 0, w, h * 0.58);
      if (i === 2) {
        // Subtle Milky Way nebula sheen across the night sky
        const mw = g.createLinearGradient(0, h * 0.48, w, 0);
        mw.addColorStop(0, '#0000');
        mw.addColorStop(0.45, 'rgba(130, 165, 255, 0.14)');
        mw.addColorStop(0.55, 'rgba(255, 224, 175, 0.11)');
        mw.addColorStop(1, '#0000');
        g.fillStyle = mw;
        g.fillRect(0, 0, w, h * 0.58);
      }
      q = g.createLinearGradient(0, h * 0.58, 0, h);
      q.addColorStop(0, P[2]);
      q.addColorStop(1, P[3]);
      g.fillStyle = q;
      g.fillRect(0, h * 0.58, w, h * 0.42);
      const sx = [w * 0.65, w * 0.5, w * 0.72][i];
      const sy = [h * 0.2, h * 0.5, h * 0.17][i];
      const r = [40, 1, 28][i];
      const cl = ['#fff6c0', '#ffb050', '#eef4ff'][i];
      q = g.createRadialGradient(sx, sy, 2, sx, sy, r * 4.5);
      q.addColorStop(0, cl);
      q.addColorStop(0.25, `${cl}99`);
      q.addColorStop(1, '#0000');
      g.fillStyle = q;
      g.fillRect(sx - r * 4.5, sy - r * 4.5, r * 9, r * 9);
      g.fillStyle = cl;
      g.beginPath();
      g.arc(sx, sy, r, 0, 7);
      g.fill();
      if (i === 2) {
        // Delicate moon craters
        g.fillStyle = 'rgba(120, 140, 180, 0.22)';
        g.beginPath();
        g.arc(sx - 7, sy - 4, 6, 0, 7);
        g.arc(sx + 9, sy + 6, 4.5, 0, 7);
        g.fill();
      }
    });
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 120),
      new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        opacity: 0,
        toneMapped: false,
        depthWrite: false,
      })
    );
    m.position.set(0, 10, 96 + i * 0.05);
    m.renderOrder = i;
    sc.add(m);
    return m;
  });

  // Outdoors base planes
  const trunkM = M('#7a5a3a', 0.9);
  const gm = M('#2f6b2f', 0.8);
  gm.side = THREE.DoubleSide;
  const pl = (w: number, h: number, c: string, x: number, y: number, z: number, r = 0.9) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M(c, r));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    sc.add(m);
    return m;
  };
  pl(18, 18, '#b79b78', 19.2, 0.002, 0);
  pl(16, 2.6, '#d9c7a5', 18, 0.01, 0);
  pl(40, 10, '#7a5434', -2, 0.002, 12, 0.7);
  if (!seaside) {
    pl(80, 17, TH.ground, 0, -0.01, 25.5, 1);
    pl(80, 3.2, TH.ground, 0, -0.005, 32.6, 0.4);
  } else {
    // Coastal limestone promenade up to steps (z = 16), open Arabian Sea beyond z > 31
    pl(80, 10.5, TH.ground, 0, -0.01, 20.5, 0.95);
    const pierDeck = cv(256, 256, (g, w, h) => {
      g.fillStyle = '#5e3c24';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        g.fillStyle = y % 32 ? '#6f482b' : '#4f311c';
        g.fillRect(0, y + 1, w, 14);
      }
    });
    pierDeck.wrapS = pierDeck.wrapT = THREE.RepeatWrapping;
    pierDeck.repeat.set(6, 3.5);
    const deckMat = new THREE.MeshStandardMaterial({ map: pierDeck, roughness: 0.72 });

    // Tier 2: Raised Sea-Breeze Teak Terrace Deck (z = 16.0 .. 23.4, top surface y = 0.34)
    const midDeck = new THREE.Mesh(new THREE.BoxGeometry(27, 0.34, 7.4), deckMat);
    midDeck.position.set(0, 0.17, 19.7);
    midDeck.receiveShadow = true;
    sc.add(midDeck);
    // Illuminated fascia trim along mid-terrace drop & entrance steps
    bx(9.0, 0.11, 0.38, wood, 0, 0.055, 15.85);
    bx(9.0, 0.11, 0.38, wood, 0, 0.17, 15.5);
    bx(9.0, 0.11, 0.38, wood, 0, 0.28, 15.18);
    for (const sz of [15.85, 15.5, 15.18]) {
      bx(8.8, 0.025, 0.04, glow, 0, sz === 15.85 ? 0.115 : sz === 15.5 ? 0.23 : 0.34, sz + 0.16);
    }
    // Wing balustrades flanking the mid-deck steps (x < -4.5 and x > 4.5 at z = 16.05)
    for (const [bx0, bw] of [
      [-9.0, 8.8],
      [9.0, 8.8],
    ]) {
      bx(bw, 0.05, 0.06, brass, bx0, 1.32, 16.05);
      bx(bw, 0.03, 0.04, cane, bx0, 0.85, 16.05);
      for (let px = bx0 - bw / 2; px <= bx0 + bw / 2 + 0.01; px += 2.2) {
        cy(0.05, 0.06, 1.0, brass, px, 0.84, 16.05, sc, 8);
      }
    }

    // Tier 3: Over-Water Do Darya Stilt Pier Deck (z = 23.4 .. 32.4, top surface y = 0.14)
    const pierDeckLow = pierDeck.clone();
    pierDeckLow.needsUpdate = true;
    pierDeckLow.repeat.set(6, 3.8);
    texturesToDispose.push(pierDeckLow);
    const pierMesh = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.28, 9.1),
      new THREE.MeshStandardMaterial({ map: pierDeckLow, roughness: 0.74 })
    );
    pierMesh.position.set(0, 0.0, 27.9);
    pierMesh.receiveShadow = true;
    sc.add(pierMesh);
    // Two wide wooden steps descending smoothly from Mid Deck (0.34) onto Lower Pier (0.14)
    bx(9.6, 0.1, 0.45, wood, 0, 0.24, 23.38);
    bx(9.6, 0.1, 0.45, wood, 0, 0.15, 23.82);
    bx(9.4, 0.025, 0.04, glow, 0, 0.295, 23.58);
    bx(9.4, 0.025, 0.04, glow, 0, 0.205, 24.02);
    for (const [bx0, bw] of [
      [-9.0, 8.2],
      [9.0, 8.2],
    ]) {
      bx(bw, 0.05, 0.06, brass, bx0, 1.32, 23.4);
      bx(bw, 0.03, 0.04, cane, bx0, 0.85, 23.4);
      for (let px = bx0 - bw / 2; px <= bx0 + bw / 2 + 0.01; px += 2.05) {
        cy(0.05, 0.06, 1.0, brass, px, 0.84, 23.4, sc, 8);
      }
    }

    // Timber support pilings reaching down into the Arabian Sea
    for (let px = -12; px <= 12; px += 4) {
      for (const pz of [22.5, 27.2, 32.1]) {
        cy(0.18, 0.22, 2.3, wood, px, -1.0, pz, sc, 10);
      }
    }
    // Sea-side brass & rope promenade railing at pier edge (z = 32.35) + perimeter warm deck LEDs
    bx(25.8, 0.04, 0.06, glow, 0, 0.16, 32.25);
    bx(0.06, 0.04, 9.0, glow, -12.88, 0.16, 27.9);
    bx(0.06, 0.04, 9.0, glow, 12.88, 0.16, 27.9);
    bx(0.06, 0.04, 7.3, glow, -13.38, 0.36, 19.7);
    bx(0.06, 0.04, 7.3, glow, 13.38, 0.36, 19.7);
    for (let px = -12.5; px <= 12.5; px += 2.5) {
      cy(0.05, 0.06, 1.05, brass, px, 0.68, 32.35, sc, 8);
      if (px % 5 === 0) {
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 10, 8),
          glow
        );
        lantern.position.set(px, 1.26, 32.35);
        sc.add(lantern);
        addHalo(px, 1.26, 32.35, 1.6, '#ffd488', 0.32);
      }
    }
    bx(25.4, 0.05, 0.06, brass, 0, 1.18, 32.35);
    bx(25.4, 0.03, 0.04, cane, 0, 0.75, 32.35);
    for (const sideX of [-12.88, 12.88]) {
      bx(0.06, 0.05, 9.0, brass, sideX, 1.18, 27.9);
      bx(0.04, 0.03, 9.0, cane, sideX, 0.75, 27.9);
    }
    // Coastal basalt shoreline rocks near waterline (left & right flanks)
    for (let i = 0; i < 16; i++) {
      const rx = (i < 8 ? -32 : 14) + (i % 8) * 2.4 + Math.random();
      const rz = 30.8 + Math.random() * 2.6;
      const rs = 0.65 + Math.random() * 1.1;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rs, 1),
        M('#4a433c', 0.92)
      );
      rock.scale.set(1.3, 0.65, 1.1);
      rock.position.set(rx, rs * 0.16, rz);
      sc.add(rock);
    }
  }

  // Animated Arabian Sea Shader
  const seaU = {
    t: { value: 0 },
    deep: { value: new THREE.Color('#7a3a40') },
    shallow: { value: new THREE.Color('#e0905c') },
    sky: { value: new THREE.Color('#d98a55') },
    sunC: { value: new THREE.Color('#ff9a4a') },
    sunD: { value: new THREE.Vector3(0.1, 0.2, 0.97) },
  };
  const seaM = new THREE.ShaderMaterial({
    uniforms: seaU,
    vertexShader:
      'uniform float t;varying vec3 vW;varying float vH;float h(vec2 p){return sin(p.x*.35+t*.9)*.5+sin(p.y*.5-t*1.3)*.35+sin((p.x+p.y)*.8+t*1.7)*.2+sin(p.x*1.7-p.y*1.1+t*2.3)*.1;}void main(){vec4 w=modelMatrix*vec4(position,1.);float k=smoothstep(31.,48.,w.z);float hh=(h(w.xz)*.18+sin(w.z*.45-t*.8+w.x*.05)*.14)*k;w.y+=hh;vH=hh;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:
      'uniform float t;uniform vec3 deep,shallow,sky,sunC,sunD;varying vec3 vW;varying float vH;float h(vec2 p){return sin(p.x*.35+t*.9)*.5+sin(p.y*.5-t*1.3)*.35+sin((p.x+p.y)*.8+t*1.7)*.2+sin(p.x*1.7-p.y*1.1+t*2.3)*.1;}float caus(vec2 p){vec2 q=p;float a=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.7+t*.9+float(i)),cos(q.x*1.9-t*.8+float(i)*2.))*.5;a+=abs(sin(q.x*2.1)+sin(q.y*2.3))*.5;}return pow(a/3.,3.);}void main(){vec2 p=vW.xz;float e=.06;float hx=h(p+vec2(e,0.))-h(p-vec2(e,0.)),hz=h(p+vec2(0.,e))-h(p-vec2(0.,e));vec3 n=normalize(vec3(-hx*.9+sin(p.x*6.+t*2.)*.03,1.,-hz*.9+cos(p.y*7.-t*2.3)*.03));vec3 v=normalize(cameraPosition-vW);float fr=pow(1.-max(dot(n,v),0.),3.);float d=smoothstep(31.,64.,vW.z);vec3 c=mix(shallow,deep,d);c+=vec3(.5,.9,.9)*caus(p*.8)*(1.-d)*.35;c=mix(c,sky,fr*.8);vec3 r=reflect(-v,n);float s=max(dot(r,normalize(sunD)),0.);c+=sunC*(pow(s,160.)*1.8+pow(s,14.)*.22);c+=sunC*pow(abs(sin(p.x*3.1+t)*sin(p.y*2.7-t*1.3)),40.)*.25*d;float f=(sin(vW.z*2.6-t*1.5+sin(p.x*.6)*2.)*.5+.5)*(1.-smoothstep(31.,37.,vW.z));float f2=smoothstep(.55,.95,sin(vW.z*3.2-t*1.7+sin(p.x*.9)*2.))*(1.-smoothstep(31.,35.,vW.z));float cr=smoothstep(.2,.32,vH)*.6;c=mix(c,vec3(1.),clamp(f*.45+f2*.5+cr,0.,1.)*(1.-d*.8));c=mix(c,sky,smoothstep(54.,86.,vW.z)*.55);gl_FragColor=vec4(c,1.);}',
  });
  const sg = new THREE.PlaneGeometry(340, 84, 180, 60);
  sg.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(sg, seaM);
  sea.visible = seaside;
  sea.position.set(0, -0.18, 72);
  sc.add(sea);

  // Pool / Fountain Shader
  const PU: THREE.ShaderMaterial[] = [];
  const poolMat = (w: number, h: number) => {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        t: { value: 0 },
        sz: { value: new THREE.Vector2(w, h) },
        sky: { value: new THREE.Color('#d98a55') },
        lum: { value: 1 },
        gl: { value: 1 },
      },
      vertexShader:
        'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:
        'uniform float t,lum,gl;uniform vec2 sz;uniform vec3 sky;varying vec2 vUv;varying vec3 vW;float caus(vec2 p){vec2 q=p;float a=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.7+t*.9+float(i)),cos(q.x*1.9-t*.8+float(i)*2.))*.5;a+=abs(sin(q.x*2.1)+sin(q.y*2.3))*.5;}return pow(a/3.,3.);}void main(){vec2 p=vUv*sz;vec2 e=min(vUv,1.-vUv)*sz;float ed=min(e.x,e.y);vec3 c=mix(vec3(.28,.88,.86),vec3(.04,.42,.6),smoothstep(0.,.9,ed));c+=vec3(.7,.95,1.)*(caus(p*.9)+caus(p*1.7+3.)*.6)*.5;vec3 n=normalize(vec3(sin(p.x*3.+t*1.4)*.08,1.,cos(p.y*3.2-t*1.2)*.08));vec3 v=normalize(cameraPosition-vW);float fr=pow(1.-max(dot(n,v),0.),3.);c=mix(c,sky,fr*.55);c+=vec3(1.,.95,.8)*pow(max(dot(reflect(-v,n),normalize(vec3(.2,.5,.8))),0.),60.)*.8;c+=vec3(.9,.8,.5)*smoothstep(.12,0.,ed)*.35;c=c*lum+vec3(.1,.5,.6)*gl*.3*smoothstep(.6,0.,ed);gl_FragColor=vec4(c,1.);}',
    });
    PU.push(m);
    return m;
  };

  // Foliage & Trees
  const barkT = cv(64, 256, (g, w, h) => {
    g.fillStyle = '#7d5a3c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < h; i += 7) {
      g.fillStyle = i % 14 ? '#6a4a2f' : '#8d6a48';
      g.fillRect(0, i, w, 3);
    }
  });
  barkT.wrapS = barkT.wrapT = THREE.RepeatWrapping;
  barkT.repeat.set(2, 1);
  const barkM = M('#ffffff', 0.9);
  barkM.map = barkT;

  const frT = cv(256, 512, (g, w, h) => {
    g.strokeStyle = '#4a7a2a';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w / 2, 8);
    g.stroke();
    for (let i = 0; i < 46; i++) {
      const y = h - 24 - (i * (h - 40)) / 46;
      const len = (w / 2 - 6) * (1 - Math.pow(i / 46, 1.6) * 0.85);
      for (const sd of [-1, 1]) {
        const gr = g.createLinearGradient(w / 2, y, w / 2 + sd * len, y + len * 0.5);
        gr.addColorStop(0, '#2e6b22');
        gr.addColorStop(1, '#82c44c');
        g.strokeStyle = gr;
        g.lineWidth = Math.max(1.2, 3.2 - i * 0.04);
        g.beginPath();
        g.moveTo(w / 2, y);
        g.quadraticCurveTo(w / 2 + sd * len * 0.5, y - len * 0.18, w / 2 + sd * len, y + len * 0.45);
        g.stroke();
      }
    }
  });
  const frG = new THREE.PlaneGeometry(1.2, 3.4, 1, 12);
  frG.translate(0, 1.7, 0);
  {
    const p = frG.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 3.4;
      p.setZ(i, -y * y * 1.3);
    }
    p.needsUpdate = true;
    frG.computeVertexNormals();
  }
  const frM = new THREE.MeshStandardMaterial({
    map: frT,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });

  const tree = (x: number, z: number, h = 5) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    cy(0.14, 0.22, h * 0.55, trunkM, 0, h * 0.275, 0, g, 8);
    const lm = M(TH.leaf, 0.85);
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(h * 0.2 + Math.random() * 0.3, 10, 8), lm);
      l.position.set((Math.random() - 0.5) * 1.4, h * 0.6 + Math.random() * h * 0.3, (Math.random() - 0.5) * 1.4);
      l.castShadow = true;
      g.add(l);
    }
    sc.add(g);
  };

  const FR: { f: THREE.Mesh; rx: number; ph: number; a: number }[] = [];
  const GR: { m: THREE.Mesh; ph: number }[] = [];
  const palm2 = (x: number, z: number, h = 5, s = 1, yBase = 0) => {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    const lean = (Math.random() - 0.5) * 1.2;
    const N = 8;
    for (let i = 0; i < N; i++) {
      const t0 = i / N;
      const t1 = (i + 1) / N;
      const x0 = lean * t0 * t0;
      const x1 = lean * t1 * t1;
      const y0 = t0 * h;
      const y1 = t1 * h;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const m = cy(
        0.2 * s * (1 - t1 * 0.45),
        0.2 * s * (1 - t0 * 0.45),
        Math.hypot(dx, dy) * 1.03,
        barkM,
        (x0 + x1) / 2,
        (y0 + y1) / 2,
        0,
        g,
        10
      );
      m.rotation.z = -Math.atan2(dx, dy);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283 + Math.random() * 0.3;
      const f = new THREE.Mesh(frG, frM);
      f.rotation.order = 'YXZ';
      f.rotation.set(-(0.8 + Math.random() * 0.8), -a - Math.PI / 2, 0);
      f.position.set(lean, h, 0);
      f.scale.setScalar(s * (0.85 + Math.random() * 0.45));
      g.add(f);
      FR.push({ f, rx: f.rotation.x, ph: Math.random() * 6, a });
    }
    sc.add(g);
    return g;
  };

  const grT = cv(128, 128, (g, w, h) => {
    for (let i = 0; i < 24; i++) {
      const x = w / 2 + (Math.random() - 0.5) * 50;
      const a = (Math.random() - 0.5) * 1.1;
      const hh = h * (0.5 + Math.random() * 0.5);
      g.strokeStyle = `hsl(${85 + Math.random() * 40},55%,${28 + Math.random() * 22}%)`;
      g.lineWidth = 2 + Math.random() * 3;
      g.beginPath();
      g.moveTo(x, h);
      g.quadraticCurveTo(x + a * 30, h - hh * 0.6, x + a * hh * 0.7, h - hh);
      g.stroke();
    }
  });
  const grM = new THREE.MeshStandardMaterial({
    map: grT,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  const grG = new THREE.PlaneGeometry(1, 1);
  grG.translate(0, 0.5, 0);
  const tuft = (x: number, z: number, s = 1, y = 0) => {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(grG, grM);
      m.position.set(x, y, z);
      m.scale.set(s * 1.2, s * 0.9, 1);
      m.rotation.order = 'YXZ';
      m.rotation.y = (i * Math.PI) / 3 + Math.random();
      sc.add(m);
      GR.push({ m, ph: Math.random() * 6 });
    }
  };

  const leafT = cv(128, 128, (g, w, h) => {
    g.fillStyle = '#2b5d25';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `hsl(${90 + Math.random() * 40},50%,${22 + Math.random() * 26}%)`;
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h, 3 + Math.random() * 4, 1.5 + Math.random() * 2, Math.random() * 3, 0, 6.3);
      g.fill();
    }
  });
  leafT.wrapS = leafT.wrapT = THREE.RepeatWrapping;
  leafT.repeat.set(6, 1);
  const leafM = M('#ffffff', 0.9);
  leafM.map = leafT;
  const hedge = (x: number, z: number, w: number, d: number) => {
    bx(w, 1.2, d, leafM, x, 0.6, z);
    for (let i = 0; i < 60; i++) {
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(0.08 + Math.random() * 0.05, 6, 5),
        M(['#d6336c', '#e8588a', '#f78fb3', '#ffd166'][i % 4], 0.6)
      );
      f.position.set(
        x + (Math.random() - 0.5) * (w + 0.1),
        0.35 + Math.random() * 0.9,
        z + (Math.random() - 0.5) * (d + 0.1)
      );
      sc.add(f);
    }
  };

  const treeCoords: [number, number, number?][] = seaside
    ? [
        [12.5, -3.6],
        [12.6, 4, 4.6],
        [15.5, -7.2, 5.2],
        [16, 7.4, 4.8],
        [-19, 10, 5.4],
        [14.5, 9, 5],
        [-16, 18.5, 5.8],
        [17, 19.5, 5.6],
      ]
    : [
        [12.5, -3.6],
        [12.6, 4, 4.6],
        [15.5, -7.2, 5.2],
        [16, 7.4, 4.8],
        [-19, 10, 5.4],
        [14.5, 9, 5],
        [-13, 17, 5.6],
        [13, 17.5, 5.2],
        [-9, 24, 5.8],
        [9.5, 26, 5.4],
        [-2, 29, 6],
        [3, 30, 5.6],
        [-6, 18.6, 6],
        [6.5, 19, 5.6],
        [-16, 22, 6.2],
        [17, 23, 5.8],
        [-20, 28, 6.4],
        [22, 29, 6],
      ];
  treeCoords.forEach((p) => tree(p[0], p[1], p[2] || 5));

  // Warm bronze uplight collars under featured entrance & terrace trees
  for (const [ux, uz] of [
    [12.5, -3.6],
    [12.6, 4],
    [-19, 10],
    [14.5, 9],
  ]) {
    cy(0.32, 0.36, 0.06, brass, ux, 0.03, uz, sc, 12);
    addWashCone(ux, 1.45, uz, 0.9, 0.24, 2.8, '#ffcf80', 0.065);
  }

  for (let i = 0; i < 60; i++) tuft(8 + Math.random() * 10, 7.3 + Math.random() * 0.6, 0.8 + Math.random() * 0.7);
  for (let i = 0; i < 36; i++)
    tuft(11 + Math.random() * 10, (i % 2 ? -1 : 1) * (6 + Math.random() * 2.4), 0.9 + Math.random() * 0.8);
  hedge(-21.6, 12, 0.9, 10);
  hedge(15.6, 12, 0.9, 10);
  hedge(18, 8.7, 14, 0.9);
  hedge(18, -8.7, 14, 0.9);
  for (const [px, pz] of [
    [10.9, -1.7],
    [10.9, 1.7],
    [11.4, -2.7],
    [11.4, 2.7],
  ]) {
    cy(0.26, 0.2, 0.5, M('#8a4a2c', 0.8), px, 0.25, pz);
    tuft(px, pz, 1.2, 0.45);
  }

  // Outside terrain / street / city skyline (omitted from central horizon in seaside view!)
  if (!seaside) {
    pl(60, 18, TH.kind === 'street' ? TH.ground : TH.lawn, 0, 0.004, 23, 1);
    pl(90, 16, TH.ground, 0, 0.003, 38, 0.9);
    if (TH.kind === 'street') {
      pl(90, 5, '#2b2b2e', 0, 0.006, 38, 0.8);
      for (let i = -8; i <= 8; i++) bx(2.2, 0.01, 0.18, M('#e8e2cf', 0.6), i * 5, 0.012, 38);
      for (let i = -5; i <= 5; i++) {
        cy(0.06, 0.08, 4.6, M('#2a2a2a', 0.5), i * 8, 2.3, 31, sc, 8);
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), glow);
        o.position.set(i * 8, 4.7, 31);
        sc.add(o);
        addHalo(i * 8, 4.7, 31, 2.1, '#ffd48a', 0.25);
      }
    }
  } else {
    // Sea-side promenade lawn patches on outer flanks only
    pl(22, 14, TH.lawn, -24, 0.004, 24, 1);
    pl(22, 14, TH.lawn, 24, 0.004, 24, 1);
    // Coastal palm trees framing left & right of the Do Darya pier + uplight cones
    palm2(-15, 22, 5.4, 0.95);
    palm2(15, 22, 5.6, 0.95);
    palm2(-20, 29, 6.1, 1.0);
    palm2(20, 29, 5.9, 1.0);
    for (const [ux, uz] of [
      [-15, 22],
      [15, 22],
    ]) {
      cy(0.35, 0.4, 0.06, brass, ux, 0.03, uz, sc, 12);
      addWashCone(ux, 1.9, uz, 1.15, 0.26, 3.6, '#ffcf80', 0.075);
    }
    // Glowing bobbing sea channel buoys beyond Do Darya pier
    for (const [bxB, bzB, colB] of [
      [-17, 41, '#4ade80'],
      [17, 41, '#ffb85c'],
    ] as [number, number, string][]) {
      const bg = new THREE.Group();
      bg.position.set(bxB, 0, bzB);
      cy(0.32, 0.44, 0.5, brass, 0, 0.15, 0, bg, 10);
      cy(0.04, 0.08, 1.1, brass, 0, 0.85, 0, bg, 8);
      const bOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        new THREE.MeshBasicMaterial({ color: colB, toneMapped: false })
      );
      bOrb.position.set(0, 1.45, 0);
      bg.add(bOrb);
      addHalo(0, 1.45, 0, 2.2, colB, 0.35, bg);
      sc.add(bg);
      FX.push((now) => {
        bg.position.y = Math.sin(now / 700 + bxB) * 0.12;
        bg.rotation.z = Math.sin(now / 900 + bxB) * 0.06;
      });
    }
  }

  // City skyline towers — COMPLETELY omitted when seaside so sea view has open 180° Arabian Sea horizon!
  if (!seaside) {
    const wt = cv(128, 256, (g, w, h) => {
      g.fillStyle = TH.bld;
      g.fillRect(0, 0, w, h);
      for (let y = 8; y < h; y += 16) {
        for (let x = 8; x < w; x += 16) {
          g.fillStyle = Math.random() < 0.52 ? '#ffe09a' : Math.random() < 0.35 ? '#7fb4d8' : '#242936';
          g.fillRect(x, y, 8, 9);
        }
      }
    });
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    for (let i = 0; i < 30; i++) {
      const bxPos = -80 + i * 5.6 + Math.random() * 1.8;
      const w = 5.2 + Math.random() * 6.5;
      const h = 11 + Math.random() * 25;
      const d = 6 + Math.random() * 4;
      const bzPos = 55 + Math.random() * 20;
      const mapClone = wt.clone();
      mapClone.needsUpdate = true;
      mapClone.repeat.set(w / 6, h / 12);
      texturesToDispose.push(mapClone);
      const bMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({
          map: mapClone,
          emissive: '#3a2b1c',
          emissiveMap: mapClone,
          emissiveIntensity: 0.45,
          roughness: 0.85,
        })
      );
      bMesh.position.set(bxPos, h / 2, bzPos);
      sc.add(bMesh);
      // Stepped penthouse crown + warm glowing architectural roof trim
      if (i % 2 === 0) {
        const crownH = 2.4 + Math.random() * 3.5;
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.68, crownH, d * 0.68),
          M('#3a3330', 0.8)
        );
        crown.position.set(bxPos, h + crownH / 2, bzPos);
        sc.add(crown);
        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.72, 0.14, d * 0.72),
          glow
        );
        beacon.position.set(bxPos, h + 0.08, bzPos);
        sc.add(beacon);
      }
    }
  }

  // Facade, roofline and restaurant-specific architectural building style
  const dkFac = M('#1a1a1c', 0.5, 0.4);
  const stMat = M('#e9d8b4', 0.8);
  const tx = (w: number, h: number, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const t = cv(w, h, fn);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const F = TH.facade;

  // Decorative exterior planter troughs flanking entrance on all buildings
  for (const pz of [-2.4, 2.4]) {
    bx(0.85, 0.55, 1.35, M('#3a261c', 0.85), 11.1, 0.28, pz);
    tuft(11.1, pz, 1.15, 0.55);
  }

  if (F === 'brick') {
    // Xander's: Contemporary Brick, Warm Oak & Black-Steel Crittall Bistro Loft
    const bt = tx(256, 256, (g, w, h) => {
      g.fillStyle = bistro ? '#7d4534' : '#5a2a20';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        for (let x = ((y / 16) % 2) * 16; x < w; x += 32) {
          g.fillStyle = bistro
            ? `hsl(14,${36 + Math.random() * 14}%,${34 + Math.random() * 11}%)`
            : `hsl(10,${38 + Math.random() * 16}%,${24 + Math.random() * 10}%)`;
          g.fillRect(x + 1, y + 1, 30, 14);
        }
      }
    });
    [
      [-7, -1.1, 0, 5],
      [1.1, 7, 0, 5],
      [-1.1, 1.1, 2.6, 5],
    ].forEach(([a, b, y0, y1]) => {
      const t = bt.clone();
      t.needsUpdate = true;
      t.repeat.set((b - a) / 2, (y1 - y0) / 2);
      texturesToDispose.push(t);
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(b - a, y1 - y0),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 })
      );
      p.rotation.y = Math.PI / 2;
      p.position.set(10.305, (y0 + y1) / 2, (a + b) / 2);
      sc.add(p);
    });
    // Vertical black-steel pilasters & marquee canopy with warm marquee bulbs
    for (const z of [-6.9, -2.3, 2.3, 6.9]) bx(0.28, 5.1, 0.28, dkFac, 10.38, 2.55, z);
    bx(1.85, 0.14, 4.1, dkFac, 11.05, 2.75, 0);
    bx(1.9, 0.05, 4.15, brass, 11.05, 2.83, 0);
    bx(0.06, 0.22, 4.0, glow, 11.95, 2.68, 0);
    for (let z = -1.8; z <= 1.81; z += 0.45) {
      const bOrb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), glow);
      bOrb.position.set(11.9, 2.56, z);
      sc.add(bOrb);
    }
    // Wrought-iron Crittall bay accents on front terrace wall
    for (const x of [-14, -7, 0, 7]) bx(0.32, 5.1, 0.32, dkFac, x, 2.55, 7.24);
    for (const z of [-5.6, 5.6]) bx(0.5, 0.5, 0.5, dkFac, 10.6, 0.25, z);
    // Freestanding illuminated menu vitrine pedestal by entrance
    bx(0.45, 1.25, 0.55, dkFac, 11.75, 0.63, -2.1);
    if (bistro) {
      const vitTex = cv(192, 224, (g, w, h) => {
        g.fillStyle = '#1c1d1f';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#c99b4a';
        g.lineWidth = 6;
        g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = '#f5dec0';
        g.font = '700 22px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText("XANDER'S", w / 2, 42);
        g.fillStyle = '#c99b4a';
        g.font = '600 13px "Plus Jakarta Sans", sans-serif';
        g.fillText('BISTRO · PIZZA · CAFÉ', w / 2, 68);
        g.fillStyle = '#ebe0cf';
        g.font = '400 14px "Plus Jakarta Sans", sans-serif';
        g.fillText('Margherita · PKR 2,250', w / 2, 110);
        g.fillText('Truffle Risotto · PKR 2,450', w / 2, 138);
        g.fillText('Smoked Ribeye · PKR 4,950', w / 2, 166);
        g.fillText('Basque Cake · PKR 1,150', w / 2, 194);
      });
      const vitMenu = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.54),
        new THREE.MeshBasicMaterial({ map: vitTex, toneMapped: false })
      );
      vitMenu.rotation.y = Math.PI / 2;
      vitMenu.position.set(11.99, 1.05, -2.1);
      vitMenu.userData.dishMenu = 1;
      sc.add(vitMenu);
      occ.push(vitMenu);
    } else {
      bx(0.05, 0.45, 0.45, glow, 11.98, 1.05, -2.1);
    }
  }

  if (F === 'timber') {
    // Espresso Shahbaz: Walnut Architectural Louver Fins & Cantilevered Timber Roastery
    const conc = tx(256, 256, (g, w, h) => {
      g.fillStyle = '#6f655c';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        g.strokeStyle = 'rgba(28, 20, 15, 0.32)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
    });
    const cMat = new THREE.MeshStandardMaterial({ map: conc, roughness: 0.9 });
    const cw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.95, 14), cMat);
    cw.position.set(10.31, 2.48, 0);
    sc.add(cw);
    // Vertical walnut architectural fins along front & side elevations
    for (let z = -6.7; z <= 6.7; z += 0.55) {
      if (Math.abs(z) < 1.35 || (Math.abs(z) > 2.6 && Math.abs(z) < 6.3)) continue;
      bx(0.18, 4.85, 0.08, wood, 10.42, 2.45, z);
    }
    for (let x = -17.4; x <= 9.4; x += 0.85) {
      bx(0.09, 1.15, 0.22, wood, x, 4.35, 7.36);
    }
    // Cantilevered espresso canopy with warm amber LED cove underglow
    bx(2.2, 0.14, 5.2, wood, 11.2, 2.88, 0);
    bx(2.05, 0.04, 5.0, glow, 11.2, 2.79, 0);
    // Exterior pergola beams extending over Shahbaz coffee sidewalk
    for (const z of [-6.8, -4.4, -2.2, 2.2, 4.4, 6.8]) {
      cy(0.08, 0.08, 3.6, dkFac, 12.6, 1.8, z, sc, 10);
    }
    bx(2.4, 0.1, 14, wood, 11.4, 3.55, 0);
    for (let z = -6.2; z <= 6.2; z += 1.55) {
      bx(2.3, 0.08, 0.12, wood, 11.4, 3.46, z);
      const pend = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 12), brass);
      pend.position.set(12.2, 3.15, z);
      sc.add(pend);
      const pBulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glow);
      pBulb.position.set(12.2, 3.02, z);
      sc.add(pBulb);
    }
  }

  if (F === 'glass') {
    // Häagen-Dazs: Parisian Art Deco Ice Cream Creamery Pavilion
    for (const z of [-6.5, -5.2, -3.9, 3.9, 5.2, 6.5]) bx(0.08, 4.9, 0.08, brass, 10.36, 2.45, z);
    for (const y of [1.6, 3.1]) for (const z of [-5.2, 5.2]) bx(0.08, 0.08, 3.4, brass, 10.36, y, z);
    // Fluted cream-rose pilasters along entrance & terrace facade
    for (const z of [-6.8, -3.5, -1.35, 1.35, 3.5, 6.8]) {
      cy(0.18, 0.2, 4.85, M('#f3dfd8', 0.5), 10.48, 2.42, z, sc, 14);
      cy(0.24, 0.24, 0.14, brass, 10.48, 4.85, z, sc, 14);
    }
    const aw = tx(256, 64, (g, w, h) => {
      for (let i = 0; i < 16; i++) {
        g.fillStyle = i % 2 ? '#f7e7ef' : TH.sign;
        g.fillRect(i * 16, 0, 16, h);
      }
    });
    const a = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.09, 5.6),
      new THREE.MeshStandardMaterial({ map: aw, roughness: 0.75 })
    );
    a.position.set(11.15, 2.95, 0);
    a.rotation.z = -0.26;
    sc.add(a);
    bx(0.06, 0.07, 5.65, brass, 12.16, 2.66, 0);
    for (let z = -2.5; z <= 2.5; z += 0.62) {
      const fBulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow);
      fBulb.position.set(12.1, 2.58, z);
      sc.add(fBulb);
    }
    for (const z of [-2.8, 2.8]) cy(0.35, 0.28, 0.7, M('#d98aa0', 0.7), 11.6, 0.35, z, sc, 16);

    // Glowing Ice Cream Marquee Ribbon right above the striped creamery awning
    const mqTex = cv(640, 112, (g, w, h) => {
      g.fillStyle = '#3b0f1d';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9b062';
      g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffe9c6';
      g.font = '700 34px "Cormorant Garamond", Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('ICE CREAM  ·  WAFFLES  ·  SUNDAES', w / 2, h / 2);
    });
    const mqSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.1, 0.85),
      new THREE.MeshBasicMaterial({ map: mqTex, toneMapped: false })
    );
    mqSign.rotation.y = Math.PI / 2;
    mqSign.position.set(10.75, 3.65, 0);
    sc.add(mqSign);

    // Waffle Cone criss-cross procedural texture for hero entrance sculptures
    const waffleTex = cv(128, 128, (g, w, h) => {
      g.fillStyle = '#d49546';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#a86722';
      g.lineWidth = 4;
      for (let i = -w; i < w * 2; i += 22) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + h, h);
        g.stroke();
        g.beginPath();
        g.moveTo(i, h);
        g.lineTo(i + h, 0);
        g.stroke();
      }
    });
    const waffleMat = new THREE.MeshStandardMaterial({ map: waffleTex, roughness: 0.72 });

    // Twin Hero Sculptural 3D Giant Ice-Cream Cones flanking entrance (11+ parts each)
    for (const cz of [-2.05, 2.05]) {
      const coneSculpt = new THREE.Group();
      coneSculpt.position.set(12.2, 0, cz);
      sc.add(coneSculpt);
      cy(0.48, 0.56, 0.14, brass, 0, 0.07, 0, coneSculpt, 18);
      cy(0.42, 0.46, 0.56, M('#541628', 0.42), 0, 0.42, 0, coneSculpt, 18);
      cy(0.48, 0.44, 0.08, brass, 0, 0.72, 0, coneSculpt, 18);
      // Inverted crispy golden waffle cone
      const bigCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.05, 18), waffleMat);
      bigCone.rotation.x = Math.PI;
      bigCone.position.set(0, 1.24, 0);
      bigCone.castShadow = true;
      bigCone.userData.bar = 1;
      coneSculpt.add(bigCone);
      occ.push(bigCone);
      // 3 stacked gourmet scoops (Belgian Chocolate, Strawberry, Vanilla Bean)
      const sc1 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), M('#3d1b14', 0.42));
      sc1.scale.set(1.06, 0.9, 1.06);
      sc1.position.set(0, 1.78, 0);
      sc1.userData.bar = 1;
      const sc2 = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14), M('#e87a98', 0.42));
      sc2.scale.set(1.05, 0.92, 1.05);
      sc2.position.set(0.03, 2.16, -0.02);
      sc2.userData.bar = 1;
      const sc3 = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), M('#fff4dc', 0.38));
      sc3.position.set(-0.02, 2.48, 0.02);
      sc3.userData.bar = 1;
      // Glossy melted chocolate cap + wafer cigar + bright cherry & mint leaf crown
      const fudgeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.256, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
        M('#2b110b', 0.16, 0.08)
      );
      fudgeCap.position.set(-0.02, 2.51, 0.02);
      const waferStick = cy(0.028, 0.028, 0.48, waffleMat, 0.14, 2.66, 0.05, coneSculpt, 10);
      waferStick.rotation.z = -0.52;
      waferStick.rotation.x = 0.25;
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), M('#c91834', 0.18, 0.1));
      cherry.position.set(-0.02, 2.8, 0.02);
      const mintLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.015, 0.055), M('#2f8a42', 0.5));
      mintLeaf.position.set(-0.08, 2.84, 0.04);
      mintLeaf.rotation.set(0.2, 0.4, 0.35);
      coneSculpt.add(sc1, sc2, sc3, fudgeCap, cherry, mintLeaf);
      occ.push(sc1, sc2, sc3);
      for (let sp = 0; sp < 8; sp++) {
        const aSp = (sp / 8) * 6.283;
        const nut = new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 8, 6),
          M(['#d99e46', '#ff82a9', '#ffd76a', '#fff7e8'][sp % 4], 0.4)
        );
        nut.position.set(-0.02 + Math.cos(aSp) * 0.2, 2.56 + (sp % 2) * 0.05, 0.02 + Math.sin(aSp) * 0.2);
        coneSculpt.add(nut);
      }
      addHalo(12.2, 2.35, cz, 2.1, '#ffd4a0', 0.28);
    }

    // Outdoor Artisan Gelato & Sorbet Cart on the Entrance Garden Courtyard (x = 14.6, z = -4.6)
    const cart = new THREE.Group();
    cart.position.set(14.6, 0, -4.6);
    cart.rotation.y = -0.45;
    sc.add(cart);
    // Cart body & marble top
    const cartBody = bx(1.75, 0.88, 0.94, M('#f6ede2', 0.45), 0, 0.56, 0, cart);
    cartBody.userData.bar = 1;
    occ.push(cartBody);
    bx(1.78, 0.16, 0.97, M('#541628', 0.5), 0, 0.24, 0, cart);
    bx(1.86, 0.06, 1.04, M('#fffaf2', 0.2), 0, 1.02, 0, cart);
    bx(1.88, 0.03, 1.06, brass, 0, 0.98, 0, cart);
    // 6 glowing chilled scoop tubs inside glass top vitrine on the cart
    const cartGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.34, 0.78), glassM);
    cartGlass.position.set(0, 1.22, 0);
    cartGlass.userData.bar = 1;
    cart.add(cartGlass);
    occ.push(cartGlass);
    ['#3b1a14', '#e57b98', '#ffb84d', '#8ec982', '#d4883a', '#fff3d4'].forEach((cc, ci) => {
      const txP = -0.46 + (ci % 3) * 0.46;
      const tzP = ci < 3 ? -0.18 : 0.18;
      bx(0.36, 0.05, 0.28, M('#cfd6dc', 0.25, 0.8), txP, 1.07, tzP, cart);
      const tubScoop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(cc, 0.42));
      tubScoop.scale.set(1.4, 0.72, 0.95);
      tubScoop.position.set(txP, 1.09, tzP);
      cart.add(tubScoop);
    });
    // Spoked brass wheels & push bar
    for (const wz of [-0.52, 0.52]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 22), brass);
      wheel.position.set(-0.55, 0.34, wz);
      cart.add(wheel);
      cy(0.05, 0.05, 0.05, M('#541628', 0.4), -0.55, 0.34, wz, cart, 10);
    }
    cy(0.04, 0.04, 0.24, brass, 0.72, 0.12, -0.36, cart, 8);
    cy(0.04, 0.04, 0.24, brass, 0.72, 0.12, 0.36, cart, 8);
    cy(0.025, 0.025, 0.76, brass, 1.02, 0.92, 0, cart, 8).rotation.x = Math.PI / 2;
    // Striped Gelato Cart Canopy
    for (const px of [-0.82, 0.82]) cy(0.03, 0.03, 1.45, brass, px, 1.72, -0.4, cart, 8);
    const cartRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.08, 1.32),
      new THREE.MeshStandardMaterial({ map: aw, roughness: 0.7 })
    );
    cartRoof.position.set(0, 2.42, 0);
    cartRoof.rotation.x = 0.08;
    cartRoof.userData.bar = 1;
    cart.add(cartRoof);
    occ.push(cartRoof);
    addHalo(14.6, 2.1, -4.6, 2.6, '#ffd8a8', 0.28);
  }

  if (F === 'arch') {
    // Kolachi Do Darya: Mughal Sandstone Pavilion with Chhatri Cupolas & Sea-Side Promenade Arches
    for (const z of [-5.6, -3.6, -1.6, 1.6, 3.6, 5.6]) {
      cy(0.2, 0.24, 3.4, stMat, 11.6, 1.7, z, sc, 14);
      cy(0.28, 0.28, 0.22, brass, 11.6, 0.12, z, sc, 14);
      cy(0.3, 0.3, 0.15, brass, 11.6, 3.45, z, sc, 14);
    }
    for (const z of [-4.6, -2.6, 0, 2.6, 4.6]) {
      const w = z === 0 ? 3.2 : 2;
      const t = new THREE.Mesh(new THREE.TorusGeometry(w / 2 - 0.1, 0.11, 8, 24, Math.PI), stMat);
      t.position.set(11.6, 3.45, z);
      t.rotation.y = Math.PI / 2;
      t.scale.y = z === 0 ? 1 : 1.1;
      sc.add(t);
      if (z !== 0) {
        // Warm backlit jali lantern hanging inside each Mughal arch
        cy(0.015, 0.015, 0.7, brass, 11.6, 3.9, z, sc, 6);
        const jl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.34, 6), glow);
        jl.position.set(11.6, 3.42, z);
        sc.add(jl);
      }
    }
    // Sea-facing Mughal arcade arches along the front promenade overlooking Do Darya pier (z = 7.3)
    for (const x of [-14, -10.5, -7, -3.5, 0, 3.5, 7, 9.8]) {
      cy(0.18, 0.22, 3.5, stMat, x, 1.75, 7.42, sc, 12);
      cy(0.26, 0.26, 0.14, brass, x, 3.55, 7.42, sc, 12);
    }
    for (const x of [-12.25, -8.75, -5.25, -1.75, 1.75, 5.25, 8.4]) {
      const archRing = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.1, 8, 22, Math.PI), stMat);
      archRing.position.set(x, 3.55, 7.42);
      sc.add(archRing);
      const archLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.3, 6), glow);
      archLantern.position.set(x, 4.1, 7.42);
      sc.add(archLantern);
    }
    // Parapet chhatri domes & carved brass finials
    bx(0.8, 0.28, 13.8, stMat, 11.6, 5.35, 0);
    bx(28.2, 0.26, 0.65, stMat, -4, 5.35, 7.35);
    const dm = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      M('#e9d8b4', 0.45, 0.15)
    );
    dm.position.set(11.6, 5.49, 0);
    sc.add(dm);
    cy(0.04, 0.07, 0.75, brass, 11.6, 6.95, 0, sc, 8);
    for (const z of [-5, 5]) {
      const d2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.58, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        stMat
      );
      d2.position.set(11.6, 5.49, z);
      sc.add(d2);
      cy(0.03, 0.05, 0.44, brass, 11.6, 6.22, z, sc, 8);
    }
    for (const fx of [-10.5, -3.5, 3.5]) {
      const ds = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), stMat);
      ds.position.set(fx, 5.48, 7.35);
      sc.add(ds);
      cy(0.03, 0.05, 0.45, brass, fx, 6.22, 7.35, sc, 8);
    }
  }

  if (F === 'pagoda') {
    const rm = M('#7a1f1a', 0.6);
    const lm = new THREE.MeshStandardMaterial({
      color: '#d33a2a',
      emissive: '#ff3a1a',
      emissiveIntensity: 0.8,
      roughness: 0.6,
    });
    [
      [2.4, 7.6, 4.95],
      [1.6, 6.2, 5.55],
    ].forEach(([d, w, y], i) => {
      const e = bx(d, 0.16, w, rm, 10.3 + d / 2 + i * 0.3, y, 0);
      e.rotation.z = -0.14;
    });
    for (const z of [-4, -1.8, 1.8, 4]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), lm);
      l.scale.y = 1.2;
      l.position.set(11.3, 3.5, z);
      sc.add(l);
      cy(0.01, 0.01, 1.4, brass, 11.3, 4.3, z, sc, 4);
    }
  }

  if (!TH.roof) {
    bx(28.6, 0.3, 14.6, plas, -4, 5.5, 0);
    for (const [w, d, x, z] of [
      [28.6, 0.2, -4, 7.2],
      [28.6, 0.2, -4, -7.2],
      [0.2, 14.6, 10.2, 0],
      [0.2, 14.6, -18.2, 0],
    ]) {
      bx(w, 0.5, d, plas, x, 5.8, z);
    }
    bx(28.8, 0.05, 14.8, glow, -4, 5.36, 0);
  }

  // Interior decor + distinct signature installations per restaurant
  const D = TH.deco;
  const HX: number[] = [];
  const flT = cv(64, 128, (g) => {
    const q = g.createRadialGradient(32, 92, 2, 32, 84, 50);
    q.addColorStop(0, '#fffbe8');
    q.addColorStop(0.3, '#ffd060');
    q.addColorStop(0.65, '#ff7a1c');
    q.addColorStop(1, '#00000000');
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(32, 2);
    g.bezierCurveTo(62, 50, 64, 98, 32, 126);
    g.bezierCurveTo(0, 98, 2, 50, 32, 2);
    g.fill();
  });

  const fire = (x: number, y: number, z: number, s: number, par: THREE.Object3D, blue = false) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    par.add(g);
    const fls: { m: THREE.Sprite; ph: number; k: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: flT,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          color: blue ? (i < 3 ? '#9fd0ff' : '#ffa040') : i < 2 ? '#ffe9a8' : '#ff9a3a',
        })
      );
      g.add(m);
      fls.push({ m, ph: Math.random() * 6, k: i / 6 });
    }
    const N = 24;
    const pos = new Float32Array(N * 3);
    const vel: [number, number][] = [];
    for (let i = 0; i < N; i++) {
      vel.push([Math.random() * 0.6 + 0.3, Math.random() * 6.28]);
      pos[i * 3 + 1] = -9;
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const em = new THREE.Points(
      eg,
      new THREE.PointsMaterial({
        size: 0.07 * s + 0.03,
        map: gl2,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: '#ffb050',
      })
    );
    em.frustumCulled = false;
    g.add(em);
    const fLight = new THREE.PointLight('#ff8a36', 0, 9);
    fLight.position.set(x, y + 0.6 * s, z);
    par.add(fLight);
    fireLights.push({ l: fLight, base: 1.4 + s * 0.6, ph: Math.random() * 10 });
    HX.push(x, (par === roof ? 5.32 : 0) + y + 0.5 * s, z);
    FX.push((now, dt) => {
      fls.forEach((f) => {
        const w = 1 + Math.sin(now / 110 + f.ph) * 0.14 + Math.sin(now / 53 + f.ph * 2) * 0.08;
        f.m.scale.set(
          0.62 * s * (1 - f.k * 0.5) * w,
          1.25 * s * (1 - f.k * 0.18) * (1 + Math.sin(now / 90 + f.ph) * 0.1),
          1
        );
        f.m.position.set(
          Math.sin(now / 200 + f.ph) * 0.07 * s * (1 + f.k),
          0.52 * s + f.k * 0.14 * s,
          Math.cos(now / 230 + f.ph) * 0.05 * s
        );
        f.m.material.opacity = (0.75 + Math.sin(now / 70 + f.ph) * 0.2) * (1 - f.k * 0.25);
      });
      for (let i = 0; i < N; i++) {
        const v = vel[i];
        pos[i * 3 + 1] += v[0] * dt * s * 1.5;
        if (pos[i * 3 + 1] < 0 || pos[i * 3 + 1] > 1.8 * s) {
          pos[i * 3] = (Math.random() - 0.5) * 0.4 * s;
          pos[i * 3 + 1] = 0.1;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 0.4 * s;
          v[0] = Math.random() * 0.8 + 0.4;
        }
        pos[i * 3] += Math.sin(now / 400 + v[1]) * dt * 0.2;
      }
      (eg.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    });
    return g;
  };

  // Rooftop group declared here so fire() references work cleanly
  const roof = new THREE.Group();
  roof.position.y = 5.32;
  sc.add(roof);

  if (D) {
    const wall = (
      fn: (g: CanvasRenderingContext2D, w: number, h: number) => void,
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      rep = 1
    ) => {
      const t = tx(512, 256, fn);
      t.repeat.set(rep, 1);
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(x1 - x0, y1 - y0),
        new THREE.MeshStandardMaterial({
          map: t,
          roughness: 0.9,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
      p.position.set((x0 + x1) / 2, (y0 + y1) / 2, -6.985);
      sc.add(p);
    };
    const neonTex = cv(512, 96, (g, w, h) => {
      g.font = '600 58px "Cormorant Garamond", Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = TH.neon;
      g.shadowBlur = 22;
      g.fillStyle = TH.neon;
      g.fillText(restaurant.name, w / 2, h / 2);
      g.shadowBlur = 6;
      g.fillText(restaurant.name, w / 2, h / 2);
    });
    const nm = new THREE.Mesh(
      new THREE.PlaneGeometry(parlour || bistro ? 4.6 : 6, parlour || bistro ? 0.86 : 1.12),
      new THREE.MeshBasicMaterial({ map: neonTex, transparent: true, toneMapped: false })
    );
    nm.position.set(parlour || bistro ? -14.2 : -4, parlour || bistro ? 4.25 : 4.05, -6.95);
    sc.add(nm);

    const bulb = (x: number, y: number, z: number, r: number, c: string) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(r, 12, 10),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9 })
      );
      m.position.set(x, y, z);
      sc.add(m);
      return m;
    };
    const cord = (x: number, y: number, z: number, h: number) => bx(0.012, h, 0.012, dkFac, x, y, z);

    if (D === 'cafe') {
      // Espresso Shahbaz: fluted walnut wall, Edison bulbs & copper espresso bar with rising steam
      wall(
        (g, w, h) => {
          g.fillStyle = '#3a2415';
          g.fillRect(0, 0, w, h);
          for (let x = 0; x < w; x += 24) {
            g.fillStyle = x % 48 ? '#5b3a24' : '#6b4529';
            g.fillRect(x, 0, 20, h);
          }
        },
        -17.9,
        9.9,
        0,
        4.95,
        3
      );
      for (const z of [-2.4, 0, 2.4]) {
        for (let x = -15; x <= 8; x += 2.6) {
          bulb(x, 3.55, z, 0.18, '#ffd9a0');
          cord(x, 4.35, z, 1.6);
        }
      }
      // Copper espresso machine on the bar counter + pastry glass vitrine + apothecary coffee jars + rising steam
      bx(1.1, 0.48, 0.55, M('#b86b3a', 0.28, 0.85), 2.5, 1.4, -5.2);
      cy(0.08, 0.08, 0.12, M('#d4d8dc', 0.2, 0.9), 2.2, 1.25, -4.92, sc, 12);
      cy(0.08, 0.08, 0.12, M('#d4d8dc', 0.2, 0.9), 2.8, 1.25, -4.92, sc, 12);
      // Illuminated Glass Bakery & Pastry Vitrine on bar counter (x = -2.4, z = -5.18)
      const vit = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 0.52, 0.62),
        new THREE.MeshStandardMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.28, roughness: 0.08, depthWrite: false })
      );
      vit.position.set(-2.4, 1.42, -5.18);
      sc.add(vit);
      bx(1.85, 0.025, 0.04, glow, -2.4, 1.66, -5.18);
      for (let pi = 0; pi < 5; pi++) {
        cy(0.11, 0.14, 0.08, M(['#d99c4a', '#a85a32', '#e8c474'][pi % 3], 0.65), -3.05 + pi * 0.32, 1.23, -5.18, sc, 10);
        cy(0.09, 0.1, 0.12, M(['#4a2818', '#8fc48a', '#e6b96e'][pi % 3], 0.5), -3.05 + pi * 0.32, 1.42, -5.18, sc, 10);
      }
      // Coffee bean glass apothecary jars & West-wall Roastery Chalkboard + Fiddle-Leaf Fig
      for (let ji = 0; ji < 4; ji++) {
        cy(0.09, 0.09, 0.24, M('#3d2214', 0.45), 3.7 + ji * 0.35, 1.28, -5.25, sc, 10);
        cy(0.095, 0.095, 0.04, brass, 3.7 + ji * 0.35, 1.41, -5.25, sc, 10);
      }
      const rbTex = cv(256, 160, (g, w, h) => {
        g.fillStyle = '#181412';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#c9a05a';
        g.lineWidth = 4;
        g.strokeRect(6, 6, w - 12, h - 12);
        g.fillStyle = '#e6b96e';
        g.font = '600 22px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText('SINGLE ORIGIN ROASTS', w / 2, 38);
        g.fillStyle = '#f4eee2';
        g.font = '400 15px "Plus Jakarta Sans", sans-serif';
        g.fillText('Ethiopia Yirgacheffe · PKR 620', w / 2, 74);
        g.fillText('Colombia Huila · PKR 680', w / 2, 100);
        g.fillText('Pistachio Croissant · PKR 780', w / 2, 126);
      });
      const rbMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 1.35, 2.2),
        new THREE.MeshStandardMaterial({ map: rbTex, roughness: 0.75 })
      );
      rbMesh.position.set(-17.92, 2.55, -1.6);
      rbMesh.userData.dishMenu = 1;
      sc.add(rbMesh);
      occ.push(rbMesh);
      cy(0.28, 0.22, 0.52, M('#7d492d', 0.8), -16.8, 0.26, 4.3, sc, 12);
      cy(0.05, 0.06, 1.4, trunkM, -16.8, 1.0, 4.3, sc, 8);
      for (let li = 0; li < 5; li++) {
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), M('#3d7536', 0.75));
        lf.position.set(-16.8 + Math.cos(li * 1.25) * 0.24, 1.55 + (li % 2) * 0.22, 4.3 + Math.sin(li * 1.25) * 0.24);
        sc.add(lf);
      }

      const stmN = 28;
      const stmPos = new Float32Array(stmN * 3);
      const stmPh = Array.from({ length: stmN }, () => Math.random());
      const stmG = new THREE.BufferGeometry();
      stmG.setAttribute('position', new THREE.BufferAttribute(stmPos, 3));
      const stmPts = new THREE.Points(
        stmG,
        new THREE.PointsMaterial({
          size: 0.16,
          map: gl2,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
          color: '#f6ecd9',
        })
      );
      stmPts.frustumCulled = false;
      sc.add(stmPts);
      FX.push((now) => {
        const t = now / 1000;
        for (let i = 0; i < stmN; i++) {
          const u = (t * 0.45 + stmPh[i]) % 1;
          stmPos[i * 3] = 2.5 + Math.sin(t * 2 + i) * 0.28;
          stmPos[i * 3 + 1] = 1.65 + u * 1.15;
          stmPos[i * 3 + 2] = -5.1 + Math.cos(t * 1.5 + i) * 0.15;
        }
        (stmG.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      });
    }

    if (bistro) {
      // Xander's Contemporary Bistro & Social Café: warm sunlit exposed brick + plaster, oak slats, black-steel track lighting,
      // woven-cane pendant domes, lush greenery planters, Coffee & Grab-and-Go vitrine, and Open Kitchen + Wood-Fired Pizza Oven
      wall(
        (g, w, h) => {
          g.fillStyle = '#ebe0cf';
          g.fillRect(0, 0, w, h);
          // Warm terracotta brick accent band in upper wall + clean light plaster wainscoting below
          for (let y = 0; y < h * 0.72; y += 16) {
            for (let x = ((y / 16) % 2) * 16; x < w; x += 32) {
              g.fillStyle = `hsl(16,${34 + Math.random() * 14}%,${42 + Math.random() * 12}%)`;
              g.fillRect(x + 1, y + 1, 30, 14);
            }
          }
          g.fillStyle = '#d9ccb8';
          g.fillRect(0, h * 0.72, w, h * 0.28);
        },
        -17.9,
        9.9,
        0,
        4.95,
        4
      );
      // Matte-black steel track lighting rails & modern woven-cane / brass bistro pendant domes
      for (const z of [-2.2, 0.4, 2.8]) {
        bx(26.4, 0.045, 0.055, dkFac, -4.2, 4.62, z);
      }
      for (const [px, pz] of [
        [-12.2, 1.8],
        [-12.2, -1.6],
        [-7.8, 0.4],
        [-5.8, 0.4],
        [-1.8, -1.6],
        [1.1, 1.6],
        [2.5, 1.6],
        [4.8, -1.2],
        [5.0, 2.2],
        [-8.75, 5.2],
        [-1.75, 5.2],
        [5.25, 5.2],
      ]) {
        cord(px, 4.18, pz, 0.92);
        const shade = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 0.24, 18, 1, true),
          M('#c99a5b', 0.65, 0.1)
        );
        shade.position.set(px, 3.68, pz);
        sc.add(shade);
        cy(0.055, 0.075, 0.08, dkFac, px, 3.82, pz, sc, 10);
        bulb(px, 3.58, pz, 0.075, '#ffd796');
        addHalo(px, 3.54, pz, 1.65, '#ffe0a4', 0.24);
        addWashCone(px, 2.45, pz, 0.16, 0.95, 2.1, '#ffe0a2', 0.05);
      }

      // West Wall Oak & Black-Steel Wine, Pantry & Cookbook Display (x = -17.78, z = -1.2)
      bx(0.08, 3.4, 4.6, glow, -17.94, 2.4, -1.2);
      bx(0.32, 3.5, 4.8, wood, -17.78, 2.4, -1.2);
      for (let wz = -3.2; wz <= 0.8; wz += 0.78) {
        bx(0.36, 3.45, 0.045, dkFac, -17.74, 2.4, wz);
        for (let wy = 1.05; wy <= 3.6; wy += 0.6) {
          const b = cy(0.045, 0.045, 0.34, M('#365846', 0.25), -17.64, wy, wz + 0.36, sc, 8);
          b.rotation.z = Math.PI / 2;
        }
      }
      bx(0.04, 0.04, 5.2, dkFac, -17.52, 3.9, -1.2);

      // Coffee, Bar & Grab-and-Go Counter Equipment (Espresso Machine with Rising Steam + Grab-and-Go Glass Vitrine + Hanging Herb Rack)
      bx(1.15, 0.5, 0.54, M('#202224', 0.28, 0.78), 2.2, 1.42, -5.32).userData.bar = 1;
      bx(1.18, 0.05, 0.56, brass, 2.2, 1.69, -5.32);
      cy(0.08, 0.08, 0.14, M('#d4d8dc', 0.2, 0.9), 1.9, 1.24, -4.96, sc, 12);
      cy(0.08, 0.08, 0.14, M('#d4d8dc', 0.2, 0.9), 2.5, 1.24, -4.96, sc, 12);
      cy(0.11, 0.13, 0.36, M('#1c1d1f', 0.4, 0.6), 3.35, 1.35, -5.36, sc, 12);
      // Refrigerated Glass Grab-and-Go Pastry, Salad & Cold-Brew Vitrine (x = -2.8, z = -5.22)
      const ggGlass = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.56, 0.68),
        new THREE.MeshStandardMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.28, roughness: 0.08, depthWrite: false })
      );
      ggGlass.position.set(-2.8, 1.44, -5.22);
      ggGlass.userData.bar = 1;
      sc.add(ggGlass);
      occ.push(ggGlass);
      bx(2.22, 0.025, 0.04, glow, -2.8, 1.7, -5.22);
      for (let pi = 0; pi < 6; pi++) {
        const px = -3.65 + pi * 0.34;
        cy(0.11, 0.13, 0.07, M(['#488a45', '#d9a452', '#e8dfd0'][pi % 3], 0.55), px, 1.23, -5.22, sc, 10);
        cy(0.06, 0.06, 0.16, M(['#3b2416', '#5c9c4a', '#d4883a'][pi % 3], 0.25), px, 1.48, -5.22, sc, 10);
      }
      // Suspended black-steel overhead greenery & glassware rack over Coffee Counter
      bx(9.2, 0.05, 0.44, dkFac, -0.4, 3.25, -5.25);
      for (const rx of [-4.4, -1.6, 1.2, 3.8]) {
        bx(0.03, 1.75, 0.03, dkFac, rx, 4.12, -5.25);
        bx(0.42, 0.18, 0.34, wood, rx, 3.38, -5.25);
        for (let fi = 0; fi < 5; fi++) {
          const lf = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), M(fi % 2 ? '#3d743a' : '#559448', 0.72));
          lf.position.set(rx - 0.16 + fi * 0.08, 3.48 + (fi % 2) * 0.08, -5.25 + (fi % 2 ? 0.14 : -0.14));
          sc.add(lf);
        }
      }
      // Framed Bistro Specials Board cleanly centered above Tasting Credenza (x = -7.8)
      const bistroMenuTex = cv(480, 260, (g, w, h) => {
        g.fillStyle = '#1c1d1f';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#c99b4a';
        g.lineWidth = 6;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = '#f5dec0';
        g.font = '700 25px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText('BISTRO & CAFÉ SPECIALS', w / 2, 48);
        g.font = '500 18px "Plus Jakarta Sans", sans-serif';
        [
          ['Burrata & Heirloom Salad', 'PKR 1,850'],
          ['Creamy Pesto Penne', 'PKR 1,980'],
          ["Xander's Club Brioche", 'PKR 1,790'],
          ['Burnt Basque Cheesecake', 'PKR 1,150'],
        ].forEach(([nmTxt, prTxt], idx) => {
          g.fillStyle = '#ebe0cf';
          g.textAlign = 'left';
          g.fillText(nmTxt, 32, 98 + idx * 36);
          g.fillStyle = '#ffad5c';
          g.textAlign = 'right';
          g.fillText(prTxt, w - 32, 98 + idx * 36);
        });
      });
      bx(2.38, 1.42, 0.04, dkFac, -7.8, 3.05, -6.95);
      const bistroMenuP = new THREE.Mesh(
        new THREE.PlaneGeometry(2.24, 1.3),
        new THREE.MeshBasicMaterial({ map: bistroMenuTex, toneMapped: false })
      );
      bistroMenuP.position.set(-7.8, 3.05, -6.91);
      bistroMenuP.userData.dishMenu = 1;
      sc.add(bistroMenuP);
      occ.push(bistroMenuP);

      // Espresso Rising Steam Animation
      const xStmN = 22;
      const xStmPos = new Float32Array(xStmN * 3);
      const xStmPh = Array.from({ length: xStmN }, () => Math.random());
      const xStmG = new THREE.BufferGeometry();
      xStmG.setAttribute('position', new THREE.BufferAttribute(xStmPos, 3));
      const xStmPts = new THREE.Points(
        xStmG,
        new THREE.PointsMaterial({ size: 0.14, map: gl2, transparent: true, opacity: 0.4, depthWrite: false, color: '#f6ecd9' })
      );
      xStmPts.frustumCulled = false;
      sc.add(xStmPts);
      FX.push((now) => {
        const t = now / 1000;
        for (let i = 0; i < xStmN; i++) {
          const u = (t * 0.45 + xStmPh[i]) % 1;
          xStmPos[i * 3] = 2.2 + Math.sin(t * 2 + i) * 0.25;
          xStmPos[i * 3 + 1] = 1.66 + u * 0.95;
          xStmPos[i * 3 + 2] = -5.2 + Math.cos(t * 1.5 + i) * 0.14;
        }
        (xStmG.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      });

      // Open Kitchen, Wood-Fired Brick Pizza Oven & Grill Pass (East-North Zone: x = +6.45..+9.9, z = -6.9..-1.9)
      const okG = new THREE.Group();
      okG.position.set(8.2, 0, -4.4);
      sc.add(okG);
      // Domed Brick Pizza Oven & Hearth Flue (x = 9.0, z = -5.65 in world -> +0.8, -1.25 local)
      const ovenBase = bx(1.55, 0.96, 1.55, M('#7d4534', 0.85), 0.85, 0.48, -1.25, okG);
      ovenBase.userData.dishMenu = 1;
      bx(0.8, 0.52, 1.1, M('#1c1d1f', 0.7), 0.72, 0.28, -1.25, okG);
      // Stacked birch firewood logs inside oven base
      for (let li = 0; li < 4; li++) {
        cy(0.06, 0.065, 0.55, M('#9e6c42', 0.85), 0.48 + (li % 2) * 0.14, 0.16 + Math.floor(li / 2) * 0.12, -1.25, okG, 8).rotation.z = Math.PI / 2;
      }
      const ovenDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.76, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        M('#8c4f3b', 0.82)
      );
      ovenDome.position.set(0.85, 0.96, -1.25);
      ovenDome.userData.dishMenu = 1;
      okG.add(ovenDome);
      occ.push(ovenDome);
      cy(0.22, 0.26, 2.95, dkFac, 0.85, 2.9, -1.25, okG, 12);
      bx(0.32, 0.55, 0.75, M('#1d1410', 0.5), 0.28, 1.24, -1.25, okG).userData.dishMenu = 1;
      fire(8.46, 1.06, -5.65, 0.65, sc, false);
      // Stainless & Stone Grill / Plating Pass Counter (x = 7.05, z = -4.4 -> local x = -1.15)
      bx(0.95, 1.02, 4.15, M('#282a2d', 0.4, 0.6), -1.15, 0.51, 0, okG).userData.dishMenu = 1;
      bx(1.06, 0.06, 4.25, M('#f2eadf', 0.22), -1.15, 1.05, 0, okG).userData.dishMenu = 1;
      // Overhead Black-Steel Plating Gantry with 3 Warm Copper Heat Lamps
      for (const gz of [-1.85, 1.85]) bx(0.05, 1.05, 0.05, dkFac, -1.15, 1.58, gz, okG);
      bx(0.18, 0.05, 3.85, dkFac, -1.15, 2.1, 0, okG);
      for (const lz of [-1.1, 0, 1.1]) {
        cy(0.06, 0.16, 0.16, brass, -1.15, 1.94, lz, okG, 12);
        const hBulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glow);
        hBulb.position.set(-1.15, 1.84, lz);
        okG.add(hBulb);
        addHalo(7.05, 1.78, -4.4 + lz, 1.3, '#ffd28a', 0.22);
      }
      // Wood-Fired Pizza on Oak Paddle & Cast-Iron Ribeye Skillet on Pass Counter
      cy(0.22, 0.22, 0.02, wood, -1.15, 1.09, -0.7, okG, 14).userData.dishMenu = 1;
      cy(0.18, 0.18, 0.025, M('#e6a84c', 0.55), -1.15, 1.11, -0.7, okG, 14);
      cy(0.16, 0.16, 0.03, M('#c43022', 0.45), -1.15, 1.12, -0.7, okG, 14);
      cy(0.17, 0.15, 0.04, M('#1c1d1f', 0.35, 0.7), -1.15, 1.1, 0.45, okG, 14).userData.dishMenu = 1;
      bx(0.14, 0.035, 0.1, M('#5c251c', 0.5), -1.15, 1.125, 0.45, okG);
      // Animated Head Chef tending the Open Kitchen Pass
      const xChef = new THREE.Group();
      xChef.position.set(-0.2, 0, 0.25);
      okG.add(xChef);
      cy(0.2, 0.22, 0.6, M('#f4efe6', 0.8), 0, 1.15, 0, xChef, 10);
      bx(0.38, 0.46, 0.2, M('#1c1d1f', 0.55), 0, 1.12, -0.02, xChef);
      const xChHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M('#d49e72', 0.7));
      xChHead.position.y = 1.6;
      xChef.add(xChHead);
      const xChArm = new THREE.Group();
      xChArm.position.set(-0.24, 1.38, 0);
      xChef.add(xChArm);
      cy(0.045, 0.04, 0.44, M('#f4efe6', 0.8), 0, -0.2, 0.1, xChArm, 8);
      FX.push((now) => {
        const t = now / 1000;
        xChef.position.z = 0.2 + Math.sin(t * 0.55) * 0.8;
        xChArm.rotation.x = -0.85 + Math.sin(t * 2.8) * 0.2;
      });
      // Illuminated Open Kitchen Menu Board on North Wall (x = 8.2, y = 3.05)
      const okBoardTex = cv(512, 260, (g, w, h) => {
        g.fillStyle = '#1c1d1f';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#c99b4a';
        g.lineWidth = 6;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = '#f5dec0';
        g.font = '700 26px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText('OPEN KITCHEN · PIZZA & GRILL', w / 2, 48);
        g.font = '500 19px "Plus Jakarta Sans", sans-serif';
        [
          ['Margherita Sourdough', 'PKR 2,250'],
          ['Pepperoni & Hot Honey', 'PKR 2,650'],
          ['Truffle Mushroom Risotto', 'PKR 2,450'],
          ['Smoked Ribeye Steak', 'PKR 4,950'],
        ].forEach(([nmTxt, prTxt], idx) => {
          g.fillStyle = '#ebe0cf';
          g.textAlign = 'left';
          g.fillText(nmTxt, 34, 100 + idx * 36);
          g.fillStyle = '#ffad5c';
          g.textAlign = 'right';
          g.fillText(prTxt, w - 34, 100 + idx * 36);
        });
      });
      bx(2.82, 1.54, 0.04, dkFac, 8.2, 3.05, -6.95);
      const okBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(2.7, 1.42),
        new THREE.MeshBasicMaterial({ map: okBoardTex, toneMapped: false })
      );
      okBoard.position.set(8.2, 3.05, -6.91);
      okBoard.userData.dishMenu = 1;
      sc.add(okBoard);
      occ.push(okBoard);

      // Lush Grounded Indoor Botanical Planters (Oak & Matte-Black Steel Planter Boxes + Layered Monstera / Fiddle-Leaf Foliage)
      const bistroPlanter = (px: number, pz: number, tall = false) => {
        const pg = new THREE.Group();
        pg.position.set(px, 0, pz);
        sc.add(pg);
        bx(0.76, 0.54, 0.76, wood, 0, 0.27, 0, pg);
        bx(0.8, 0.05, 0.8, dkFac, 0, 0.56, 0, pg);
        bx(0.68, 0.04, 0.68, M('#2b1e14', 0.95), 0, 0.53, 0, pg);
        const stH = tall ? 1.05 : 0.62;
        for (const [sx, sz] of [
          [-0.1, -0.08],
          [0.12, 0.06],
          [0, 0.14],
        ]) {
          cy(0.035, 0.05, stH, M('#4d3826', 0.85), sx, 0.54 + stH / 2, sz, pg, 8);
        }
        for (let fi = 0; fi < (tall ? 8 : 6); fi++) {
          const ang = (fi / (tall ? 8 : 6)) * 6.283;
          const rr = 0.2 + (fi % 2) * 0.14;
          const lf = new THREE.Mesh(
            new THREE.SphereGeometry(0.24 + (fi % 2) * 0.06, 10, 8),
            M(['#366935', '#487f42', '#5b964c'][fi % 3], 0.72)
          );
          lf.scale.set(1.15, 0.78, 1.15);
          lf.position.set(Math.cos(ang) * rr, 0.56 + stH + (fi % 3) * 0.14, Math.sin(ang) * rr);
          pg.add(lf);
        }
      };
      [
        [-17.1, -3.5, true],
        [-17.1, 6.2, true],
        [-9.4, 6.3, false],
        [6.8, 6.2, true],
        [9.3, -1.35, false],
        [9.3, 3.5, true],
      ].forEach(([px, pz, tall]) => bistroPlanter(px as number, pz as number, tall as boolean));
    } else if (D === 'industrial') {
      // Custom industrial loft: brick interior, steel ducts, steakhouse open hearth + hood + backlit wine cellar wall
      wall(
        (g, w, h) => {
          g.fillStyle = '#4a2a22';
          g.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 16) {
            for (let x = ((y / 16) % 2) * 16; x < w; x += 32) {
              g.fillStyle = `hsl(8,${30 + Math.random() * 14}%,${22 + Math.random() * 9}%)`;
              g.fillRect(x + 1, y + 1, 30, 14);
            }
          }
        },
        -17.9,
        9.9,
        0,
        4.95,
        4
      );
      for (const z of [-4.5, 0, 4.5]) {
        const d = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 27, 10), M('#6a6a6e', 0.4, 0.7));
        d.rotation.z = Math.PI / 2;
        d.position.set(-4, 4.75, z);
        sc.add(d);
      }
      for (const z of [-2.2, 2.2]) {
        for (let x = -16; x <= 8; x += 2) {
          bulb(x, 3.7, z, 0.09, '#ffc46a');
          cord(x, 4.4, z, 1.4);
        }
      }
      // Backlit Wine Cellar & Bottle Lattice Wall along West Wall
      bx(0.08, 3.4, 4.6, glow, -17.94, 2.4, -1.2);
      bx(0.32, 3.5, 4.8, wood, -17.78, 2.4, -1.2);
      for (let wz = -3.2; wz <= 0.8; wz += 0.65) {
        bx(0.34, 3.4, 0.04, dkFac, -17.74, 2.4, wz);
        for (let wy = 1.05; wy <= 3.6; wy += 0.55) {
          const b = cy(0.045, 0.045, 0.34, M('#3d1b1e', 0.2), -17.64, wy, wz + 0.3, sc, 8);
          b.rotation.z = Math.PI / 2;
        }
      }
      // Brass sliding library ladder rail on wine cellar
      bx(0.04, 0.04, 5.2, brass, -17.52, 3.9, -1.2);
      // Open-flame steakhouse hearth near banquette side + Copper Exhaust Hood
      bx(2.4, 1.15, 1.1, M('#2b2420', 0.7), -12.6, 0.58, -5.8);
      bx(2.6, 0.75, 1.25, M('#b86b3a', 0.28, 0.82), -12.6, 3.35, -5.8);
      cy(0.35, 0.55, 1.35, dkFac, -12.6, 4.35, -5.8, sc, 12);
      bx(2.2, 0.04, 0.9, new THREE.MeshStandardMaterial({ color: '#1b1614', emissive: '#ff521a', emissiveIntensity: 0.95 }), -12.6, 1.16, -5.8);
      fire(-12.6, 1.15, -5.8, 0.85, sc, false);
    }

    if (D === 'parlour') {
      // Häagen-Dazs: cream & champagne-gold damask walls, warm pendant globes, framed artworks, chilled gelato showcase, waffle & espresso bar
      wall(
        (g, w, h) => {
          g.fillStyle = '#f6ede2';
          g.fillRect(0, 0, w, h);
          for (let i = 0; i < 32; i++) {
            g.fillStyle = i % 2 ? 'rgba(130, 42, 66, 0.09)' : 'rgba(217, 176, 98, 0.1)';
            g.fillRect(i * 16, 0, 8, h);
          }
          g.fillStyle = '#541628';
          g.fillRect(0, h - 12, w, 12);
        },
        -17.9,
        9.9,
        0,
        4.95,
        2
      );
      // Soft frosted-cream pendant globes with champagne brass collars
      for (let i = 0; i < 8; i++) {
        const x = -15 + i * 3.2;
        const z = i % 2 ? 2.4 : -2.4;
        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 16, 12),
          new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffd59c', emissiveIntensity: 0.72, roughness: 0.35 })
        );
        globe.position.set(x, 3.45, z);
        sc.add(globe);
        cy(0.12, 0.16, 0.14, brass, x, 3.74, z, sc, 12);
        addHalo(x, 3.45, z, 1.9, '#ffe2b8', 0.26);
        cord(x, 4.5, z, 1.25);
      }
      // Gilded Art-Deco mirrors + burgundy/gold dessert heritage frames on west wall
      const mirMat = M('#f4ebec', 0.08, 0.92);
      for (const mz of [-4.4, 4.4]) {
        bx(0.05, 2.2, 1.25, brass, -17.94, 2.45, mz);
        bx(0.06, 2.04, 1.1, mirMat, -17.92, 2.45, mz);
      }
      [
        [-2.2, 'BELGIAN', 'CHOCOLATE', '#3d1c16'],
        [2.2, 'STRAWBERRIES', '& CREAM', '#8f2948'],
      ].forEach(([mz, t1, t2, bgCol]) => {
        const artTex = cv(256, 320, (g, w, h) => {
          g.fillStyle = '#f8f1e6';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#541628';
          g.lineWidth = 10;
          g.strokeRect(14, 14, w - 28, h - 28);
          g.fillStyle = bgCol as string;
          g.beginPath();
          g.arc(w / 2, 118, 56, 0, 7);
          g.fill();
          g.fillStyle = '#541628';
          g.font = '700 26px "Cormorant Garamond", Georgia, serif';
          g.textAlign = 'center';
          g.fillText(t1 as string, w / 2, 218);
          g.fillText(t2 as string, w / 2, 250);
          g.fillStyle = '#a37a3a';
          g.font = '600 14px "Plus Jakarta Sans", sans-serif';
          g.fillText('HÄAGEN-DAZS CRAFT', w / 2, 282);
        });
        bx(0.05, 1.95, 1.45, brass, -17.94, 2.45, mz as number);
        const artP = new THREE.Mesh(
          new THREE.PlaneGeometry(1.32, 1.8),
          new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.4 })
        );
        artP.rotation.y = Math.PI / 2;
        artP.position.set(-17.9, 2.45, mz as number);
        sc.add(artP);
      });
      // Glowing Neon Ice Cream Cone Centerpiece on West Wall between dessert posters
      const neonConeTex = cv(256, 320, (g, w, h) => {
        g.fillStyle = '#2d0b16';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#d9b062';
        g.lineWidth = 8;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.shadowColor = '#ff85b3';
        g.shadowBlur = 22;
        g.strokeStyle = '#ffd27a';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(w / 2 - 44, 146);
        g.lineTo(w / 2 + 44, 146);
        g.lineTo(w / 2, 258);
        g.closePath();
        g.stroke();
        g.strokeStyle = '#ff9ec4';
        g.beginPath();
        g.arc(w / 2, 118, 46, Math.PI, 0);
        g.stroke();
        g.beginPath();
        g.arc(w / 2, 82, 30, Math.PI, 0);
        g.stroke();
        g.fillStyle = '#ffe9c6';
        g.font = '700 24px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText('REAL CREAM', w / 2, 290);
      });
      bx(0.05, 2.05, 1.55, brass, -17.94, 2.48, 0);
      const neonConeP = new THREE.Mesh(
        new THREE.PlaneGeometry(1.42, 1.9),
        new THREE.MeshBasicMaterial({ map: neonConeTex, toneMapped: false })
      );
      neonConeP.rotation.y = Math.PI / 2;
      neonConeP.position.set(-17.9, 2.48, 0);
      sc.add(neonConeP);

      // Chilled Gelato & Ice Cream Display Showcase (x = -8.6, z = -5.2) with 10 garnished flavor tubs + topping jars
      const caseX = -8.6;
      const caseZ = -5.2;
      const showcase = new THREE.Group();
      showcase.position.set(caseX, 0, caseZ);
      sc.add(showcase);
      bx(3.2, 0.96, 1.08, M('#541628', 0.45), 0, 0.48, 0, showcase).userData.dishMenu = 1;
      bx(3.26, 0.05, 1.14, M('#f6ede2', 0.2), 0, 0.98, 0, showcase);
      bx(3.28, 0.03, 1.16, brass, 0, 0.94, 0, showcase);
      bx(3.0, 0.04, 0.06, glow, 0, 1.02, 0.48, showcase);
      const glassCase = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.56, 0.98), glassM);
      glassCase.position.set(0, 1.28, 0);
      glassCase.userData.dishMenu = 1;
      showcase.add(glassCase);
      occ.push(glassCase);
      bx(3.16, 0.04, 1.02, brass, 0, 1.56, 0, showcase);
      addHalo(caseX, 1.38, caseZ + 0.15, 2.9, '#fff2dc', 0.34);

      // 10 richly sculpted & garnished gelato tubs inside refrigerated stainless pans
      const gelatoCols = [
        '#3b1a14',
        '#e57b98',
        '#fff3d4',
        '#d4883a',
        '#8ec982',
        '#ffb84d',
        '#6e4432',
        '#b84c78',
        '#e6d2b5',
        '#d68c74',
      ];
      gelatoCols.forEach((gc, idx) => {
        const col = idx % 5;
        const row = Math.floor(idx / 5);
        const px = -1.14 + col * 0.57;
        const pz = row ? 0.23 : -0.23;
        bx(0.48, 0.08, 0.34, M('#cfd6dc', 0.25, 0.85), px, 1.03, pz, showcase);
        const scoopWave = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(gc, 0.42));
        scoopWave.scale.set(1.45, 0.85, 0.95);
        scoopWave.position.set(px, 1.06, pz);
        scoopWave.userData.dishMenu = 1;
        showcase.add(scoopWave);
        occ.push(scoopWave);
        // Sculpted ripple crest / berry / wafer garnish on each gelato pan
        const garnish = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 10, 8),
          M(idx % 2 ? '#fff8eb' : '#4a1d14', 0.35)
        );
        garnish.position.set(px + (idx % 2 ? 0.05 : -0.05), 1.18, pz);
        showcase.add(garnish);
      });
      // Colorful Sprinkle, Marshmallow & Wafer Apothecary Jars + Stacked Waffle Cones on top of Showcase (y = 1.58)
      [
        [-1.1, '#ff7aa8'],
        [-0.68, '#fff7eb'],
        [-0.26, '#5c3322'],
        [0.16, '#84d498'],
      ].forEach(([jx, jCol]) => {
        cy(0.1, 0.1, 0.24, glB, jx as number, 1.71, 0.24, showcase, 12);
        cy(0.08, 0.08, 0.14, M(jCol as string, 0.6), jx as number, 1.66, 0.24, showcase, 10);
        cy(0.095, 0.095, 0.03, brass, jx as number, 1.84, 0.24, showcase, 12);
      });
      for (let cs = 0; cs < 3; cs++) {
        const stCone = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 12), M('#d89c4e', 0.7));
        stCone.rotation.x = Math.PI;
        stCone.position.set(0.85 + cs * 0.22, 1.7, 0.22);
        showcase.add(stCone);
      }

      // Illuminated Ice Cream Area Menu Board cleanly framed above Gelato Showcase (x = -8.6, z = -6.91, zero overlap)
      const flvTex = cv(540, 280, (g, w, h) => {
        g.fillStyle = '#3b0f1d';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#d9b062';
        g.lineWidth = 6;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = '#f7e6c4';
        g.font = '700 28px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText('HÄAGEN-DAZS ICE CREAM MENU', w / 2, 50);
        g.font = '500 19px "Plus Jakarta Sans", sans-serif';
        [
          ['Single Scoop (Cup / Cone)', 'PKR 950'],
          ['Double Scoop (Cup / Cone)', 'PKR 1,550'],
          ['Belgian Waffle Stack', 'PKR 1,750'],
          ['Classic Pint (473ml)', 'PKR 2,650'],
          ['Chocolate Fondue (2–4)', 'PKR 3,950'],
        ].forEach(([nm, pr], idx) => {
          g.fillStyle = '#f6ede2';
          g.textAlign = 'left';
          g.fillText(nm, 34, 96 + idx * 35);
          g.fillStyle = '#ffd27a';
          g.textAlign = 'right';
          g.fillText(pr, w - 34, 96 + idx * 35);
        });
      });
      bx(3.22, 1.67, 0.04, brass, caseX, 3.05, -6.95);
      const flvBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(3.1, 1.55),
        new THREE.MeshBasicMaterial({ map: flvTex, toneMapped: false })
      );
      flvBoard.position.set(caseX, 3.05, -6.91);
      flvBoard.userData.dishMenu = 1;
      sc.add(flvBoard);
      occ.push(flvBoard);

      // Second Illuminated Sundaes, Shakes & Coffee Board cleanly framed to the right of the Ice Cream Counter (x = 8.15)
      const shkTex = cv(512, 260, (g, w, h) => {
        g.fillStyle = '#3b0f1d';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#d9b062';
        g.lineWidth = 6;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = '#f7e6c4';
        g.font = '700 26px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText('SUNDAES, SHAKES & CAFÉ', w / 2, 50);
        g.font = '500 19px "Plus Jakarta Sans", sans-serif';
        [
          ['Crunch Parfait Sundae', 'PKR 1,650'],
          ['Brownie À La Mode', 'PKR 1,550'],
          ['Hand-Spun Milkshake', 'PKR 1,150'],
          ['Salted Caramel Affogato', 'PKR 990'],
        ].forEach(([nm, pr], idx) => {
          g.fillStyle = '#f6ede2';
          g.textAlign = 'left';
          g.fillText(nm, 34, 102 + idx * 36);
          g.fillStyle = '#ffd27a';
          g.textAlign = 'right';
          g.fillText(pr, w - 34, 102 + idx * 36);
        });
      });
      bx(2.97, 1.62, 0.04, brass, 8.15, 3.05, -6.95);
      const shkBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(2.85, 1.5),
        new THREE.MeshBasicMaterial({ map: shkTex, toneMapped: false })
      );
      shkBoard.position.set(8.15, 3.05, -6.91);
      shkBoard.userData.bar = 1;
      sc.add(shkBoard);
      occ.push(shkBoard);

      // Overhead Suspended Brass Creamery Canopy & Warm Globes above Ice Cream Counter (z = -4.9)
      bx(11.6, 0.08, 0.34, M('#541628', 0.45), 0, 3.65, -4.95);
      bx(11.66, 0.03, 0.38, brass, 0, 3.61, -4.95);
      for (const cx of [-4.5, -2.25, 0, 2.25, 4.5]) {
        cord(cx, 4.55, -4.95, 0.9);
        cy(0.02, 0.02, 0.55, brass, cx, 3.35, -4.95, sc, 6);
        const cGlobe = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 12, 10),
          new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffd59c', emissiveIntensity: 0.8, roughness: 0.3 })
        );
        cGlobe.position.set(cx, 3.04, -4.95);
        sc.add(cGlobe);
        addHalo(cx, 3.0, -4.95, 1.8, '#ffe2b8', 0.24);
      }

      // Waffle, Cold-Stone Mix-In Slab, Pint Pyramids, Sundae & Espresso Stations along Ice Cream Area Counter
      // 1) Twin Belgian Waffle Irons & Golden Waffle Stack (x = -4.2)
      for (const wx of [-4.5, -3.7]) {
        bx(0.46, 0.14, 0.44, M('#c7ccd2', 0.25, 0.85), wx, 1.24, -5.48).userData.bar = 1;
        bx(0.42, 0.04, 0.4, M('#3b2416', 0.5), wx, 1.33, -5.48);
      }
      cy(0.2, 0.2, 0.03, M('#f6ede2', 0.2), -2.9, 1.19, -5.4, sc, 14);
      for (let w = 0; w < 3; w++) cy(0.14, 0.14, 0.03, M('#d49a48', 0.65), -2.9, 1.22 + w * 0.035, -5.4, sc, 12);

      // 1b) Left-End Häagen-Dazs Pint Pyramid (x = -5.35)
      [
        [-5.48, 1.27, '#3b1a14'],
        [-5.24, 1.27, '#e57b98'],
        [-5.36, 1.49, '#fff3d4'],
      ].forEach(([px, py, pc]) => {
        const pt = cy(0.082, 0.068, 0.2, M(pc as string, 0.4), px as number, py as number, -5.36, sc, 12);
        pt.userData.bar = 1;
        occ.push(pt);
        cy(0.085, 0.085, 0.025, M('#f7e8cc', 0.3), px as number, (py as number) + 0.11, -5.36, sc, 12);
      });

      // 2) Glass Waffle-Cone Display Stand + Cold Marble Mix-In Slab + Hot Fudge Copper Warmers
      cy(0.18, 0.22, 0.04, brass, -1.8, 1.19, -5.42, sc, 12);
      cy(0.02, 0.02, 0.34, brass, -1.8, 1.36, -5.42, sc, 8);
      for (let ci = -1; ci <= 1; ci++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 10), M('#d89c4e', 0.7));
        cone.rotation.x = Math.PI;
        cone.position.set(-1.8 + ci * 0.14, 1.44, -5.42);
        cone.userData.bar = 1;
        sc.add(cone);
        occ.push(cone);
      }
      // Chilled Marble Mix-In Slab (x = -0.25) with 4 colorful topping bowls
      bx(0.88, 0.05, 0.56, M('#f4eee8', 0.14), -0.25, 1.19, -5.36).userData.bar = 1;
      bx(0.92, 0.025, 0.6, brass, -0.25, 1.175, -5.36);
      [
        [-0.58, '#3d1c14'],
        [-0.36, '#d4883a'],
        [-0.14, '#e55b84'],
        [0.08, '#93d49b'],
      ].forEach(([txX, tCol]) => {
        cy(0.08, 0.055, 0.07, M('#cfd6dc', 0.2, 0.8), txX as number, 1.25, -5.56, sc, 12);
        cy(0.072, 0.072, 0.02, M(tCol as string, 0.35), txX as number, 1.28, -5.56, sc, 10);
      });
      for (const fx of [0.55, 1.15]) {
        cy(0.14, 0.16, 0.22, M('#c4683a', 0.22, 0.85), fx, 1.28, -5.48, sc, 14);
        cy(0.11, 0.11, 0.03, brass, fx, 1.4, -5.48, sc, 12);
      }

      // 2b) Hand-Packed 473ml Pint Display Tray on Counter (x = +1.95)
      const ptCols = ['#3b1a14', '#e57b98', '#f6e7cb', '#d4883a'];
      ptCols.forEach((pc, pi) => {
        const px = 1.75 + (pi % 2) * 0.28;
        const pz = pi < 2 ? -5.36 : -5.56;
        const pt = cy(0.082, 0.068, 0.2, M(pc, 0.4), px, 1.27, pz, sc, 12);
        pt.userData.bar = 1;
        occ.push(pt);
        cy(0.085, 0.085, 0.026, M('#f7e8cc', 0.3), px, 1.38, pz, sc, 12);
      });

      // 3) Brushed Steel Double-Group Espresso Machine & Milkshake Blenders (x = +3.3)
      const espBody = bx(1.15, 0.54, 0.54, M('#cfd5dc', 0.2, 0.88), 3.3, 1.44, -5.5);
      espBody.userData.bar = 1;
      occ.push(espBody);
      bx(1.18, 0.06, 0.56, brass, 3.3, 1.72, -5.5);
      for (const bxM of [4.45, 4.95]) {
        const bl = cy(0.11, 0.13, 0.16, M('#281a14', 0.4), bxM, 1.25, -5.48, sc, 12);
        bl.userData.bar = 1;
        occ.push(bl);
        cy(0.09, 0.06, 0.26, glB, bxM, 1.46, -5.48, sc, 12);
      }

      // 4) Entrance Multi-Tier Flowing Belgian Chocolate Fondue & Topping Fountain Island (x = 8.35, z = -2.25)
      const fndG = new THREE.Group();
      fndG.position.set(8.35, 0, -2.25);
      sc.add(fndG);
      const fndBase = cy(0.68, 0.72, 0.92, M('#541628', 0.45), 0, 0.46, 0, fndG, 24);
      fndBase.userData.dishMenu = 1;
      occ.push(fndBase);
      cy(0.75, 0.75, 0.05, M('#faf2e6', 0.18), 0, 0.94, 0, fndG, 24).userData.dishMenu = 1;
      cy(0.77, 0.77, 0.03, brass, 0, 0.9, 0, fndG, 24);
      // 3-tier cascading melted dark chocolate fountain
      const chocMat = M('#2e130c', 0.14, 0.08);
      cy(0.32, 0.28, 0.1, brass, 0, 1.02, 0, fndG, 20);
      cy(0.28, 0.28, 0.03, chocMat, 0, 1.08, 0, fndG, 18);
      cy(0.06, 0.08, 0.62, chocMat, 0, 1.38, 0, fndG, 14);
      const chTierA = cy(0.22, 0.18, 0.05, chocMat, 0, 1.32, 0, fndG, 18);
      const chTierB = cy(0.15, 0.11, 0.05, chocMat, 0, 1.54, 0, fndG, 18);
      const chCrown = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), chocMat);
      chCrown.position.set(0, 1.72, 0);
      chCrown.userData.dishMenu = 1;
      fndG.add(chCrown);
      occ.push(chCrown);
      // Animated cascading chocolate rings
      const fndStreams = [0, 1, 2].map((si) => {
        const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.12 + si * 0.06, 0.014, 6, 18), chocMat);
        sRing.rotation.x = Math.PI / 2;
        sRing.position.set(0, 1.6 - si * 0.18, 0);
        fndG.add(sRing);
        return sRing;
      });
      FX.push((now) => {
        const t = now / 1000;
        chTierA.rotation.y = t * 0.7;
        chTierB.rotation.y = -t * 0.9;
        fndStreams.forEach((sr, i) => {
          const ph = (t * 0.85 + i * 0.33) % 1;
          sr.position.y = 1.68 - ph * 0.58;
          const scR = 0.75 + ph * 0.95;
          sr.scale.setScalar(scR);
        });
      });
      // 6 colorful glass topping bowls around the chocolate fountain
      ['#e55b84', '#fff5de', '#93d49b', '#d4883a', '#ffb84d', '#5c3322'].forEach((tc, ti) => {
        const anT = (ti / 6) * Math.PI * 2;
        const bxT = Math.cos(anT) * 0.5;
        const bzT = Math.sin(anT) * 0.5;
        cy(0.11, 0.08, 0.08, glB, bxT, 1.0, bzT, fndG, 12);
        const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(tc, 0.45));
        topDome.position.set(bxT, 1.02, bzT);
        fndG.add(topDome);
      });
      addHalo(8.35, 1.65, -2.25, 2.2, '#ffd8a8', 0.3);

      // 5) Rotating Chilled Ice Cream Cake & Macaron Glass Vitrine (x = 7.8, z = -5.0)
      const cakeG = new THREE.Group();
      cakeG.position.set(7.8, 0, -5.0);
      sc.add(cakeG);
      const ckBase = cy(0.58, 0.62, 0.88, M('#541628', 0.45), 0, 0.44, 0, cakeG, 24);
      ckBase.userData.dishMenu = 1;
      occ.push(ckBase);
      cy(0.64, 0.64, 0.05, M('#faf2e6', 0.18), 0, 0.9, 0, cakeG, 24);
      const ckGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.25, 24), glassM);
      ckGlass.position.set(0, 1.54, 0);
      ckGlass.userData.dishMenu = 1;
      cakeG.add(ckGlass);
      occ.push(ckGlass);
      cy(0.6, 0.6, 0.05, brass, 0, 2.18, 0, cakeG, 24);
      const cakeSpin = new THREE.Group();
      cakeG.add(cakeSpin);
      cy(0.03, 0.03, 1.18, brass, 0, 1.54, 0, cakeSpin, 10);
      // 3 tiered illuminated dessert plates holding sculpted Häagen-Dazs Ice Cream Cakes & Macarons
      [
        [1.06, '#3b1a14', '#e55b84', 0.25],
        [1.46, '#f6e7cb', '#d4883a', 0.22],
        [1.84, '#e57b98', '#fff4dc', 0.19],
      ].forEach(([ty, cBody, cTrim, cRad]) => {
        cy(0.42, 0.42, 0.02, glB, 0, ty as number, 0, cakeSpin, 20);
        const ckBody = cy(cRad as number, (cRad as number) * 1.04, 0.18, M(cBody as string, 0.4), 0, (ty as number) + 0.1, 0, cakeSpin, 18);
        ckBody.userData.dishMenu = 1;
        cy((cRad as number) * 1.02, (cRad as number) * 1.02, 0.04, M(cTrim as string, 0.35), 0, (ty as number) + 0.19, 0, cakeSpin, 18);
        for (let mcI = 0; mcI < 6; mcI++) {
          const ma = (mcI / 6) * 6.283;
          const mac = cy(
            0.045,
            0.045,
            0.035,
            M(['#ff9bc0', '#ffe4a8', '#a8deb4', '#cfa8e8', '#f5c092', '#8cd4e6'][mcI], 0.45),
            Math.cos(ma) * 0.33,
            (ty as number) + 0.03,
            Math.sin(ma) * 0.33,
            cakeSpin,
            10
          );
          mac.userData.dishMenu = 1;
        }
      });
      FX.push((now) => {
        cakeSpin.rotation.y = (now / 1000) * 0.42;
      });
      addHalo(7.8, 1.6, -5.0, 2.2, '#fff0d8', 0.28);
    }

    if (D === 'desi') {
      // Kolachi Do Darya: Mughal emerald & gold walls, Jali Lattice Dividers, Brass Thaal Medallions, Copper Handi Shelf, Tandoor & Sigri
      wall(
        (g, w, h) => {
          g.fillStyle = '#17432c';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#d6ac52';
          g.lineWidth = 3;
          for (let x = 0; x < w; x += 64) {
            for (let y = 0; y < h; y += 64) {
              g.beginPath();
              g.arc(x + 32, y + 64, 28, Math.PI, 0);
              g.lineTo(x + 60, y + 64);
              g.moveTo(x + 4, y + 64);
              g.lineTo(x + 4, y + 30);
              g.stroke();
              g.beginPath();
              g.arc(x + 32, y + 40, 6, 0, 7);
              g.stroke();
            }
          }
        },
        -17.9,
        9.9,
        0,
        4.4,
        3
      );
      wall(
        (g, w, h) => {
          const c = ['#d93a2a', '#f2b632', '#1f8a5a', '#2a5fc2', '#f4eedc'];
          for (let x = 0; x < w; x += 32) {
            g.fillStyle = c[(x / 32) % 5];
            g.fillRect(x, 0, 32, h);
            g.fillStyle = '#17120e';
            g.beginPath();
            g.arc(x + 16, h / 2, 9, 0, 7);
            g.fill();
          }
        },
        -17.9,
        9.9,
        4.4,
        4.95,
        4
      );
      const rg = tx(512, 512, (g, w, h) => {
        g.translate(w / 2, h / 2);
        for (let r = 250; r > 20; r -= 28) {
          g.fillStyle = ((r / 28) | 0) % 2 ? '#e9cf9a' : '#9c3b24';
          g.beginPath();
          g.arc(0, 0, r, 0, 7);
          g.fill();
        }
        for (let i = 0; i < 16; i++) {
          g.rotate(Math.PI / 8);
          g.fillStyle = '#1f5a3a';
          g.beginPath();
          g.ellipse(150, 0, 40, 14, 0, 0, 7);
          g.fill();
        }
      });
      const fm = new THREE.Mesh(
        new THREE.CircleGeometry(3.2, 48),
        new THREE.MeshStandardMaterial({
          map: rg,
          roughness: 0.8,
          polygonOffset: true,
          polygonOffsetFactor: -3,
        })
      );
      fm.rotation.x = -Math.PI / 2;
      fm.position.set(-4, 0.014, 0);
      sc.add(fm);
      for (let i = 0; i < 10; i++) {
        const x = -15 + i * 2.7;
        const z = i % 2 ? 2.6 : -2.6;
        const l = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.2, 0.5, 6),
          new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff9a2a', emissiveIntensity: 0.9 })
        );
        l.position.set(x, 3.5, z);
        sc.add(l);
        addHalo(x, 3.5, z, 1.5, '#ffd080', 0.22);
        const t = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.25, 6), brass);
        t.position.set(x, 3.87, z);
        sc.add(t);
        cord(x, 4.5, z, 1.3);
      }
      // Carved Mughal Jali Brass & Walnut Lattice Screen Dividers flanking central carpet
      for (const jx of [-6.95, 1.4]) {
        bx(0.08, 2.25, 0.85, wood, jx, 1.15, 0.15);
        bx(0.04, 1.95, 0.65, brass, jx, 1.2, 0.15);
        for (let jy = 0.55; jy <= 1.85; jy += 0.32) {
          bx(0.06, 0.04, 0.68, wood, jx, jy, 0.15);
        }
      }
      // Hand-hammered Copper Handi & Brass Samovar display on back-bar pedestal + Thaal wall medallions
      for (let hi = 0; hi < 3; hi++) {
        cy(0.18, 0.22, 0.24, M('#c86b3a', 0.25, 0.85), -4.5 + hi * 4.5, 1.28, -5.25, sc, 14);
        cy(0.14, 0.14, 0.04, brass, -4.5 + hi * 4.5, 1.42, -5.25, sc, 12);
      }
      for (const txM of [-15.2, -13.0, -10.8]) {
        const thaal = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 24), brass);
        thaal.rotation.x = Math.PI / 2;
        thaal.position.set(txM, 3.2, -6.93);
        sc.add(thaal);
      }
      // Live Kolachi Charcoal BBQ Sigri, Clay Tandoor & Interactive Open Kitchen Station
      const bbq = new THREE.Group();
      bbq.position.set(-13.6, 0, 12.2);
      sc.add(bbq);
      const bbqStone = M('#6e2f20', 0.85);
      const bbqEmber = new THREE.MeshStandardMaterial({
        color: '#2b0d06',
        emissive: '#ff521a',
        emissiveIntensity: 1.35,
      });
      // Main sandstone/brick grill hearth & marble serving pass
      const hearth = bx(4.8, 0.96, 1.5, bbqStone, 0, 0.48, 0, bbq);
      hearth.userData.dishMenu = 1;
      bx(5.0, 0.06, 0.55, M('#efe4cf', 0.2), 0, 1.0, 0.55, bbq).userData.dishMenu = 1;
      // Glowing charcoal pit + skewers gently turning over the embers
      bx(3.2, 0.1, 0.72, bbqEmber, 0.25, 0.98, -0.18, bbq);
      const skewers: THREE.Group[] = [];
      for (let s = 0; s < 6; s++) {
        const sg = new THREE.Group();
        sg.position.set(-1.1 + s * 0.54, 1.14, -0.18);
        cy(0.014, 0.014, 0.96, M('#d4d8dc', 0.2, 0.9), 0, 0, 0, sg, 6).rotation.x = Math.PI / 2;
        for (let m = -2; m <= 2; m++) {
          bx(0.065, 0.065, 0.09, M(s % 2 ? '#c44d24' : '#e09b52', 0.65), 0, 0, m * 0.13, sg);
        }
        bbq.add(sg);
        skewers.push(sg);
      }
      // Authentic clay Tandoor oven with glowing mouth & copper Handis on pass
      const tandoor = cy(0.5, 0.66, 1.08, M('#a84d32', 0.85), -2.2, 0.54, -0.05, bbq, 16);
      tandoor.userData.dishMenu = 1;
      occ.push(tandoor);
      cy(0.3, 0.3, 0.05, bbqEmber, -2.2, 1.08, -0.05, bbq, 14);
      for (let hi = 0; hi < 3; hi++) {
        const handi = cy(0.16, 0.2, 0.2, M('#c86b3a', 0.22, 0.88), -1.1 + hi * 1.1, 1.13, 0.56, bbq, 14);
        handi.userData.dishMenu = 1;
        occ.push(handi);
        cy(0.12, 0.12, 0.04, brass, -1.1 + hi * 1.1, 1.25, 0.56, bbq, 10);
      }
      // Wrought-iron canopy posts, brass exhaust hood & warm hanging lanterns
      for (const [px, pz] of [
        [-2.35, -0.72],
        [2.35, -0.72],
        [-2.35, 0.72],
        [2.35, 0.72],
      ]) {
        cy(0.06, 0.07, 2.75, brass, px, 1.38, pz, bbq, 8);
      }
      bx(5.1, 0.32, 1.75, M('#281a14', 0.55, 0.35), 0, 2.86, 0, bbq).userData.dishMenu = 1;
      bx(5.18, 0.05, 1.82, brass, 0, 2.7, 0, bbq);
      for (const lx of [-1.6, 0, 1.6]) {
        const glb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.22, 8), glow);
        glb.position.set(lx, 2.55, 0.85);
        bbq.add(glb);
        addHalo(-13.6 + lx, 2.55, 13.05, 1.7, '#ffb868', 0.28);
      }
      // Illuminated Live BBQ & Tandoor Signage Banner (clickable menu entry)
      const bbqSignTex = cv(512, 112, (g, w, h) => {
        g.fillStyle = '#17100c';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#e6b96e';
        g.lineWidth = 4;
        g.strokeRect(6, 6, w - 12, h - 12);
        g.fillStyle = '#ffd27a';
        g.font = '700 32px "Cormorant Garamond", Georgia, serif';
        g.textAlign = 'center';
        g.fillText('LIVE CHARCOAL BBQ & TANDOOR', w / 2, 46);
        g.fillStyle = '#f6ecd9';
        g.font = '600 18px "Plus Jakarta Sans", sans-serif';
        g.fillText('Click Grill Station to View Menu & Order', w / 2, 84);
      });
      const bbqSign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 0.72),
        new THREE.MeshBasicMaterial({ map: bbqSignTex, toneMapped: false })
      );
      bbqSign.position.set(0, 3.38, 0.88);
      bbqSign.userData.dishMenu = 1;
      bbq.add(bbqSign);
      occ.push(bbqSign);
      // Animated Grill Master tending the sigri behind the hearth
      const grillChef = new THREE.Group();
      grillChef.position.set(0.3, 0, -1.05);
      bbq.add(grillChef);
      cy(0.2, 0.22, 0.62, M('#f4efe6', 0.8), 0, 1.15, 0, grillChef, 10);
      bx(0.4, 0.48, 0.2, M('#1b452c', 0.6), 0, 1.12, 0.04, grillChef);
      const chefHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M('#d49e72', 0.7));
      chefHead.position.y = 1.6;
      grillChef.add(chefHead);
      cy(0.14, 0.14, 0.16, M('#f7f4ec', 0.85), 0, 1.76, 0, grillChef, 10);
      const chefArm = new THREE.Group();
      chefArm.position.set(0.25, 1.38, 0);
      grillChef.add(chefArm);
      cy(0.045, 0.04, 0.45, M('#f4efe6', 0.8), 0, -0.2, 0.1, chefArm, 8);
      FX.push((now) => {
        const t = now / 1000;
        skewers.forEach((sg, idx) => {
          sg.rotation.z = t * (1.2 + (idx % 2) * 0.4) + idx;
        });
        grillChef.position.x = 0.2 + Math.sin(t * 0.7) * 0.65;
        chefArm.rotation.x = -0.9 + Math.sin(t * 3.2) * 0.25;
      });
      fire(-13.35, 1.02, 12.0, 1.05, sc, false);
    }

    if (D === 'lantern') {
      wall(
        (g, w, h) => {
          g.fillStyle = '#4a1410';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#d9a640';
          g.lineWidth = 3;
          for (let x = 0; x < w; x += 64) {
            for (let y = 0; y < h; y += 64) {
              g.strokeRect(x + 8, y + 8, 48, 48);
              g.strokeRect(x + 22, y + 22, 20, 20);
            }
          }
        },
        -17.9,
        9.9,
        0,
        4.95,
        3
      );
      const lm = new THREE.MeshStandardMaterial({
        color: '#d33a2a',
        emissive: '#ff3a1a',
        emissiveIntensity: 0.85,
        roughness: 0.6,
      });
      for (let i = 0; i < 12; i++) {
        const x = -15.5 + i * 2.2;
        const z = i % 2 ? 2.6 : -2.6;
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), lm);
        l.scale.y = 0.85;
        l.position.set(x, 3.5, z);
        sc.add(l);
        cy(0.12, 0.12, 0.06, brass, x, 3.78, z, sc, 10);
        cord(x, 4.4, z, 1.2);
      }
    }
  }

  // Lighting
  const hemi = new THREE.HemisphereLight('#ffcf9a', '#4a2a22', 0.55);
  sc.add(hemi);
  const sun = new THREE.DirectionalLight('#ff9a4a', 2);
  sun.castShadow = !sw;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 16, top: 14, bottom: -14, near: 1, far: 70 });
  sun.shadow.bias = -0.0006;
  sc.add(sun, sun.target);

  // Tables & Bar Counter Seats layout (synchronized with shared Admin blueprint & bookings)
  const TB: WalkTable[] = getWalkTableBlueprint(restaurant).map((bp) => {
    const eff = getEffectiveWalkTable(restaurant, bp);
    return {
      id: bp.id,
      z: bp.z,
      x: bp.x,
      zz: bp.zz,
      s: eff.seats,
      b: eff.isBooked,
      bookedSeats: eff.bookedSeats,
      remainingSeats: eff.remainingSeats,
      remainingCount: eff.remainingCount,
      removed: eff.removed,
      bp,
      y: bp.y,
      baseY: bp.baseY,
    };
  });

  // Indoor & Outdoor Rooftop Stairs + Rooftop Deck
  const _S0 = sc.children.length;
  for (let i = 0; i < 27; i++) {
    const top = ((i + 1) * 5.3) / 27;
    const zc = 6.2 - ((i + 0.5) * 7.6) / 27;
    bx(1.6, top, 7.6 / 27, wood, -17, top / 2, zc);
    if (i % 3 === 0) bx(1.4, 0.03, 0.05, glow, -17, top + 0.02, zc + 0.12);
  }
  const hr = bx(0.06, 0.06, 9.4, brass, -16.15, 3.65, 2.4);
  hr.rotation.x = 0.611;
  bx(0.07, 1, 0.07, brass, -16.15, 0.5, 6.2);
  bx(0.07, 1, 0.07, brass, -16.15, 5.8, -1.4);
  if (!TH.roof) sc.children.slice(_S0).forEach((o) => { o.visible = false; });

  bx(13, 0.06, 0.12, glow, 0, 4.55, -6.5);
  bx(13, 0.06, 0.12, glow, -12, 4.55, -6.5);

  const plk = cv(128, 128, (g, w, h) => {
    g.fillStyle = '#8a6038';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#7a5232' : '#946a40';
      g.fillRect(0, i * 16, w, 14);
    }
  });
  plk.wrapS = plk.wrapT = THREE.RepeatWrapping;
  [
    [28, 5.6, -4, -4.2],
    [28, 5.6, -4, 4.2],
    [25.9, 2.8, -2.95, 0],
  ].forEach(([w, h, x, z]) => {
    const t = plk.clone();
    t.needsUpdate = true;
    t.repeat.set(w / 1.5, h / 1.5);
    texturesToDispose.push(t);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.012, z);
    m.receiveShadow = true;
    roof.add(m);
    occ.push(m);
  });

  const rail = (x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), glassM);
    m.position.set(x, 0.55, z);
    roof.add(m);
    bx(w, 0.06, d + 0.06, brass, x, 1.08, z, roof);
  };
  rail(-2.2, 6.9, 24.4, 0.04);
  rail(-4, -6.9, 28, 0.04);
  rail(-17.9, 0, 0.04, 14);
  rail(-17, 1.4, 2.1, 0.04);
  rail(-15.9, 0, 0.04, 2.8);
  bx(0.3, 1.1, 14, plas, 10.15, 0.55, 0, roof);
  bx(0.4, 0.08, 14, brass, 10.15, 1.12, 0, roof);
  bx(0.1, 0.05, 14, glow, 10.4, 1.15, 0, roof);

  const sp: number[] = [];
  const wire = (a: THREE.Vector3, b: THREE.Vector3, sag: number, cnt: number, par: THREE.Object3D = roof) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= cnt; i++) {
      const u = i / cnt;
      pts.push(
        new THREE.Vector3(
          a.x + (b.x - a.x) * u,
          a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag,
          a.z + (b.z - a.z) * u
        )
      );
    }
    par.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#2a1d15' })));
    pts.forEach((p) => sp.push(p.x, (par === roof ? 5.32 : 0) + p.y, p.z));
  };
  for (const x of [-14, -9, -4, 1, 6]) {
    wire(new THREE.Vector3(x, 3.1, -6.8), new THREE.Vector3(x, 3.1, 6.8), 0.55, 24);
    for (const z of [-6.8, 6.8]) cy(0.05, 0.05, 3.1, brass, x, 1.55, z, roof, 8);
  }
  for (const z of [-3, 0.2, 3.4]) {
    wire(new THREE.Vector3(-17.8, 3.3, z), new THREE.Vector3(9.6, 3.3, z), 0.8, 42);
    for (const x of [-17.8, 9.6]) cy(0.05, 0.05, 3.3, brass, x, 1.65, z, roof, 8);
  }
  // Ground-level Outdoor Terrace, Cabana & Seaside Pier Overhead String Lights for ALL restaurants!
  const gTerZ0 = seaside ? 16.2 : 8.2;
  const gTerZ1 = seaside ? 28.8 : 23.2;
  for (const px of [-9.8, 0, 9.8]) {
    cy(0.05, 0.06, 3.65, brass, px, 1.82, gTerZ0, sc, 8);
    cy(0.05, 0.06, 3.65, brass, px, 1.82, gTerZ1, sc, 8);
    wire(new THREE.Vector3(px, 3.58, gTerZ0), new THREE.Vector3(px, 3.58, gTerZ1), 0.65, 22, sc);
  }
  for (const pz of [gTerZ0 + 1.5, (gTerZ0 + gTerZ1) / 2, gTerZ1 - 1.5]) {
    wire(new THREE.Vector3(-9.8, 3.58, pz), new THREE.Vector3(9.8, 3.58, pz), 0.72, 26, sc);
  }
  // Diagonal festoon strings framing entrance & outdoor patio
  wire(new THREE.Vector3(10.4, 4.4, -6.4), new THREE.Vector3(17.0, 3.15, -5.5), 0.45, 14, sc);
  wire(new THREE.Vector3(10.4, 4.4, 6.4), new THREE.Vector3(17.0, 3.15, 5.5), 0.45, 14, sc);
  wire(new THREE.Vector3(13.0, 3.15, -2.2), new THREE.Vector3(21.0, 3.15, -2.2), 0.35, 14, sc);
  wire(new THREE.Vector3(13.0, 3.15, 2.2), new THREE.Vector3(21.0, 3.15, 2.2), 0.35, 14, sc);

  const stM = new THREE.PointsMaterial({
    size: 0.44,
    map: gl2,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: '#ffd28a',
    opacity: 0,
  });
  sc.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), stM));

  // Rooftop sky bar + plunge pool + firepit
  bx(8, 1.1, 0.9, wood, 5.4, 0.55, -5.7, roof);
  bx(8.2, 0.07, 1.1, brass, 5.4, 1.13, -5.7, roof);
  bx(7.6, 0.7, 0.08, glow, 5.4, 2, -6.85, roof);
  cy(0.7, 0.8, 0.4, M('#3a3430', 0.9), -1, 0.2, -0.4, roof, 18);
  const co = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 20),
    new THREE.MeshBasicMaterial({ color: '#ff5a1a', toneMapped: false })
  );
  co.rotation.x = -Math.PI / 2;
  co.position.set(-1, 0.42, -0.4);
  roof.add(co);
  fire(-1, 0.45, -0.4, 1.6, roof);

  [
    [-1, -2.4, 0],
    [-1, 1.6, Math.PI],
    [-3.2, -0.4, Math.PI / 2],
    [1.2, -0.4, -Math.PI / 2],
  ].forEach(([x, z, r]) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = r;
    roof.add(g);
    bx(2, 0.4, 0.8, rust, 0, 0.3, 0, g);
    bx(2, 0.5, 0.2, rust, 0, 0.7, -0.4, g);
  });

  if (TH.roof) {
    // Rooftop plunge pool on Xander's & Kolachi
    const pw = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.7), poolMat(6, 1.7));
    pw.rotation.x = -Math.PI / 2;
    pw.position.set(-13.5, 0.06, -5.4);
    roof.add(pw);
    bx(6.4, 0.14, 0.2, brass, -13.5, 0.07, -4.5, roof);
    bx(6.4, 0.14, 0.2, brass, -13.5, 0.07, -6.3, roof);

    [
      [-17.2, 6.2],
      [9.2, 6.2],
      [-17.2, -6.2],
      [9.2, -6.2],
    ].forEach((p) => {
      palm2(p[0], p[1], 3, 0.6, 5.82);
    });
  }

  // Outside stairs to rooftop
  const _O0 = sc.children.length;
  const mar = M('#eee6d6', 0.2);
  for (let i = 0; i < 27; i++) {
    const top = ((i + 1) * 5.3) / 27;
    const xc = -7 - ((i + 0.5) * 7.6) / 27;
    bx(7.6 / 27, top, 1.8, mar, xc, top / 2, 8.2);
    bx(0.03, 0.025, 1.8, brass, xc + 0.135, top, 8.2);
  }
  bx(3.4, 0.34, 2.3, mar, -16.1, 5.16, 8.15);
  if (!TH.roof) sc.children.slice(_O0).forEach((o) => { o.visible = false; });

  // Interior Rug & Chandeliers
  const rugT = cv(256, 256, (g) => {
    g.fillStyle = bistro ? '#5c5347' : '#5a1f26';
    g.beginPath();
    g.arc(128, 128, 126, 0, 7);
    g.fill();
    g.strokeStyle = bistro ? '#e7d8be' : '#c9a05a';
    g.lineWidth = 4;
    for (const r of bistro ? [118, 102] : [118, 96, 60]) {
      g.beginPath();
      g.arc(128, 128, r, 0, 7);
      g.stroke();
    }
  });
  const rugM = new THREE.MeshStandardMaterial({ map: rugT, transparent: true, opacity: bistro ? 0.48 : 1, roughness: 0.95, depthWrite: false });
  const chand = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, 3.95, z);
    sc.add(g);
    cy(0.02, 0.02, 1.1, brass, 0, 0.75, 0, g, 6);
    for (const [r, y, cnt] of [
      [0.9, 0, 12],
      [0.55, 0.3, 8],
    ]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 28), brass);
      t.rotation.x = Math.PI / 2;
      t.position.y = y;
      g.add(t);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * 6.283;
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), glow);
        c.position.set(Math.cos(a) * r, y + 0.08, Math.sin(a) * r);
        g.add(c);
        const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glB);
        drop.position.set(Math.cos(a) * r, y - 0.12, Math.sin(a) * r);
        g.add(drop);
      }
    }
    addHalo(0, 0.35, 0, 3.2, '#ffda94', 0.28, g);
    HX.push(x, 4.05, z);
  };
  if (!bistro) {
    chand(0, 0.15);
    chand(-8.25, 0.15);
    chand(-14, 0.15);
  }

  // Garden marble water fountain (visible in garden parlour / street outside terrace)
  if (!seaside) {
    const fx = 21.5;
    const fz = 6.2;
    cy(1.7, 1.8, 0.5, M('#cdbb98', 0.6), fx, 0.25, fz, sc, 24);
    const wt = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: '#4fc3d9', emissive: '#1f7f99', emissiveIntensity: 0.6, roughness: 0.1 })
    );
    wt.position.set(fx, 0.5, fz);
    sc.add(wt);
    cy(0.25, 0.35, 1.1, M('#cdbb98', 0.6), fx, 0.9, fz, sc, 14);
    cy(0.8, 0.6, 0.12, M('#cdbb98', 0.6), fx, 1.4, fz, sc, 20);
    cy(0.7, 0.7, 0.04, wt.material, fx, 1.47, fz, sc, 20);
    cy(0.1, 0.15, 0.6, brass, fx, 1.7, fz, sc, 10);
    const dp = new Float32Array(150);
    const dv: [number, number, number][] = [];
    for (let i = 0; i < 50; i++) {
      dv.push([Math.random() * 6.28, 0.6 + Math.random() * 0.5, Math.random()]);
      dp[i * 3 + 1] = -9;
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dm = new THREE.Points(
      dg,
      new THREE.PointsMaterial({
        size: 0.09,
        map: gl2,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: '#bfeaff',
      })
    );
    dm.frustumCulled = false;
    sc.add(dm);
    FX.push((now) => {
      for (let i = 0; i < 50; i++) {
        const v = dv[i];
        const t = ((now / 1000) * v[1] + v[2]) % 1;
        const r = t * 1.3;
        dp[i * 3] = fx + Math.cos(v[0]) * r;
        dp[i * 3 + 1] = 1.8 + Math.sin(t * 3.14) * 1.1 - t * t * 0.4;
        dp[i * 3 + 2] = fz + Math.sin(v[0]) * r;
      }
      (dg.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    });
  }

  // Order Cabin (Open Kitchen / Interactive Click Target)
  const cab = new THREE.Group();
  cab.position.set(12.2, 0, 12.5);
  sc.add(cab);
  const cb = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const o = bx(w, h, d, m, x, y, z, cab);
    o.userData.cabin = 1;
    return o;
  };
  cb(4.2, 0.16, 3.4, wood, 0, 0.08, 0);
  for (const [x, z] of [
    [-2, -1.6],
    [2, -1.6],
    [-2, 1.6],
    [2, 1.6],
  ]) {
    cb(0.12, 3, 0.12, brass, x, 1.66, z);
  }
  cb(4.8, 0.2, 3.9, wood, 0, 3.2, 0);
  cb(4.9, 0.05, 4, brass, 0, 3.32, 0);
  const mbTex = cv(512, 256, (g, w, h) => {
    g.fillStyle = '#17100c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a05a';
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#e6b96e';
    g.font = '600 32px "Cormorant Garamond", Georgia, serif';
    g.textAlign = 'center';
    g.fillText(`${restaurant.name.toUpperCase()} · KITCHEN MENU`, w / 2, 52);
    g.font = '500 20px "Plus Jakarta Sans", sans-serif';
    g.fillStyle = '#f6ecd9';
    Object.values(MN)
      .flat()
      .slice(0, 5)
      .forEach((item, idx) => {
        g.textAlign = 'left';
        g.fillText(item[0], 36, 100 + idx * 34);
        g.textAlign = 'right';
        g.fillText(fmt(item[1]), w - 36, 100 + idx * 34);
      });
  });
  const mbp = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.3),
    new THREE.MeshBasicMaterial({ map: mbTex, toneMapped: false })
  );
  mbp.rotation.y = -Math.PI / 2;
  mbp.position.set(1.88, 2.35, 0);
  mbp.userData.cabin = 1;
  occ.push(mbp);
  cab.add(mbp);
  cb(0.9, 1.05, 3.4, M('#2a1d15', 0.5), -1.4, 0.68, 0);
  cb(1.1, 0.06, 3.6, M('#efe8da', 0.15), -1.4, 1.23, 0);
  const nsTex = cv(512, 96, (g, w, h) => {
    g.font = '600 54px "Cormorant Garamond", Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#ffb45e';
    g.shadowBlur = 18;
    g.fillStyle = '#ffe2a8';
    g.fillText('ORDER HERE', w / 2, h / 2);
  });
  const nsp = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.52),
    new THREE.MeshBasicMaterial({ map: nsTex, transparent: true, toneMapped: false })
  );
  nsp.rotation.y = -Math.PI / 2;
  nsp.position.set(-2.12, 2.75, 0);
  nsp.userData.cabin = 1;
  occ.push(nsp);
  cab.add(nsp);
  const cl = new THREE.PointLight('#ffb45e', 0, 7);
  cl.position.set(12, 2.5, 12.5);
  sc.add(cl);
  lights.push(cl);

  // Back-counter shelving (Ice Cream Pint Tubs & Creamery Display for Häagen-Dazs, Bar shelves elsewhere)
  const gy = 1.165;
  {
    const shM = new THREE.MeshStandardMaterial({
      color: parlour ? '#4e1f2d' : bistro ? '#6e4629' : '#3a2418',
      roughness: 0.4,
    });
    const ys = parlour || bistro ? [1.47, 2.28, 2.98, 3.68] : [1.47, 2.52, 3.12, 4.12];
    const shW = parlour ? 12.6 : bistro ? 10.4 : 14.6;
    const shX = bistro ? -0.4 : 0;
    for (const y of ys) {
      bx(shW, 0.04, 0.34, shM, shX, y - 0.02, -6.78);
      bx(shW, 0.02, 0.03, bistro ? M('#1c1d1f', 0.4, 0.5) : brass, shX, y, -6.6);
    }
    if (parlour) {
      const PN = 128;
      const pintCols = ['#3b1a14', '#f6e7cb', '#e57b98', '#d4883a', '#b94c70', '#c69f68', '#88b878', '#541628'];
      const pm = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.088, 0.072, 1, 14),
        new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.05 }),
        PN
      );
      const lidM = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.092, 0.092, 0.032, 14),
        new THREE.MeshStandardMaterial({ color: '#f7e8cc', roughness: 0.3 }),
        PN
      );
      const mx = new THREE.Matrix4();
      const lm = new THREE.Matrix4();
      const cl2 = new THREE.Color();
      let pi = 0;
      ys.forEach((y) => {
        for (let x = -5.85; x <= 5.86 && pi < PN; x += 0.42) {
          if (Math.random() < 0.14) continue;
          const h = 0.22 + Math.random() * 0.06;
          cl2.set(pintCols[Math.floor(Math.random() * pintCols.length)]);
          mx.makeScale(1, h, 1).setPosition(x, y + h / 2, -6.76);
          pm.setMatrixAt(pi, mx);
          pm.setColorAt(pi, cl2);
          lm.makeTranslation(x, y + h + 0.015, -6.76);
          lidM.setMatrixAt(pi, lm);
          pi++;
        }
      });
      pm.count = pi;
      pm.frustumCulled = false;
      pm.instanceMatrix.needsUpdate = true;
      if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
      lidM.count = pi;
      lidM.frustumCulled = false;
      lidM.instanceMatrix.needsUpdate = true;
      sc.add(pm, lidM);
    } else {
      const BN = 180;
      const cols = bistro
        ? ['#7c4b27', '#365846', '#d9a452', '#f4eee2', '#2b241f', '#8f4f32']
        : ['#2d4a2a', '#6b2a1f', '#c9a36a', '#1d2f4a', '#3a1f3a', '#8a6a2a'];
      const bm = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(bistro ? 0.052 : 0.04, bistro ? 0.055 : 0.045, 1, 8),
        new THREE.MeshStandardMaterial({ roughness: bistro ? 0.35 : 0.2, metalness: 0.15 }),
        BN
      );
      const mx = new THREE.Matrix4();
      const cl2 = new THREE.Color();
      let bi = 0;
      const xMin = bistro ? -5.1 : -7;
      const xMax = bistro ? 4.35 : 7.01;
      ys.forEach((y, si) => {
        for (let x = xMin; x <= xMax && bi < BN; x += 0.28) {
          if (Math.random() < 0.12) continue;
          const h = 0.22 + Math.random() * 0.16 + (si === 3 ? 0.1 : 0);
          cl2.set(cols[Math.floor(Math.random() * cols.length)]);
          mx.makeScale(1, h, 1).setPosition(x, y + h / 2, -6.76);
          bm.setMatrixAt(bi, mx);
          bm.setColorAt(bi, cl2);
          bi++;
        }
      });
      bm.count = bi;
      bm.frustumCulled = false;
      bm.instanceMatrix.needsUpdate = true;
      if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
      sc.add(bm);
    }

    if (parlour || bistro) {
      bx(4.58, 0.76, 0.03, brass, shX, 4.55, -6.95);
      bx(4.46, 0.66, 0.035, M(parlour ? '#3b0f1d' : '#1c1d1f', 0.45), shX, 4.55, -6.93);
    }
    const bn = cv(640, 96, (g, w, h) => {
      g.font = parlour || bistro
        ? '700 40px "Cormorant Garamond", Georgia, serif'
        : '600 46px "Cormorant Garamond", Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = parlour ? '#ff9dc2' : bistro ? '#ffad5c' : '#ff8a5a';
      g.shadowBlur = 20;
      g.fillStyle = parlour ? '#f7e6c4' : bistro ? '#f5dec0' : '#ffd9b0';
      g.fillText(
        parlour ? 'HÄAGEN-DAZS ICE CREAM AREA' : bistro ? "XANDER'S COFFEE & BAR" : `${restaurant.name.toUpperCase()} BAR`,
        w / 2,
        h / 2
      );
    });
    const bnp = new THREE.Mesh(
      new THREE.PlaneGeometry(parlour || bistro ? 4.4 : 3.4, 0.64),
      new THREE.MeshBasicMaterial({ map: bn, transparent: true, toneMapped: false })
    );
    bnp.position.set(shX, 4.55, -6.9);
    sc.add(bnp);
  }

  // Animated Counter Staff (Creamery Scoopers for Häagen-Dazs, Bartenders elsewhere)
  const makeBartender = (x: number, z: number, vestCol: string) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    sc.add(g);
    const skin = M('#d9a679', 0.7);
    const shirt = M('#f4efe6', 0.8);
    cy(0.2, 0.22, 0.6, shirt, 0, 1.15, 0, g, 12);
    bx(0.38, 0.5, 0.2, M(vestCol, 0.6), 0, 1.12, 0.02, g);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skin);
    hd.position.y = 1.6;
    g.add(hd);
    const arms = [-1, 1].map((sd) => {
      const a = new THREE.Group();
      a.position.set(sd * 0.25, 1.4, 0);
      g.add(a);
      cy(0.045, 0.04, 0.45, shirt, 0, -0.22, 0, a, 8);
      return a;
    });
    return { g, arms };
  };
  const pA = makeBartender(-2.2, -6.2, parlour ? '#541628' : '#1a1410');
  const pB = makeBartender(2.6, -6.2, parlour ? '#3d1924' : '#3a1a1f');
  FX.push((now) => {
    const t = now / 1000;
    const speed = parlour ? (S.barBusy > now ? 6 : 2.6) : S.barBusy > now ? 19 : 11;
    pA.arms[1].rotation.x = parlour ? -0.95 + Math.sin(t * speed) * 0.22 : -1.25 + Math.sin(t * speed) * 0.35;
    pA.g.rotation.y = Math.sin(t * 0.5) * 0.12;
    pB.arms[0].rotation.x = -1 + Math.sin(t * 1.4) * 0.1;
    pB.g.rotation.y = Math.sin(t * 0.4 + 1) * 0.15;
  });

  const bmT = cv(128, 176, (g, w, h) => {
    g.fillStyle = parlour ? '#3b0f1d' : '#14100c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = parlour ? '#d9b062' : '#c9a05a';
    g.lineWidth = 3;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = parlour ? '#f7e6c4' : '#e6b96e';
    g.font = '600 24px "Cormorant Garamond", Georgia, serif';
    g.textAlign = 'center';
    g.fillText(parlour ? 'Ice Cream' : 'Bar', w / 2, 76);
    g.fillText('Menu', w / 2, 106);
  });
  const bmM = new THREE.MeshStandardMaterial({
    map: bmT,
    roughness: 0.6,
    emissive: parlour ? '#d9b062' : '#c9a05a',
    emissiveIntensity: 0.3,
  });
  const bmc = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.02), bmM);
  bmc.position.set(0.2, gy + 0.18, -5.5);
  bmc.rotation.set(-0.2, 0, 0);
  bmc.userData.bar = 1;
  sc.add(bmc);
  occ.push(bmc);
  const bh = new THREE.Mesh(new THREE.BoxGeometry(12.4, 2.4, 1.85), new THREE.MeshBasicMaterial({ visible: false }));
  bh.position.set(0, 1.2, -6.02);
  bh.userData.bar = 1;
  sc.add(bh);
  occ.push(bh);
  FX.push((now) => {
    bmM.emissiveIntensity = 0.3 + Math.sin(now / 260) * 0.12;
  });

  // Sunset / clouds / sparkling stars
  {
    const clT = cv(256, 96, (g, w, h) => {
      for (let i = 0; i < 18; i++) {
        const x = 40 + Math.random() * (w - 80);
        const y = 34 + Math.random() * 28;
        const r = 16 + Math.random() * 24;
        const q = g.createRadialGradient(x, y, 1, x, y, r);
        q.addColorStop(0, 'rgba(255,255,255,.8)');
        q.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = q;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    const clM = new THREE.SpriteMaterial({ map: clT, transparent: true, depthWrite: false, opacity: 0.8 });
    const cls: THREE.Sprite[] = [];
    const wC = new THREE.Color('#ffffff');
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Sprite(clM);
      const L = i % 3;
      s.scale.set(50 + Math.random() * 45, 16 + Math.random() * 10, 1);
      s.position.set(-120 + i * 14, [11, 20, 32][L], [78, 72, 66][L]);
      s.userData.v = 1.2 + L * 0.9;
      sc.add(s);
      cls.push(s);
    }
    FX.push((_now, dt) => {
      cls.forEach((s) => {
        s.position.x += dt * (s.userData.v as number);
        if (s.position.x > 125) s.position.x = -125;
      });
      clM.opacity =
        sky[0].material.opacity * 0.9 + sky[1].material.opacity * 0.75 + sky[2].material.opacity * 0.18;
      clM.color.copy(seaU.sky.value).lerp(wC, 0.55);
    });
  }

  // Sun halo, multi-layer sparkling stars, shooting stars & golden fireflies
  {
    const sunTex = cv(128, 128, (g, w, h) => {
      const q = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      q.addColorStop(0, '#ffffff');
      q.addColorStop(0.2, '#fff0b8');
      q.addColorStop(0.45, '#ffb060');
      q.addColorStop(1, '#00000000');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    });
    const sunM = new THREE.SpriteMaterial({
      map: sunTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0,
      color: '#ffffff',
    });
    const sunS = new THREE.Sprite(sunM);
    sunS.scale.set(16, 16, 1);
    sunS.position.set(6, 16, 86);
    sc.add(sunS);

    // 4-point diamond star flare texture for crisp sparkling stars
    const starFlareTex = cv(128, 128, (g, w, h) => {
      const q = g.createRadialGradient(64, 64, 1, 64, 64, 42);
      q.addColorStop(0, '#ffffff');
      q.addColorStop(0.25, 'rgba(255, 240, 200, 0.8)');
      q.addColorStop(1, '#00000000');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(64, 4);
      g.quadraticCurveTo(66, 62, 124, 64);
      g.quadraticCurveTo(66, 66, 64, 124);
      g.quadraticCurveTo(62, 66, 4, 64);
      g.quadraticCurveTo(62, 62, 64, 4);
      g.fill();
    });

    // Tier 1: dense deep sky starfield
    const SN = 650;
    const pp = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) {
      const az = Math.random() * 6.283;
      const el = Math.asin(0.04 + Math.random() * 0.96);
      pp[i * 3] = Math.cos(az) * Math.cos(el) * 108;
      pp[i * 3 + 1] = Math.sin(el) * 108;
      pp[i * 3 + 2] = Math.sin(az) * Math.cos(el) * 108;
    }
    const sgm = new THREE.BufferGeometry();
    sgm.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.72,
      map: gl2,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: '#fff6e0',
      opacity: 0,
    });
    const starsPts = new THREE.Points(sgm, starMat);
    starsPts.frustumCulled = false;
    sc.add(starsPts);

    // Tier 2: 3 phase-offset sparkling diamond star groups (twinkle + shimmer in gold, sapphire, ivory)
    const sparkleColors = ['#ffe7ad', '#bcd7ff', '#ffffff'];
    const sparkleGroups = sparkleColors.map((col, gi) => {
      const cnt = 32;
      const arr = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) {
        const az = Math.random() * 6.283;
        const el = Math.asin(0.08 + Math.random() * 0.9);
        arr[i * 3] = Math.cos(az) * Math.cos(el) * 104;
        arr[i * 3 + 1] = Math.sin(el) * 104;
        arr[i * 3 + 2] = Math.sin(az) * Math.cos(el) * 104;
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const m2 = new THREE.PointsMaterial({
        size: 2.3 + gi * 0.35,
        map: starFlareTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: col,
        opacity: 0,
      });
      const pts2 = new THREE.Points(g2, m2);
      pts2.frustumCulled = false;
      sc.add(pts2);
      return { pts: pts2, mat: m2, ph: gi * 2.1, spd: 2.3 + gi * 0.75 };
    });

    // Tier 3: periodic shooting star streaks across the night sky
    const shootTex = cv(128, 32, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, w, 0);
      q.addColorStop(0, '#00000000');
      q.addColorStop(0.75, 'rgba(255, 226, 168, 0.75)');
      q.addColorStop(1, '#ffffff');
      g.fillStyle = q;
      g.fillRect(0, h / 2 - 2, w, 4);
    });
    const meteors = [0, 1].map((mi) => {
      const mat = new THREE.SpriteMaterial({
        map: shootTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      });
      const spM = new THREE.Sprite(mat);
      spM.scale.set(9, 1.4, 1);
      sc.add(spM);
      return { sp: spM, mat, t: mi * 3.8, cycle: 7.5 + mi * 2.2 };
    });

    // Tier 4: drifting warm fireflies above gardens, trees & coastal deck at dusk/night
    const ffN = 45;
    const ffPos = new Float32Array(ffN * 3);
    const ffPh = Array.from({ length: ffN }, () => [
      (Math.random() - 0.5) * 34,
      0.8 + Math.random() * 3.4,
      10 + Math.random() * 19,
      Math.random() * 6.28,
    ]);
    const ffG = new THREE.BufferGeometry();
    ffG.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({
      size: 0.24,
      map: gl2,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: '#ffd670',
      opacity: 0,
    });
    const ffPts = new THREE.Points(ffG, ffMat);
    ffPts.frustumCulled = false;
    sc.add(ffPts);

    FX.push((now, dt) => {
      const t = now / 1000;
      const wS = sky[1].material.opacity;
      const wN = sky[2].material.opacity;
      if (md === MD.sunset && wS > 0.5) S.sp = Math.min(0.85, S.sp + dt / 140);
      sunS.position.set(6, 20 - 16 * S.sp, 86);
      sunM.opacity = wS;
      starMat.opacity = wN * 0.88;
      starsPts.position.copy(cam.position);

      sparkleGroups.forEach((sg2) => {
        const pulse = 0.52 + 0.48 * Math.sin(t * sg2.spd + sg2.ph);
        sg2.mat.opacity = wN * pulse;
        sg2.mat.size = 2.0 + pulse * 1.15;
        sg2.pts.position.copy(cam.position);
      });

      meteors.forEach((mt2, idx) => {
        mt2.t = (mt2.t + dt) % mt2.cycle;
        const active = mt2.t < 0.9;
        if (active && wN > 0.2) {
          const u = mt2.t / 0.9;
          const x0 = idx ? 36 : -40;
          mt2.sp.position.set(x0 + (idx ? -52 : 58) * u, 38 - 18 * u, 88);
          mt2.sp.material.rotation = idx ? 0.32 : -0.32;
          mt2.mat.opacity = wN * Math.sin(u * Math.PI) * 0.95;
        } else {
          mt2.mat.opacity = 0;
        }
      });

      const duskAmt = Math.min(1, wN * 1.1 + wS * 0.55);
      ffMat.opacity = duskAmt * (0.65 + 0.35 * Math.sin(t * 2.2));
      for (let i = 0; i < ffN; i++) {
        const [bx0, by0, bz0, ph] = ffPh[i];
        ffPos[i * 3] = bx0 + Math.sin(t * 0.7 + ph) * 1.1;
        ffPos[i * 3 + 1] = by0 + Math.sin(t * 1.3 + ph * 1.7) * 0.45;
        ffPos[i * 3 + 2] = bz0 + Math.cos(t * 0.65 + ph) * 0.9;
      }
      (ffG.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    });
  }

  // Seaside fleet & seagulls (shown when seaside!)
  if (seaside) {
    const boat = (x: number, z: number, s: number, sailCol: string, isYacht = false) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      sc.add(g);
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry((isYacht ? 4.4 : 2.6) * s, 0.5 * s, (isYacht ? 1.3 : 0.85) * s),
        M(isYacht ? '#fbfbf8' : '#6b4a2a', 0.45)
      );
      hull.position.y = 0.15;
      g.add(hull);
      if (isYacht) {
        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(2.4 * s, 0.65 * s, 0.95 * s),
          M('#fbfbf8', 0.35)
        );
        cabin.position.set(-0.2 * s, 0.65 * s, 0);
        g.add(cabin);
        // Warm illuminated porthole strip on yacht cabin at night
        const portholes = new THREE.Mesh(new THREE.BoxGeometry(1.7 * s, 0.18 * s, 0.99 * s), glow);
        portholes.position.set(-0.2 * s, 0.66 * s, 0);
        g.add(portholes);
      } else {
        cy(0.03 * s, 0.03 * s, 3.2 * s, wood, 0, 1.7 * s, 0, g, 6);
        const sh = new THREE.Shape();
        sh.moveTo(0, 0);
        sh.lineTo(1.5 * s, 0);
        sh.lineTo(0, 2.8 * s);
        const sl = new THREE.Mesh(
          new THREE.ShapeGeometry(sh),
          new THREE.MeshStandardMaterial({ color: sailCol, side: THREE.DoubleSide, roughness: 0.85 })
        );
        sl.position.set(0.08 * s, 0.35 * s, 0);
        g.add(sl);
      }
      // Glowing masthead navigation lantern on every boat for night sea sparkle
      const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 8, 6), glow);
      navLight.position.set(0, (isYacht ? 1.15 : 3.25) * s, 0);
      g.add(navLight);
      return g;
    };
    const fleet = [
      { g: boat(-24, 48, 1.7, '#fffaf0', false), x: -24, z: 48, v: 0.55, ph: 0 },
      { g: boat(28, 58, 1.8, '#ffffff', true), x: 28, z: 58, v: -0.75, ph: 1.5 },
      { g: boat(6, 70, 2.1, '#e6cf9a', false), x: 6, z: 70, v: 0.35, ph: 3.1 },
    ];
    const birds: { g: THREE.Group; ws: [THREE.Group, number][]; a: number; r: number; y: number; s: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), M('#f4f4f0', 0.8));
      body.scale.set(1.6, 0.7, 0.7);
      g.add(body);
      const ws: [THREE.Group, number][] = [-1, 1].map((sd) => {
        const w = new THREE.Group();
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(0.5, 0.14),
          new THREE.MeshStandardMaterial({ color: '#f4f4f0', side: THREE.DoubleSide })
        );
        m.position.z = sd * 0.25;
        w.add(m);
        g.add(w);
        return [w, sd];
      });
      sc.add(g);
      birds.push({
        g,
        ws,
        a: Math.random() * 6.28,
        r: 14 + i * 3,
        y: 7 + (i % 3) * 1.6,
        s: 0.35 + Math.random() * 0.2,
      });
    }
    FX.push((now, dt) => {
      const t = now / 1000;
      birds.forEach((o) => {
        o.a += o.s * dt * 0.5;
        o.g.position.set(Math.cos(o.a) * o.r, o.y + Math.sin(t + o.r) * 0.4, 38 + Math.sin(o.a) * o.r * 0.8);
        o.g.rotation.y = -(o.a + Math.PI / 2);
        o.ws.forEach(([w, sd]) => {
          w.rotation.x = sd * Math.sin(t * 7 + o.r) * 0.6;
        });
      });
      fleet.forEach((f) => {
        f.x += f.v * dt;
        if (f.x > 75) f.x = -75;
        if (f.x < -75) f.x = 75;
        f.g.position.set(f.x, -0.02 + Math.sin(t * 1.1 + f.ph) * 0.1, f.z);
        f.g.rotation.y = f.v > 0 ? 0 : Math.PI;
        f.g.rotation.z = Math.sin(t * 0.9 + f.ph) * 0.05;
      });
    });
  }

  // Table meshes, menu cards & instanced cutlery
  const cardT = cv(128, 192, (g, w, h) => {
    g.fillStyle = parlour ? '#3b0f1d' : '#24150e';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = parlour ? '#d9b062' : '#c9a05a';
    g.lineWidth = 3;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = parlour ? '#f7e6c4' : '#e6b96e';
    g.font = '600 26px "Cormorant Garamond", Georgia, serif';
    g.textAlign = 'center';
    g.fillText(parlour ? 'Ice Cream' : 'Menu', w / 2, 86);
    g.font = 'italic 13px Georgia, serif';
    g.fillText(parlour ? 'Menu' : restaurant.name.slice(0, 18), w / 2, 114);
  });

  // Reserved brass plaque texture (revealed on table once confirmed)
  const resTagT = cv(128, 64, (g, w, h) => {
    g.fillStyle = '#e6b96e';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#170e09';
    g.lineWidth = 4;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#170e09';
    g.font = '700 20px "Plus Jakarta Sans", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('RESERVED', w / 2, h / 2);
  });

  const pick: THREE.Object3D[] = [];
  const CUT: [number, number, number, number][] = [];

  TB.forEach((t) => {
    const g = new THREE.Group();
    const deckY = t.y ? 0 : t.baseY || 0;
    const worldBaseY = t.y ? 5.32 : deckY;
    g.position.set(t.x, deckY, t.zz);
    (t.y ? roof : sc).add(g);
    t.g = g;
    const lounge = t.z === 'lounge';
    const bar = t.z === 'bar';
    const isLong = !bar && !lounge && t.s >= 6;
    const tblW = t.s >= 8 ? 2.4 : 1.9;
    const tblD = 1.04;

    if (t.z === 'terrace') {
      cy(0.03, 0.03, 2.45, wood, 0, 1.22, 0, g, 8);
      cy(0.02, isLong ? 1.85 : 1.5, 0.45, M(seaside ? '#ead8b8' : '#efe2c8', 0.9), 0, 2.55, 0, g, 16);
      const uRing = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.025, 6, 20), glow);
      uRing.rotation.x = Math.PI / 2;
      uRing.position.set(0, 2.29, 0);
      g.add(uRing);
      addHalo(0, 2.2, 0, 2.1, '#ffd48a', 0.24, g);
    }
    if (t.z === 'cabana') {
      const cw = isLong ? 2.1 : 1.7;
      for (const [a, b] of [
        [-cw, -1.75],
        [cw, -1.75],
        [-cw, 1.75],
        [cw, 1.75],
      ]) {
        cy(0.07, 0.07, 2.7, wood, a, 1.35, b, g, 8);
        const cLan = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 8), glow);
        cLan.position.set(a * 0.88, 2.42, b * 0.88);
        g.add(cLan);
        addHalo(a * 0.88, 2.42, b * 0.88, 1.35, '#ffd48a', 0.24, g);
      }
      bx(cw * 2 + 0.5, 0.12, 4.1, M('#f1e6d0', 0.9), 0, 2.75, 0, g);
    }
    if (!bar) {
      if (isLong) {
        // Spacious rectangular teak family banquet table
        bx(tblW, 0.06, tblD, wood, 0, 0.76, 0, g);
        bx(tblW + 0.05, 0.04, tblD + 0.05, brass, 0, 0.75, 0, g);
        for (const px of [-tblW * 0.3, tblW * 0.3]) {
          cy(0.06, 0.09, 0.72, wood, px, 0.38, 0, g, 10);
          cy(0.24, 0.24, 0.03, brass, px, 0.02, 0, g, 12);
        }
        // Runners, twin hurricane lanterns & centerpiece (Fondue platter in parlour, Handi at Kolachi)
        bx(tblW - 0.18, 0.012, 0.36, M('#f0e6d2', 0.9), 0, 0.795, 0, g);
        for (const cx of [-0.55, 0.55]) {
          cy(0.04, 0.04, 0.07, candle, cx, 0.83, 0, g, 8);
          cy(0.07, 0.07, 0.14, glB, cx, 0.86, 0, g, 12);
          addHalo(cx, 0.9, 0, 0.95, '#ffd580', 0.24, g);
        }
        if (seaside) {
          cy(0.15, 0.19, 0.18, M('#c86b3a', 0.22, 0.85), 0, 0.89, 0, g, 14);
          cy(0.11, 0.11, 0.03, brass, 0, 0.99, 0, g, 10);
        } else if (parlour) {
          // Häagen-Dazs Chocolate Fondue Sharing Centerpiece (warm pot + ring of mini scoops)
          cy(0.28, 0.28, 0.02, M('#faf2e6', 0.25), 0, 0.81, 0, g, 18);
          cy(0.1, 0.09, 0.09, M('#541628', 0.35), 0, 0.86, 0, g, 14);
          cy(0.092, 0.092, 0.02, M('#2b110b', 0.14), 0, 0.91, 0, g, 14);
          ['#3b1a14', '#e57b98', '#fff3d4', '#d4883a', '#8ec982', '#ffb84d'].forEach((mc, mi) => {
            const ma = (mi / 6) * 6.283;
            const ms = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), M(mc, 0.4));
            ms.position.set(Math.cos(ma) * 0.19, 0.85, Math.sin(ma) * 0.19);
            g.add(ms);
          });
        } else if (bistro) {
          // Xander's Communal Sharing Board: wood-fired sourdough pizza paddle + olive oil cruet
          cy(0.26, 0.26, 0.022, wood, 0, 0.81, 0, g, 18);
          cy(0.21, 0.21, 0.02, M('#e6a84c', 0.58), 0, 0.825, 0, g, 16);
          cy(0.17, 0.17, 0.014, M('#c43022', 0.42), 0, 0.836, 0, g, 16);
          cy(0.038, 0.044, 0.15, M('#365846', 0.25), -0.34, 0.87, 0.05, g, 10);
          cy(0.025, 0.028, 0.12, brass, 0.34, 0.86, -0.05, g, 8);
        }
      } else {
        cy(0.62, 0.62, 0.06, wood, 0, 0.76, 0, g, 24);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.02, 8, 28), brass);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.765;
        g.add(rim);
        cy(0.07, 0.1, 0.72, wood, 0, 0.38, 0, g, 10);
        cy(0.04, 0.04, 0.07, candle, 0, 0.83, 0, g, 8);
        // Hurricane glass candle sleeve & warm candle halo
        cy(0.07, 0.07, 0.14, glB, 0, 0.86, 0, g, 12);
        addHalo(0, 0.9, 0, 0.95, '#ffd580', 0.25, g);
        cy(0.022, 0.025, 0.07, brass, 0.14, 0.825, -0.06, g, 8);
        cy(0.022, 0.025, 0.07, M('#cfd4d8', 0.25, 0.85), 0.19, 0.825, -0.02, g, 8);
        cy(0.74, 0.74, 0.01, M('#f0e6d2', 0.9), 0, 0.795, 0, g, 24);
        if (parlour) {
          const dv = t.id % 3;
          if (dv === 0) {
            // Tall Parfait Sundae Chalice: 3 colorful scoops, chocolate cap, crisp wafer stick & cherry
            cy(0.075, 0.095, 0.02, glB, 0.13, 0.81, 0.16, g, 12);
            cy(0.022, 0.022, 0.09, glB, 0.13, 0.86, 0.16, g, 8);
            cy(0.115, 0.045, 0.09, glB, 0.13, 0.94, 0.16, g, 12);
            const sA = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), M('#3e1f14', 0.42));
            sA.position.set(0.1, 0.99, 0.15);
            const sB = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), M('#e57b98', 0.42));
            sB.position.set(0.16, 0.99, 0.17);
            const sC = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), M('#fff4dc', 0.4));
            sC.position.set(0.13, 1.05, 0.16);
            const wStick = cy(0.008, 0.008, 0.14, M('#d49a48', 0.65), 0.18, 1.06, 0.18, g, 6);
            wStick.rotation.z = -0.45;
            const tCherry = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), M('#c91834', 0.2));
            tCherry.position.set(0.13, 1.11, 0.16);
            g.add(sA, sB, sC, tCherry);
          } else if (dv === 1) {
            // Warm Belgian Waffle Stack & Two Ice Cream Scoops on Cream Plate
            cy(0.16, 0.14, 0.02, M('#faf2e6', 0.25), 0.14, 0.81, 0.16, g, 16);
            bx(0.12, 0.028, 0.12, M('#d49a48', 0.68), 0.12, 0.835, 0.15, g).rotation.y = 0.25;
            bx(0.11, 0.026, 0.11, M('#c98636', 0.68), 0.16, 0.86, 0.18, g).rotation.y = -0.2;
            const wSc1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M('#fff3d4', 0.4));
            wSc1.position.set(0.13, 0.9, 0.16);
            const wSc2 = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), M('#d4883a', 0.4));
            wSc2.position.set(0.17, 0.895, 0.18);
            const berry = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), M('#c91834', 0.25));
            berry.position.set(0.11, 0.88, 0.21);
            g.add(wSc1, wSc2, berry);
          } else {
            // Classic 473ml Häagen-Dazs Pint Tub & Mini Tasting Cup
            cy(0.068, 0.056, 0.14, M('#541628', 0.4), 0.15, 0.87, 0.14, g, 14);
            cy(0.072, 0.072, 0.022, M('#f7e8cc', 0.3), 0.15, 0.95, 0.14, g, 14);
            cy(0.052, 0.04, 0.055, M('#faf2e6', 0.3), 0.04, 0.83, 0.22, g, 12);
            const cupSc = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), M('#3b1a14', 0.42));
            cupSc.position.set(0.04, 0.865, 0.22);
            g.add(cupSc);
          }
        } else if (bistro) {
          const bv = t.id % 3;
          if (bv === 0) {
            // Wood-Fired Sourdough Pizza Paddle on Center of Table
            cy(0.19, 0.19, 0.018, wood, 0.12, 0.81, 0.14, g, 14);
            cy(0.16, 0.16, 0.016, M('#e6a84c', 0.58), 0.12, 0.822, 0.14, g, 14);
            cy(0.12, 0.12, 0.012, M('#c43022', 0.42), 0.12, 0.832, 0.14, g, 12);
          } else if (bv === 1) {
            // Ceramic Latte Cup, Saucer & Croissant Plate
            cy(0.08, 0.08, 0.014, M('#f4eee2', 0.25), 0.14, 0.81, 0.16, g, 12);
            cy(0.048, 0.036, 0.065, M('#365846', 0.35), 0.14, 0.85, 0.16, g, 12);
            cy(0.044, 0.044, 0.01, M('#c89c68', 0.5), 0.14, 0.884, 0.16, g, 10);
          } else {
            // Bistro Cast-Iron Skillet Dish & Herbs
            cy(0.12, 0.1, 0.034, M('#1c1d1f', 0.35, 0.7), 0.14, 0.822, 0.15, g, 12);
            bx(0.09, 0.025, 0.065, M('#682e20', 0.5), 0.14, 0.84, 0.15, g);
          }
        }
      }

      const mc = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.4, 0.02),
        new THREE.MeshStandardMaterial({ map: cardT, roughness: 0.6, emissive: '#c9a05a', emissiveIntensity: 0.2 })
      );
      mc.position.set(-0.26, 0.99, -0.12);
      mc.rotation.set(-0.25, 0.5, 0);
      mc.userData.t = t;
      mc.userData.menu = 1;
      g.add(mc);
      pick.push(mc);
      t.card = mc;

      const resPlaque = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.12, 0.03),
        new THREE.MeshStandardMaterial({ map: resTagT, roughness: 0.3, metalness: 0.35 })
      );
      resPlaque.position.set(0.2, 0.86, 0.16);
      resPlaque.rotation.set(-0.22, -0.35, 0);
      resPlaque.visible = t.b;
      g.add(resPlaque);
      t.reservedTag = resPlaque;

      t.chairs = [];
      t.seatRings = [];
      const chCount = lounge ? 2 : t.s;
      const seatLayouts: { cx: number; cz: number; ox: number; oz: number; px: number; pz: number }[] = [];
      if (isLong) {
        const sideSeats = t.s >= 8 ? [-0.72, 0, 0.72] : [-0.46, 0.46];
        for (const sx of sideSeats) {
          seatLayouts.push({ cx: sx, cz: -0.84, ox: 0, oz: -1, px: sx, pz: -0.33 });
          seatLayouts.push({ cx: sx, cz: 0.84, ox: 0, oz: 1, px: sx, pz: 0.33 });
        }
        seatLayouts.push({ cx: -tblW / 2 - 0.36, cz: 0, ox: -1, oz: 0, px: -tblW / 2 + 0.22, pz: 0 });
        seatLayouts.push({ cx: tblW / 2 + 0.36, cz: 0, ox: 1, oz: 0, px: tblW / 2 - 0.22, pz: 0 });
      } else {
        for (let k = 0; k < chCount; k++) {
          const an = lounge ? (k ? 1.07 : 2.07) : (k * Math.PI * 2) / t.s + (t.s === 2 ? Math.PI / 2 : Math.PI / 4);
          const ox = Math.cos(an);
          const oz = Math.sin(an);
          seatLayouts.push({ cx: ox * 0.95, cz: oz * 0.95, ox, oz, px: ox * 0.4, pz: oz * 0.4 });
        }
      }

      seatLayouts.forEach((sl, k) => {
        const an = Math.atan2(sl.oz, sl.ox);
        const c = new THREE.Group();
        c.position.set(sl.cx, 0, sl.cz);
        c.rotation.y = Math.PI / 2 - an;
        g.add(c);
        c.userData.seat = k + 1;
        t.chairs!.push(c);
        cy(0.17, 0.17, 0.02, M('#f4eee2', 0.35), sl.px, 0.8, sl.pz, g, 14);
        bx(0.08, 0.015, 0.12, vel, sl.px, 0.816, sl.pz, g);
        cy(0.038, 0.024, 0.11, glB, sl.px + sl.ox * 0.06 - sl.oz * 0.14, 0.86, sl.pz + sl.oz * 0.06 + sl.ox * 0.14, g, 10);
        CUT.push([t.x + sl.px + sl.ox * 0.03, worldBaseY, t.zz + sl.pz + sl.oz * 0.03, an]);
        // Upholstered chair seat cushion, curved top rail & brass leg ferrules
        bx(0.46, 0.06, 0.46, vel, 0, 0.46, 0, c);
        bx(0.42, 0.03, 0.42, M('#e6b96e', 0.75), 0, 0.495, 0, c);
        bx(0.46, 0.55, 0.05, cane, 0, 0.78, 0.22, c);
        bx(0.48, 0.06, 0.07, wood, 0, 1.05, 0.22, c);
        for (const [a, b] of [
          [-0.2, -0.2],
          [0.2, -0.2],
          [-0.2, 0.2],
          [0.2, 0.2],
        ]) {
          bx(0.04, 0.46, 0.04, wood, a, 0.23, b, c);
          bx(0.048, 0.06, 0.048, brass, a, 0.03, b, c);
        }
        // Individual seat selection glow ring
        const sRing = new THREE.Mesh(
          new THREE.RingGeometry(0.28, 0.36, 20),
          new THREE.MeshBasicMaterial({
            color: '#ffd27a',
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            toneMapped: false,
          })
        );
        sRing.rotation.x = -Math.PI / 2;
        sRing.position.y = 0.035;
        sRing.visible = false;
        c.add(sRing);
        t.seatRings!.push(sRing);
      });
    } else {
      // Bookable Interactive Bar Counter Stools & Counter Settings
      t.chairs = [];
      t.seatRings = [];
      const stoolCount = Math.max(1, Math.min(4, t.s || 2));
      const stoolSpan = stoolCount === 1 ? 0 : stoolCount === 2 ? 0.96 : 0.72;
      const legMat = bistro ? M('#1c1d1f', 0.4, 0.6) : brass;
      for (let k = 0; k < stoolCount; k++) {
        const sx = (k - (stoolCount - 1) / 2) * stoolSpan;
        const c = new THREE.Group();
        c.position.set(sx, 0, 0);
        c.rotation.y = 0; // Face -Z toward bar counter
        c.userData.seat = k + 1;
        g.add(c);
        t.chairs.push(c);

        // Tall Bar Stool Pedestal, Footrest & Velvet Cushion
        cy(0.22, 0.25, 0.03, legMat, 0, 0.015, 0, c, 14);
        cy(0.035, 0.04, 0.75, legMat, 0, 0.39, 0, c, 10);
        const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 6, 16), legMat);
        footRing.rotation.x = Math.PI / 2;
        footRing.position.set(0, 0.26, 0);
        c.add(footRing);
        cy(0.23, 0.23, 0.025, legMat, 0, 0.74, 0, c, 16);
        cy(0.22, 0.22, 0.065, vel, 0, 0.785, 0, c, 16);
        bx(0.32, 0.14, 0.045, cane, 0, 0.9, 0.19, c);
        bx(0.34, 0.04, 0.055, wood, 0, 0.98, 0.19, c);

        // Coaster & Chilled Bar Glass on counter top in front of stool
        cy(0.075, 0.075, 0.012, brass, sx, 1.175, -0.52, g, 12);
        cy(0.038, 0.028, 0.13, glB, sx, 1.245, -0.52, g, 10);

        // Floor selection ring around bar stool
        const sRing = new THREE.Mesh(
          new THREE.RingGeometry(0.28, 0.36, 20),
          new THREE.MeshBasicMaterial({
            color: '#ffd27a',
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            toneMapped: false,
          })
        );
        sRing.rotation.x = -Math.PI / 2;
        sRing.position.y = 0.035;
        sRing.visible = false;
        c.add(sRing);
        t.seatRings.push(sRing);
      }

      // Clickable Bar Menu Card & Reserved Plaque right on the front bar counter ledge
      const mc = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.34, 0.02),
        new THREE.MeshStandardMaterial({ map: cardT, roughness: 0.6, emissive: '#c9a05a', emissiveIntensity: 0.2 })
      );
      mc.position.set(-0.22, 1.32, -0.38);
      mc.rotation.set(-0.22, 0.35, 0);
      mc.userData.t = t;
      mc.userData.menu = 1;
      g.add(mc);
      pick.push(mc);
      t.card = mc;

      const resPlaque = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.12, 0.03),
        new THREE.MeshStandardMaterial({ map: resTagT, roughness: 0.3, metalness: 0.35 })
      );
      resPlaque.position.set(0.24, 1.24, -0.36);
      resPlaque.rotation.set(-0.22, -0.25, 0);
      resPlaque.visible = t.b;
      g.add(resPlaque);
      t.reservedTag = resPlaque;
    }

    const rg = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.28, 36),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false })
    );
    rg.rotation.x = -Math.PI / 2;
    rg.position.y = 0.03;
    if (isLong) rg.scale.set(tblW * 0.62, 1.15, 1);
    else if (bar) rg.scale.set(0.92, 0.48, 1);
    g.add(rg);
    t.ring = rg;

    if (!t.y && ['dining', 'window', 'lounge'].includes(t.z)) {
      const r = new THREE.Mesh(new THREE.CircleGeometry(isLong ? 2.2 : 1.75, 32), rugM);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.014;
      r.receiveShadow = true;
      g.add(r);
    }

    const hitMesh = new THREE.Mesh(
      isLong
        ? new THREE.BoxGeometry(tblW, 1.15, tblD + 0.2)
        : bar
          ? new THREE.BoxGeometry(1.85, 1.15, 0.95)
          : new THREE.CylinderGeometry(0.65, 0.65, 1.15, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, 0.55, bar ? -0.1 : 0);
    hitMesh.userData.t = t;
    g.add(hitMesh);
    pick.push(hitMesh);

    g.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.userData.t) {
        o.userData.t = t;
        o.userData.seat = o.parent?.userData.seat || 0;
        pick.push(o);
      }
    });

    const lt = cv(96, 48, (gg) => {
      gg.fillStyle = '#120c09';
      gg.fillRect(4, 4, 88, 40);
      gg.strokeStyle = '#e6b96e';
      gg.lineWidth = 2;
      gg.strokeRect(4, 4, 88, 40);
      gg.fillStyle = '#e6b96e';
      gg.font = '600 24px "Plus Jakarta Sans", sans-serif';
      gg.textAlign = 'center';
      gg.textBaseline = 'middle';
      gg.fillText(String(t.id), 48, 25);
    });
    const sp2 = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: lt, transparent: true, depthTest: false, toneMapped: false })
    );
    sp2.scale.set(1.5, 0.75, 1);
    const w = new THREE.Vector3();
    g.getWorldPosition(w);
    sp2.position.set(w.x, w.y + 1.25, w.z);
    sp2.visible = false;
    sp2.renderOrder = 9;
    sc.add(sp2);
    t.lab = sp2;
  });

  // Instanced cutlery
  if (CUT.length) {
    const dm = new THREE.Object3D();
    const fk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.004, 0.16), brass, CUT.length);
    const kn = new THREE.InstancedMesh(new THREE.BoxGeometry(0.016, 0.004, 0.18), M('#cfd4d8', 0.2, 0.9), CUT.length);
    fk.frustumCulled = kn.frustumCulled = false;
    sc.add(fk, kn);
    CUT.forEach(([px, y, pz, an], i) => {
      const cx = Math.cos(an);
      const cz = Math.sin(an);
      const tx2 = -cz;
      const tz2 = cx;
      const ry = Math.PI / 2 - an;
      dm.position.set(px - tx2 * 0.13, y + 0.806, pz - tz2 * 0.13);
      dm.rotation.set(0, ry, 0);
      dm.updateMatrix();
      fk.setMatrixAt(i, dm.matrix);
      dm.position.set(px + tx2 * 0.13, y + 0.806, pz + tz2 * 0.13);
      dm.updateMatrix();
      kn.setMatrixAt(i, dm.matrix);
    });
    fk.instanceMatrix.needsUpdate = kn.instanceMatrix.needsUpdate = true;
  }

  const syncWalkTables = () => {
    TB.forEach((t) => {
      if (!t.bp) return;
      const eff = getEffectiveWalkTable(restaurant, t.bp);
      t.b = eff.isBooked;
      t.s = eff.seats;
      t.bookedSeats = eff.bookedSeats;
      t.remainingSeats = eff.remainingSeats;
      t.remainingCount = eff.remainingCount;
      t.removed = eff.removed;
      if (t.g) t.g.visible = !t.removed;
      if (t.chairs) {
        t.chairs.forEach((c, idx) => {
          c.visible = !t.removed && idx < t.s;
        });
      }
      if (t.reservedTag) {
        t.reservedTag.visible = !t.removed && t.b;
      }
    });
  };
  syncWalkTables();

  const st = (t: WalkTable) =>
    t.removed ? 'removed' : t.remainingCount <= 0 ? 'booked' : t.remainingCount < S.g ? 'small' : 'free';
  const COL = { free: '#e6b96e', booked: '#d0705a', small: '#8c8579', removed: '#55504a' } as const;

  // Mood presets
  const MD: Record<
    MoodKey,
    {
      bg: string;
      sea: string;
      sh: string;
      sky: [number, number, number];
      hemi: [string, string, number];
      sun: [string, number, [number, number, number]];
      lamp: number;
      glow: number;
      ex: number;
    }
  > = {
    day: {
      bg: '#8cc3de',
      sea: '#1f6fa3',
      sh: '#52c6cb',
      sky: [1, 0, 0],
      hemi: ['#ffffff', '#8a7a66', 1.05],
      sun: ['#fff1d0', 2.2, [7, 14, 16]],
      lamp: 0.2,
      glow: 0.4,
      ex: 1.05,
    },
    sunset: {
      bg: '#d98a55',
      sea: '#7a3a40',
      sh: '#e0905c',
      sky: [0, 1, 0],
      hemi: ['#ffcf9a', '#4a2a22', 0.55],
      sun: ['#ff9a4a', 2.5, [2, 3.4, 18]],
      lamp: 1,
      glow: 1.4,
      ex: 1,
    },
    night: {
      bg: '#060d24',
      sea: '#040c1f',
      sh: '#122c56',
      sky: [0, 0, 1],
      hemi: ['#6a84c8', '#1c120d', 0.44],
      sun: ['#a8c8ff', 0.55, [4, 14, 18]],
      lamp: 2.15,
      glow: 2.25,
      ex: 1.02,
    },
  };
  let md = MD.sunset;
  sc.background.set(md.bg);
  const cur = { lamp: 1, glow: 1.4 };
  const tmpC = new THREE.Color();
  const tmpV = new THREE.Vector3(2, 3.4, 18);

  const mood = (m: MoodKey) => {
    md = MD[m];
    if (m === 'sunset') S.sp = 0;
    $$<HTMLButtonElement>('.walk-mood button', ov).forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.m === m))
    );
  };
  $$<HTMLButtonElement>('.walk-mood button', ov).forEach((b) => {
    b.onclick = () => mood((b.dataset.m as MoodKey) || 'sunset');
  });

  const blend = (dt: number) => {
    const k = 1 - Math.exp(-dt * 2.2);
    const now = performance.now();
    (sc.background as THREE.Color).lerp(tmpC.set(md.bg), k);
    seaU.deep.value.lerp(tmpC.set(md.sea), k);
    seaU.shallow.value.lerp(tmpC.set(md.sh), k);
    seaU.sky.value.lerp(tmpC.set(md.bg), k);
    seaU.sunC.value.lerp(tmpC.set(md.sun[0]), k);
    seaU.t.value = now / 1e3;
    seaU.sunD.value.copy(sun.position);
    hemi.color.lerp(tmpC.set(md.hemi[0]), k);
    hemi.groundColor.lerp(tmpC.set(md.hemi[1]), k);
    hemi.intensity += (md.hemi[2] - hemi.intensity) * k;
    sun.color.lerp(tmpC.set(md.sun[0]), k);
    sun.intensity += (md.sun[1] - sun.intensity) * k;
    tmpV.set(...md.sun[2]);
    sun.position.lerp(tmpV, k);
    cur.lamp += (md.lamp - cur.lamp) * k;
    cur.glow += (md.glow - cur.glow) * k;
    lights.forEach((l) => (l.intensity = cur.lamp));
    nightLights.forEach((nl) => (nl.l.intensity = cur.lamp * nl.mult));
    fireLights.forEach((fl) => {
      fl.l.intensity = fl.base * (0.7 + cur.lamp * 0.35) * (0.85 + Math.sin(now / 95 + fl.ph) * 0.18);
    });
    glow.emissiveIntensity = cur.glow;
    winGlowMat.emissiveIntensity = cur.glow * 0.65;
    candle.emissiveIntensity = cur.glow * 0.9;
    fcMat.emissiveIntensity = cur.glow * 0.38;
    stM.opacity = Math.min(1, cur.glow * 0.62);
    const wmScale = cur.glow / 1.4;
    washMats.forEach((wm) => {
      wm.m.opacity = Math.min(0.85, wm.base * wmScale);
    });
    R.toneMappingExposure += (md.ex - R.toneMappingExposure) * k;
    sky.forEach((s, i) => {
      s.material.opacity += (md.sky[i] - s.material.opacity) * k;
    });
  };

  // Floor Plan Clipping & Zone Chips
  const CL0: THREE.Plane[] = [];
  const CL1 = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 2.2)];
  const CL2 = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 6.8)];
  FX.push(() => {
    R.clippingPlanes = S.plan ? (S.roofPlan ? CL2 : CL1) : CL0;
    if (S.plan) hemi.intensity = Math.max(hemi.intensity, 1.1);
    TB.forEach((t) => {
      if (t.lab) t.lab.visible = !t.removed && S.plan && Boolean(t.y) === S.roofPlan;
    });
  });

  const ZO: ZoneKey[] = (['roof', 'cabana', 'terrace', 'window', 'dining', 'lounge', 'bar'] as ZoneKey[]).filter(
    (k) => TH.roof || k !== 'roof'
  );
  const ZC: Record<ZoneKey, string> = {
    roof: '#f2c46a',
    cabana: '#e8b25a',
    terrace: '#4fb3b3',
    window: '#8aa8e0',
    dining: '#d79a5b',
    lounge: '#c4604f',
    bar: '#7a6e55',
  };
  const ZP: Record<ZoneKey, [number, number]> = {
    roof: [-4, 0],
    cabana: [0, seaside ? 26 : 22],
    terrace: [0, seaside ? 18.8 : 10.2],
    window: [0, 5.2],
    dining: [0, 0.2],
    lounge: [-8.6, 1],
    bar: [0, -4.55],
  };

  const chipsWrap = $<HTMLElement>('#walkChips', ov)!;
  chipsWrap.innerHTML = '';
  const chips = ZO.map((k) => {
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'walk-zc';
    d.style.borderColor = ZC[k];
    d.onclick = () => {
      S.zone = S.zone === k ? null : k;
      if (S.zone) S.roofPlan = S.zone === 'roof';
      paint();
    };
    chipsWrap.appendChild(d);
    return d;
  });

  // Populate Dock Selectors
  const opt = (a: { v: string | number; l: string }[], v: string | number) =>
    a.map((x) => `<option value="${x.v}"${x.v == v ? ' selected' : ''}>${esc(x.l)}</option>`).join('');

  const wdEl = $<HTMLSelectElement>('#walkWd', ov)!;
  const wtEl = $<HTMLSelectElement>('#walkWt', ov)!;
  wdEl.innerHTML = opt(
    [0, 1, 2, 3, 4, 5, 6].map((i) => ({ v: i, l: dateOf(i) })),
    S.date
  );
  wtEl.innerHTML = opt(
    ['12:30', '13:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'].map((t) => ({ v: t, l: t })),
    S.time
  );
  wdEl.onchange = () => {
    S.date = +wdEl.value;
    paint();
  };
  wtEl.onchange = () => {
    S.time = wtEl.value;
    paint();
  };

  // Camera Views Dropdown (Tailored per restaurant!)
  type ViewTuple = [string, number, number, number, number, number];
  let VW: ViewTuple[] = [
    ['View: Entrance', 23.5, 1.7, 2.6, Math.PI / 2, 0.03],
    ['Dining hall', 0, 1.65, 5.6, 0, 0],
    [parlour ? 'Ice Cream Area' : bistro ? 'Coffee & Grab-and-Go Bar' : 'Bar counter', bistro ? -0.4 : 0, 1.65, -1, 0, 0.06],
    ['Banquette lounge', -6.2, 1.65, 0, Math.PI / 2, 0],
    [seaside ? 'Sea-side Deck' : 'Terrace deck', 0, seaside ? 1.99 : 1.8, seaside ? 17.5 : 9, Math.PI, -0.04],
    [seaside ? 'Do Darya Pier Sunset' : 'Garden Pavilions', 0, seaside ? 1.79 : 1.85, seaside ? 30.2 : 17.8, Math.PI, -0.02],
    ['Order cabin', 9, 1.7, 9, -2.4, -0.05],
  ];
  if (seaside) {
    VW.splice(
      1,
      0,
      ['Arabian Sea Horizon', 0, 2.25, 25.5, Math.PI, -0.05],
      ['Live Charcoal BBQ', -8.8, 1.65, 13.8, 1.25, -0.03]
    );
  } else if (restaurant.id === 'r_haagen') {
    VW.splice(
      2,
      0,
      ['Gelato Showcase', -8.2, 1.65, -1.6, 0.08, -0.06],
      ['Waffle & Creamery Counter', 1.2, 1.65, -1.2, 0.05, 0.04],
      ['Chocolate Fondue & Cakes', 4.8, 1.65, -2.0, -1.52, -0.05],
      ['Dessert Booths', -9.8, 1.65, -2.2, 0.85, -0.04],
      ['Patio Ice Cream Cart', 18.8, 1.75, -1.6, 0.9, -0.04],
      ['Marble Fountain', 17.5, 1.8, 3.2, -0.6, -0.05]
    );
  } else if (bistro) {
    VW.splice(
      2,
      0,
      ['Open Kitchen & Pizza Oven', 3.4, 1.65, -2.8, -1.05, -0.04],
      ['Communal Social Tables', -3.2, 1.7, 3.6, 0.72, -0.07],
      ['Cognac Banquettes', -10.2, 1.65, -1.6, 0.65, -0.04]
    );
  } else if (restaurant.id === 'r_espresso') {
    VW.splice(2, 0, ['Roastery Bar', 2.4, 1.65, -2.2, 0, 0.03]);
  }
  if (TH.roof) {
    VW.push(['Rooftop lounge', -6, 7, 2.8, Math.PI, -0.05], ['Rooftop view', 0, 7.1, 5.5, Math.PI, 0]);
  }

  const vwEl = $<HTMLSelectElement>('#walkViews', ov)!;
  vwEl.innerHTML = VW.map((v, i) => `<option value="${i}">${esc(v[0])}</option>`).join('');
  vwEl.onchange = () => {
    const v = VW[+vwEl.value];
    if (!v) return;
    S.intro = false;
    S.go = 0;
    S.goto = null;
    introEl.classList.add('off');
    if (S.plan) view(false);
    Object.assign(tg, { x: v[1], y: v[2], z: v[3], yaw: v[4], pitch: v[5] });
    S.lvl = v[2] > 4 ? 1 : 0;
    S.hh = 0;
    S.fly = performance.now() + 2000;
  };

  const SIDE: Record<ZoneKey, string> = {
    window: seaside ? 'Sea-View Side' : bistro ? 'Crittall Window Side' : 'Window Side',
    dining: bistro ? 'Bistro Hall' : 'Main Hall',
    lounge: bistro ? 'Leather Banquettes' : 'Banquette Side',
    terrace: seaside ? 'Sea-Side Deck' : 'Terrace Side',
    cabana: seaside ? 'Pier Cabanas' : 'Pavilion Side',
    roof: 'Rooftop',
    bar: parlour ? 'Ice Cream Area' : bistro ? 'Coffee & Grab-and-Go' : 'Bar Side',
  };

  const MS: {
    step: number;
    cart: Record<string, { q: number; p: number }>;
    zone: ZoneKey | null;
    cat: string;
    name: string;
    phone: string;
    note: string;
    bank: string;
    cardDigits: string;
  } = {
    step: 1,
    cart: {},
    zone: null,
    cat: Object.keys(MN)[0],
    name: '',
    phone: '',
    note: '',
    bank: 'Website Booking',
    cardDigits: '',
  };

  const maxSeatsOf = (t: WalkTable) => Math.max(1, t.chairs?.length || t.s);
  const syncSeatsForTable = (t: WalkTable, anchorSeat?: number) => {
    const avail = t.remainingSeats.length ? t.remainingSeats : [];
    if (!avail.length) {
      S.seats = [];
      return;
    }
    const want = Math.min(avail.length, Math.max(1, S.g));
    const startIdx = anchorSeat && avail.includes(anchorSeat) ? avail.indexOf(anchorSeat) : 0;
    const out: number[] = [];
    for (let i = 0; i < want; i++) {
      out.push(avail[(startIdx + i) % avail.length]);
    }
    S.seats = out.sort((a, b) => a - b);
    S.seat = avail[startIdx];
  };
  const formatSeats = (seats: number[]) =>
    seats.length ? seats.map((s) => `Seat ${pad(s)}`).join(', ') : 'Seat 01';

  // Paint HUD
  const paint = () => {
    syncWalkTables();
    const totalRemainingSeats = TB.filter((t) => !t.removed).reduce((n, t) => n + t.remainingCount, 0);
    const sum = `${dateOf(S.date)} · ${S.time} · ${S.g} guests · ${totalRemainingSeats} seats left`;
    $<HTMLElement>('#walkPsub', ov)!.textContent = sum;
    if (S.sel && st(S.sel) !== 'free') S.sel = null;
    if (S.sel) {
      const avail = S.sel.remainingSeats;
      S.seats = S.seats.filter((n) => avail.includes(n));
      if (!S.seats.length) syncSeatsForTable(S.sel, S.seat || avail[0]);
      if (S.seats.length && !S.seats.includes(S.seat)) S.seat = S.seats[0];
    }
    TB.forEach((t) => {
      if (t.ring) {
        (t.ring.material as THREE.MeshBasicMaterial).color.set(COL[st(t)]);
        (t.ring.material as THREE.MeshBasicMaterial).opacity = t.removed ? 0 : S.zone && S.zone !== t.z ? 0.15 : 0.85;
      }
      if (t.reservedTag) {
        t.reservedTag.visible = !t.removed && t.b;
      }
      if (t.seatRings) {
        t.seatRings.forEach((sr, idx) => {
          const sNum = idx + 1;
          const isSeatBooked = t.bookedSeats.includes(sNum);
          const isSeatSelected = S.sel === t && S.seats.includes(sNum);
          const mat = sr.material as THREE.MeshBasicMaterial;
          if (!t.removed && idx < t.s && (isSeatBooked || isSeatSelected)) {
            sr.visible = true;
            mat.color.set(isSeatBooked ? '#d0705a' : '#ffd27a');
            mat.opacity = isSeatBooked ? 0.72 : 0.92;
          } else {
            sr.visible = false;
          }
        });
      }
    });
    $<HTMLElement>('#walkGn', ov)!.textContent = String(S.g);
    $<HTMLElement>('#walkSeatbar', ov)!.classList.toggle('on', Boolean(S.sel));
    if (S.sel) {
      const bid = getBranch()?.id || restaurant.branches[0]?.id || '';
      const hasMenu = Object.values(MS.cart).some((x) => x.q > 0);
      const quote = getWalkVoucherQuote(
        restaurant.id,
        bid,
        Math.max(S.g, S.seats.length),
        hasMenu,
        MS.bank
      );
      $<HTMLElement>('#walkBn', ov)!.innerHTML = `${esc(Zn[S.sel.z].n)} · <b>${quote.pct}% Off Voucher</b><small>${
        S.sel.z === 'bar' ? `Bar Spot ${S.sel.id}` : `Table ${S.sel.id}`
      } (${S.sel.remainingCount}/${S.sel.s} left) · ${esc(formatSeats(S.seats))} · Min ${inr(Zn[S.sel.z].p)} · Click free seats</small>`;
    }
    const rtBtn = $<HTMLButtonElement>('#walkRt', ov)!;
    rtBtn.style.display = TH.roof ? '' : 'none';
    rtBtn.textContent = S.roofPlan ? 'Show ground floor' : 'Show rooftop';
    $<HTMLElement>('#walkZl', ov)!.innerHTML = ZO.map((k) => {
      const ts = TB.filter((t) => t.z === k && !t.removed);
      const f = ts.filter((t) => st(t) === 'free').length;
      const remSeats = ts.reduce((n, t) => n + t.remainingCount, 0);
      return `<li><button type="button" class="walk-zi${S.zone === k ? ' on' : ''}${f ? '' : ' full'}" data-k="${k}" style="--c:${ZC[k]}"><i></i><span><b>${esc(
        Zn[k].n
      )}</b><small>${ts.length === 0 ? 'Closed by venue' : remSeats ? `${f}/${ts.length} spots · ${remSeats} seats left` : 'Fully booked'}</small></span><span>${inr(Zn[k].p)}</span></button></li>`;
    }).join('');
    ZO.forEach((k, i) => {
      chips[i].innerHTML = `<i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${ZC[k]};margin-right:7px"></i>${esc(
        Zn[k].n
      )} <span style="opacity:0.75;text-transform:none;letter-spacing:0">from ${inr(Zn[k].p)}</span>`;
    });
  };

  $<HTMLElement>('#walkZl', ov)!.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.walk-zi');
    if (!b) return;
    const k = b.dataset.k as ZoneKey;
    S.zone = S.zone === k ? null : k;
    if (S.zone) S.roofPlan = S.zone === 'roof';
    paint();
  };
  $<HTMLButtonElement>('#walkRt', ov)!.onclick = () => {
    S.roofPlan = !S.roofPlan;
    paint();
  };
  $<HTMLButtonElement>('#walkGm', ov)!.onclick = () => {
    S.g = Math.max(1, S.g - 1);
    if (S.sel && S.seats.length > S.g) S.seats = S.seats.slice(0, S.g);
    paint();
  };
  $<HTMLButtonElement>('#walkGp', ov)!.onclick = () => {
    S.g = Math.min(8, S.g + 1);
    if (S.sel && S.sel.remainingCount >= S.g && S.seats.length < Math.min(S.g, S.sel.remainingCount)) {
      syncSeatsForTable(S.sel, S.seat);
    }
    paint();
  };
  $<HTMLButtonElement>('#walkBc', ov)!.onclick = () => {
    if (S.sitting) stand();
    S.sel = null;
    S.seats = [1];
    paint();
  };

  // Camera & Navigation
  const cs = { x: 23.5, y: 1.7, z: 2.6, yaw: Math.PI / 2, pitch: 0.03 };
  const tg = { ...cs };
  let walk = { ...cs };
  const keys: Record<string, number> = {};

  const view = (plan: boolean) => {
    S.plan = plan;
    if (plan && document.pointerLockElement) {
      S.rel = 1;
      document.exitPointerLock();
    }
    $<HTMLElement>('#walkPlanPanel', ov)!.classList.toggle('on', plan);
    $<HTMLButtonElement>('#walkPv', ov)!.textContent = plan ? 'Walk room (M)' : 'Floor plan (M)';
    $<HTMLButtonElement>('#walkPv', ov)!.setAttribute('aria-pressed', String(plan));
    S.goto = null;
    if (plan) {
      walk = { ...tg };
      Object.assign(tg, { x: 1.5, y: 26, z: 8, yaw: Math.PI, pitch: -1.5 });
    } else {
      Object.assign(tg, walk);
    }
  };
  $<HTMLButtonElement>('#walkPv', ov)!.onclick = () => view(!S.plan);
  $<HTMLButtonElement>('#walkBack', ov)!.onclick = () => view(false);

  const near = (a: number, t: number) => t + Math.round((a - t) / (2 * Math.PI)) * 2 * Math.PI;
  const sit = () => {
    const t = S.sel;
    if (!t) return;
    const c = t.chairs && t.chairs[Math.min(S.seat || 1, t.chairs.length) - 1];
    if (S.plan) view(false);
    S.intro = false;
    S.go = 0;
    S.goto = null;
    introEl.classList.add('off');
    if (!S.sitting) S.stand = { x: tg.x, y: tg.y, z: tg.z, yaw: tg.yaw, pitch: tg.pitch };
    const p = new THREE.Vector3();
    (c || t.g!).getWorldPosition(p);
    const yaw = c ? c.rotation.y : 0;
    S.sitYaw = near(yaw, tg.yaw);
    S.look = false;
    Object.assign(tg, {
      x: p.x - Math.sin(yaw) * 0.1,
      y: (t.y ? 5.32 : t.baseY || 0) + (t.z === 'bar' ? 1.44 : c ? 1.2 : 1.42),
      z: p.z - Math.cos(yaw) * 0.1,
      yaw: S.sitYaw,
      pitch: -0.12,
    });
    S.sitting = true;
    S.fly = performance.now() + 2400;
    $<HTMLElement>('#walkSitbar', ov)!.classList.add('on');
    $<HTMLButtonElement>('#walkLook', ov)!.textContent = 'Look at the view';
  };
  const stand = () => {
    if (!S.sitting) return;
    S.sitting = false;
    $<HTMLElement>('#walkSitbar', ov)!.classList.remove('on');
    Object.assign(tg, S.stand);
    S.fly = performance.now() + 1600;
  };
  $<HTMLButtonElement>('#walkSit', ov)!.onclick = sit;
  $<HTMLButtonElement>('#walkUp', ov)!.onclick = stand;
  $<HTMLButtonElement>('#walkLook', ov)!.onclick = () => {
    S.look = !S.look;
    tg.yaw = S.look ? near(Math.PI, tg.yaw) : near(S.sitYaw, tg.yaw);
    tg.pitch = S.look ? 0.03 : -0.12;
    $<HTMLButtonElement>('#walkLook', ov)!.textContent = S.look ? 'Back to table' : 'Look at the view';
  };

  // Unified Sheets (3-Step Seat + Menu Pre-Order + Discount Voucher, Drinks Bar)
  const veil = $<HTMLElement>('#walkVeil', ov)!;
  const sheet = $<HTMLElement>('#walkSheet', ov)!;
  const closeSheet = () => veil.classList.remove('on');
  veil.onclick = (e) => {
    if (e.target === veil) closeSheet();
  };

  const bankChoicesFor = (branchId: string, persons: number): string[] => {
    const out = ['Website Booking'];
    const add = (b: string) => {
      if (b && !out.includes(b)) out.push(b);
    };
    allDiscs(restaurant).forEach((d) => add(d.bank));
    matchDeals(restaurant.id, branchId, persons).forEach((d) => d.banks.forEach(add));
    BANKS.forEach(add);
    return out;
  };

  const paintMenu = () => {
    const t = S.sel;
    const br = getBranch() || restaurant.branches[0];
    const bid = br?.id || '';
    const bName = br?.name || 'Main Branch';
    const its = Object.entries(MS.cart).filter((e) => e[1].q > 0);
    const sub = its.reduce((s, e) => s + e[1].q * e[1].p, 0);
    const svc = Math.round(sub * 0.05);
    const tot = sub + svc;
    const partyN = t ? Math.max(S.g, S.seats.length) : S.g;
    const quote = getWalkVoucherQuote(restaurant.id, bid, partyN, its.length > 0, MS.bank);
    const baseEst = sub > 0 ? tot : t ? Zn[t.z].p : Math.round((+restaurant.avgBill || 2800) * partyN);
    const savings = Math.round((baseEst * quote.pct) / 100);
    const finalAfterDisc = Math.max(0, baseEst - savings);

    const zoneList = (['window', 'dining', 'lounge', 'terrace', 'cabana', 'roof', 'bar'] as ZoneKey[]).filter(
      (k) => TH.roof || k !== 'roof'
    );
    const stub = `
      <div class="walk-stub">
        <div class="wt" style="font-family:var(--serif);font-size:1.5rem">${esc(restaurant.name)}</div>
        <p class="lbl" style="margin-top:14px">${esc(bName)} · ${dateOf(S.date)} ${S.time}</p>
        <h2>${t ? esc(Zn[t.z].n) : 'Select a table'}</h2>
        <em>${t ? `${SIDE[t.z]} · Table ${t.id} · ${esc(formatSeats(S.seats))}` : 'Pick a zone & table to unlock your voucher'}</em>
        <div style="margin:12px 0;max-height:128px;overflow:auto">
          ${
            its.length
              ? its
                  .map(
                    (e) =>
                      `<div style="display:flex;justify-content:space-between;padding:5px 0;font-size:0.84rem;border-bottom:1px solid rgba(230,185,110,0.2)"><span>${e[1].q} × ${esc(
                        e[0]
                      )}</span><b>${inr(e[1].q * e[1].p)}</b></div>`
                  )
                  .join('')
              : '<p class="lbl">No pre-ordered dishes yet (adds extra discount when selected).</p>'
          }
        </div>
        ${
          sub > 0
            ? `<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:var(--sand);margin-bottom:4px"><span>Menu + 5% service</span><span>${inr(tot)}</span></div>`
            : `<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:var(--sand);margin-bottom:4px"><span>Est. table bill</span><span>${inr(baseEst)}</span></div>`
        }
        <div class="walk-disc-box">
          <div><small>${esc(quote.label)}</small><b>${quote.pct}% OFF</b></div>
          <div><small>Voucher savings</small><b>−${inr(savings)}</b></div>
        </div>
        <span class="lbl">${sub > 0 ? 'Estimated payable after voucher' : 'Est. discounted total'}</span>
        <div class="walk-spend">${inr(finalAfterDisc)}</div>
      </div>`;

    let b = '';
    let lab = 'Continue';
    let dis = false;
    if (MS.step === 1) {
      lab = 'Continue to menu';
      dis = !t;
      const cap = t ? maxSeatsOf(t) : 0;
      b = `<h2>Choose your table &amp; seats</h2>
        <div class="form-grid" style="margin-bottom:10px">
          <div class="field"><label for="wkFd">Date</label><select id="wkFd" class="select">${opt(
            [0, 1, 2, 3, 4, 5, 6].map((i) => ({ v: i, l: dateOf(i) })),
            S.date
          )}</select></div>
          <div class="field"><label for="wkFt">Time</label><select id="wkFt" class="select">${opt(
            ['12:30', '13:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'].map((tm) => ({
              v: tm,
              l: tm,
            })),
            S.time
          )}</select></div>
          <div class="field"><label for="wkFg">Party size</label><select id="wkFg" class="select">${opt(
            [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ v: k, l: `${k}${k > 1 ? ' guests' : ' guest'}` })),
            S.g
          )}</select></div>
        </div>
        <div class="lbl">Dining Zone</div>
        <div class="walk-occ">${zoneList
          .map(
            (z) =>
              `<button type="button" data-z="${z}" aria-pressed="${MS.zone === z}">${SIDE[z]} · ${TB.filter(
                (x) => x.z === z && !x.removed
              ).reduce((n, x) => n + x.remainingCount, 0)} seats left</button>`
          )
          .join('')}</div>
        ${
          MS.zone
            ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px;margin-top:8px">${TB.filter(
                (x) => x.z === MS.zone && !x.removed
              )
                .map((x) => {
                  const s = st(x);
                  return `<button type="button" class="wk-btn" style="padding:10px;border-radius:12px;text-align:left;border:1px solid ${
                    t === x ? 'var(--gold)' : 'rgba(230,185,110,0.3)'
                  };background:${t === x ? 'rgba(230,185,110,0.18)' : 'transparent'}" data-t="${x.id}" ${
                    s === 'free' ? '' : 'disabled'
                  }><b>${x.z === 'bar' ? `Bar ${x.id}` : `Table ${x.id}`}</b><small style="display:block;color:var(--sand)">${
                    s === 'free'
                      ? `${x.remainingCount}/${x.s} seats free`
                      : s === 'booked'
                        ? 'All seats booked'
                        : `${x.remainingCount} left (small)`
                  }</small></button>`;
                })
                .join('')}</div>`
            : '<p class="lbl">Pick a zone to inspect remaining seats.</p>'
        }
        ${
          t
            ? `<div class="lbl" style="margin-top:12px">Tap remaining seats at ${t.z === 'bar' ? `Bar Spot ${t.id}` : `Table ${t.id}`} (${t.remainingCount} of ${t.s} free)</div>
               <div class="walk-seatchips">${Array.from({ length: cap }, (_, i) => i + 1)
                 .map((n) => {
                   const isTaken = t.bookedSeats.includes(n);
                   return `<button type="button" class="walk-seatchip ${isTaken ? 'booked' : ''}" data-seat="${n}" aria-pressed="${
                     !isTaken && S.seats.includes(n)
                   }" ${isTaken ? 'disabled' : ''}>Seat ${pad(n)}${isTaken ? ' · Booked' : ''}</button>`;
                 })
                 .join('')}</div>`
            : ''
        }`;
    } else if (MS.step === 2) {
      lab = 'Continue to voucher';
      b = `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px">
          <h2 style="margin-bottom:0">Pre-order menu</h2>
          <button type="button" class="btn btn-sm btn-sage" id="wkTrio">+ Add Chef's Tasting Trio</button>
        </div>
        <p style="font-size:0.82rem;color:var(--sand);margin-bottom:8px">Pre-ordering dishes locks in <b>${quote.pct}% off</b> across your confirmed voucher.</p>
        <div class="walk-occ">${Object.keys(MN)
          .map((c) => `<button type="button" data-c="${esc(c)}" aria-pressed="${c === MS.cat}">${esc(c)}</button>`)
          .join('')}</div>
        <div class="walk-menu">${MN[MS.cat]
          .map((m) => {
            const q = (MS.cart[m[0]] || { q: 0 }).q;
            return `<div class="walk-mi"><span><b>${esc(m[0])}</b><small>${inr(m[1])} · ${esc(
              m[2]
            )}</small></span><div class="walk-qty"><button type="button" data-d="-1" data-n="${esc(m[0])}" data-p="${
              m[1]
            }">−</button><b>${q}</b><button type="button" data-d="1" data-n="${esc(m[0])}" data-p="${
              m[1]
            }">+</button></div></div>`;
          })
          .join('')}</div>`;
    } else {
      lab = `Confirm & Claim ${quote.pct}% Off Voucher`;
      const banks = bankChoicesFor(bid, partyN);
      if (!banks.includes(MS.bank)) MS.bank = banks[0];
      const needMask = MS.bank !== 'Website Booking';
      b = `<h2>Confirm seating &amp; discount voucher</h2>
        <div class="form-grid" style="margin-bottom:10px">
          <div class="field"><label for="wkMn">Full name</label><input id="wkMn" class="input" autocomplete="name" placeholder="Your name on voucher" value="${esc(MS.name)}"></div>
          <div class="field"><label for="wkMp">Phone</label><input id="wkMp" class="input" type="tel" autocomplete="tel" placeholder="03XX XXXXXXX" value="${esc(MS.phone)}"></div>
          <div class="field"><label for="wkBank">Discount tier / bank</label><select id="wkBank" class="select">${banks
            .map((bk) => `<option value="${esc(bk)}" ${bk === MS.bank ? 'selected' : ''}>${esc(bk)}</option>`)
            .join('')}</select></div>
          ${
            needMask
              ? `<div class="field"><label for="wkMask">Card last 4 digits (optional)</label><input id="wkMask" class="input" inputmode="numeric" maxlength="4" placeholder="e.g. 4821" value="${esc(
                  MS.cardDigits
                )}"></div>`
              : `<div class="field"><label for="wkOccShow">Confirmation mode</label><input id="wkOccShow" class="input" value="Website Confirmed · ${quote.pct}% Off" readonly></div>`
          }
        </div>
        <div class="lbl">Occasion</div>
        <div class="walk-occ">
          ${['None', 'Birthday', 'Anniversary', 'Date night', 'Business', 'Proposal']
            .map((o) => `<button type="button" data-occ="${o}" aria-pressed="${o === S.occ}">${o}</button>`)
            .join('')}
        </div>
        <div class="field"><label for="wkMq">Special requests (optional)</label><textarea id="wkMq" class="textarea" rows="2" style="min-height:56px">${esc(
          MS.note
        )}</textarea></div>
        <p id="wkMmsg" style="color:var(--danger);font-size:0.84rem;min-height:18px;margin-top:6px"></p>`;
    }

    sheet.innerHTML = `${stub}<div class="walk-form">
      <button class="walk-x" id="wkSx" type="button" aria-label="Close">✕</button>
      <div class="walk-occ" style="margin-top:0">${['1 · Seats', '2 · Menu', '3 · Voucher']
        .map((n, i) => `<button type="button" data-st="${i + 1}" aria-pressed="${MS.step === i + 1}">${n}</button>`)
        .join('')}</div>
      ${b}
      <div style="display:flex;gap:10px;margin-top:16px">
        ${MS.step > 1 ? '<button class="btn" id="wkMb" type="button">Back</button>' : ''}
        <button class="btn btn-primary" id="wkMn2" type="button" style="flex:1" ${dis ? 'disabled' : ''}>${lab}</button>
      </div>
    </div>`;

    $$<HTMLButtonElement>('[data-st]', sheet).forEach((x) => {
      x.onclick = () => {
        if (+x.dataset.st! > 1 && !S.sel) return;
        MS.step = +x.dataset.st!;
        paintMenu();
      };
    });
    $$<HTMLButtonElement>('[data-z]', sheet).forEach((x) => {
      x.onclick = () => {
        MS.zone = x.dataset.z as ZoneKey;
        paintMenu();
      };
    });
    $$<HTMLButtonElement>('[data-t]', sheet).forEach((x) => {
      x.onclick = () => {
        const picked = TB.find((r) => r.id === +x.dataset.t!) || null;
        S.sel = picked;
        if (picked) syncSeatsForTable(picked, 1);
        paint();
        paintMenu();
      };
    });
    $$<HTMLButtonElement>('[data-seat]', sheet).forEach((x) => {
      x.onclick = () => {
        if (!S.sel) return;
        const sNum = +x.dataset.seat!;
        if (S.sel.bookedSeats.includes(sNum)) return;
        if (S.seats.includes(sNum)) {
          if (S.seats.length > 1) S.seats = S.seats.filter((n) => n !== sNum);
        } else {
          S.seats = [...S.seats, sNum].sort((a, b) => a - b);
        }
        S.seat = S.seats[0] || sNum;
        if (S.seats.length > S.g) S.g = Math.min(S.sel.remainingCount, S.seats.length);
        paint();
        paintMenu();
      };
    });
    const fdEl = $<HTMLSelectElement>('#wkFd', sheet);
    if (fdEl) {
      fdEl.onchange = () => {
        S.date = +fdEl.value;
        paint();
        paintMenu();
      };
    }
    const ftEl = $<HTMLSelectElement>('#wkFt', sheet);
    if (ftEl) {
      ftEl.onchange = () => {
        S.time = ftEl.value;
        paint();
        paintMenu();
      };
    }
    const fgEl = $<HTMLSelectElement>('#wkFg', sheet);
    if (fgEl) {
      fgEl.onchange = () => {
        S.g = +fgEl.value;
        if (S.sel && st(S.sel) !== 'free') S.sel = null;
        if (S.sel) syncSeatsForTable(S.sel, S.seat);
        paint();
        paintMenu();
      };
    }
    const trioBtn = $<HTMLButtonElement>('#wkTrio', sheet);
    if (trioBtn) {
      trioBtn.onclick = () => {
        const cats = Object.keys(MN);
        const picks = [MN[cats[0]]?.[0], MN[cats[1] || cats[0]]?.[0], MN[cats[cats.length - 1]]?.[0]].filter(Boolean);
        picks.slice(0, 3).forEach((item) => {
          if (!item) return;
          const curItem = MS.cart[item[0]] || (MS.cart[item[0]] = { q: 0, p: item[1] });
          curItem.q = Math.max(1, curItem.q);
        });
        paint();
        paintMenu();
      };
    }
    $$<HTMLButtonElement>('[data-c]', sheet).forEach((x) => {
      x.onclick = () => {
        MS.cat = x.dataset.c!;
        paintMenu();
      };
    });
    $$<HTMLButtonElement>('[data-d]', sheet).forEach((x) => {
      x.onclick = () => {
        const n = x.dataset.n!;
        const c = MS.cart[n] || (MS.cart[n] = { q: 0, p: +x.dataset.p! });
        c.q = Math.max(0, c.q + +x.dataset.d!);
        paint();
        paintMenu();
      };
    });
    $$<HTMLButtonElement>('[data-occ]', sheet).forEach((x) => {
      x.onclick = () => {
        S.occ = x.dataset.occ || 'None';
        paintMenu();
      };
    });
    $<HTMLButtonElement>('#wkSx', sheet)!.onclick = closeSheet;
    const mb = $<HTMLButtonElement>('#wkMb', sheet);
    if (mb) mb.onclick = () => {
      MS.step = Math.max(1, MS.step - 1);
      paintMenu();
    };
    const nmEl = $<HTMLInputElement>('#wkMn', sheet);
    if (nmEl) {
      nmEl.oninput = () => (MS.name = nmEl.value);
      const mpEl = $<HTMLInputElement>('#wkMp', sheet)!;
      mpEl.oninput = () => (MS.phone = mpEl.value);
      const mqEl = $<HTMLTextAreaElement>('#wkMq', sheet)!;
      mqEl.oninput = () => (MS.note = mqEl.value);
      const bkEl = $<HTMLSelectElement>('#wkBank', sheet)!;
      bkEl.onchange = () => {
        MS.bank = bkEl.value;
        paintMenu();
      };
      const mkEl = $<HTMLInputElement>('#wkMask', sheet);
      if (mkEl) mkEl.oninput = () => (MS.cardDigits = mkEl.value.replace(/\D/g, '').slice(0, 4));
    }

    $<HTMLButtonElement>('#wkMn2', sheet)!.onclick = () => {
      if (MS.step < 3) {
        MS.step++;
        paintMenu();
        return;
      }
      const nm = MS.name.trim();
      const ph = MS.phone.replace(/\D/g, '');
      const msgEl = $<HTMLElement>('#wkMmsg', sheet);
      if (!t || t.remainingCount <= 0 || S.seats.some((n) => t.bookedSeats.includes(n))) {
        if (msgEl) msgEl.textContent = 'Select available remaining seats first.';
        return;
      }
      if (nm.length < 2) {
        if (msgEl) msgEl.textContent = 'Enter your full name to issue your voucher.';
        return;
      }
      if (ph.length < 8) {
        if (msgEl) msgEl.textContent = 'Enter a valid phone number (at least 8 digits).';
        return;
      }
      const digits = MS.cardDigits.replace(/\D/g, '');
      if (MS.bank !== 'Website Booking' && digits.length > 0 && digits.length !== 4) {
        if (msgEl) msgEl.textContent = 'Enter all 4 card digits or leave blank for Website Confirmation.';
        return;
      }

      const finalItems: TokenMenuItem[] = its.map(([name, info]) => ({
        name,
        qty: info.q,
        price: info.p,
      }));
      const seatsLabel = formatSeats(S.seats);
      const guestTotal = Math.max(S.g, S.seats.length);
      const nowMs = Date.now();
      const voucherCode = makeCode();
      const cardMask =
        MS.bank === 'Website Booking' || !digits
          ? 'Website Confirmed'
          : `•••• ${digits}`;
      const seatingSummary = `${Zn[t.z].n} · Table ${t.id} (${seatsLabel}) · ${dateOf(S.date)} ${S.time}`;

      const tok: TokenRecord = {
        id: uid(),
        code: voucherCode,
        restId: restaurant.id,
        restName: restaurant.name,
        branchId: bid,
        branchName: bName,
        persons: guestTotal,
        pct: quote.pct,
        bank: quote.bank,
        cardMask,
        name: nm,
        dealId: quote.dealId,
        dealTitle: quote.dealTitle,
        issuedAt: nowMs,
        expiresAt: nowMs + TOKEN_DAYS * 864e5,
        status: 'active',
        seating: seatingSummary,
        menuItems: finalItems.length ? finalItems : undefined,
        subtotal: baseEst,
        discountedTotal: finalAfterDisc,
        source: 'walk3d',
        tableId: t.id,
        zone: t.z,
        seatNumbers: [...S.seats],
        visitDate: dateOf(S.date),
        visitTime: S.time,
        phone: MS.phone.trim(),
        occasion: S.occ,
        note: MS.note.trim() || undefined,
      };

      APP_STATE.tokens.push(tok);
      syncTokenToCloud(tok).catch((err) => console.warn('Cloud 3D token sync:', err));
      if (APP_STATE.seatConfig?.[restaurant.id]) {
        syncSeatConfigToCloud(restaurant.id, APP_STATE.seatConfig[restaurant.id]).catch((err) =>
          console.warn('Cloud seat config sync:', err)
        );
      }
      saveAppState();
      syncWalkTables();
      paint();
      setMine([...getMine(), tok.id]);

      MS.cart = {};
      MS.step = 1;
      onBooking({
        code: voucherCode,
        tokenId: tok.id,
        pct: quote.pct,
        seatsLabel,
        menuCount: finalItems.reduce((a, b2) => a + b2.qty, 0),
        zone: Zn[t.z].n,
        table: t.id,
        date: dateOf(S.date),
        time: S.time,
        guests: guestTotal,
      });

      sheet.innerHTML = `
        <div class="walk-voucher">
          <div class="walk-voucher-main">
            <span class="lbl">${esc(quote.label)} · Confirmed</span>
            <h2>${esc(restaurant.name)}</h2>
            <p class="sub">${esc(bName)} · ${esc(seatingSummary)}</p>
            <div class="walk-voucher-grid">
              <div><small>Voucher holder</small><b>${esc(nm)}</b></div>
              <div><small>Party size</small><b>${guestTotal} ${guestTotal === 1 ? 'guest' : 'guests'}</b></div>
              <div><small>Discount tier</small><b>${esc(quote.bank)}</b></div>
              <div><small>Verification</small><b>${esc(cardMask)}</b></div>
            </div>
            ${
              finalItems.length
                ? `<div class="walk-voucher-items">
                    <div class="lbl" style="margin-bottom:6px">Pre-ordered menu (${finalItems.length} item${
                      finalItems.length === 1 ? '' : 's'
                    })</div>
                    ${finalItems
                      .map(
                        (m) =>
                          `<div><span>${m.qty} × ${esc(m.name)}</span><b>${inr(m.qty * m.price)}</b></div>`
                      )
                      .join('')}
                    <div class="tot"><span>After ${quote.pct}% website voucher discount</span><b>${inr(
                      finalAfterDisc
                    )}</b></div>
                  </div>`
                : `<p style="font-size:0.86rem;color:var(--sand);margin-top:12px">Present this voucher when seated at Table ${t.id} (${esc(
                    seatsLabel
                  )}) to redeem <b>${quote.pct}% off</b> your bill.</p>`
            }
          </div>
          <div class="walk-voucher-stub">
            <span class="lbl" style="color:#4a2c1a">Website Voucher</span>
            <div class="pct">${quote.pct}<sup>%</sup></div>
            <small style="color:#4a2c1a;font-weight:700;letter-spacing:0.12em;text-transform:uppercase">Off Your Bill</small>
            ${barcodeSVG(voucherCode, '#170e09')}
            <div class="code">${esc(voucherCode)}</div>
          </div>
          <div class="walk-voucher-acts">
            <button class="btn btn-primary" id="wkPng" type="button">Download Voucher PNG</button>
            <button class="btn" id="wkPrt" type="button">Print Voucher</button>
            <button class="btn" id="wkCp" type="button">Copy Code</button>
            <button class="btn btn-sage" id="wkDn2" type="button">Keep Exploring</button>
          </div>
        </div>
      `;

      $<HTMLButtonElement>('#wkPng', sheet)!.onclick = async (e) => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.disabled = true;
        try {
          const canvas = await drawTokenCanvas(tok);
          const url = canvas.toDataURL('image/png');
          const a = document.createElement('a');
          a.href = url;
          a.download = `Karachi-Bites-Voucher-${tok.code}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          btn.textContent = 'Saved PNG ✓';
        } catch {
          btn.textContent = 'Download unavailable';
        }
        btn.disabled = false;
      };
      $<HTMLButtonElement>('#wkPrt', sheet)!.onclick = async () => {
        const z = document.getElementById('print-zone');
        if (!z) return window.print();
        try {
          const canvas = await drawTokenCanvas(tok);
          const url = canvas.toDataURL('image/png');
          z.innerHTML = `<img alt="Voucher ${esc(tok.code)}" src="${url}">`;
          const im = z.querySelector('img');
          const go = () => setTimeout(() => window.print(), 60);
          if (im?.complete) go();
          else if (im) im.onload = go;
        } catch {
          window.print();
        }
      };
      $<HTMLButtonElement>('#wkCp', sheet)!.onclick = async (e) => {
        const btn = e.currentTarget as HTMLButtonElement;
        try {
          await navigator.clipboard.writeText(voucherCode);
          btn.textContent = 'Copied ✓';
        } catch {
          btn.textContent = voucherCode;
        }
      };
      $<HTMLButtonElement>('#wkDn2', sheet)!.onclick = () => {
        closeSheet();
        S.sel = null;
        S.seats = [1];
        paint();
      };
    };
  };

  const openMenu = (step = 1) => {
    if (document.pointerLockElement) {
      S.rel = 1;
      document.exitPointerLock();
    }
    MS.step = step;
    if (S.sel) MS.zone = S.sel.z;
    paintMenu();
    veil.classList.add('on');
  };
  const openMenuCard = (t: WalkTable) => {
    S.grab = t;
    if (t.b) {
      MS.zone = t.z;
      openMenu(1);
      return;
    }
    if (S.sel !== t) {
      S.sel = t;
      syncSeatsForTable(t, 1);
    }
    paint();
    openMenu(2);
  };
  $<HTMLButtonElement>('#walkSeatMenu', ov)!.onclick = () => openMenu(2);
  $<HTMLButtonElement>('#walkBr', ov)!.onclick = () => openMenu(S.sel ? 3 : 1);
  $<HTMLButtonElement>('#walkOrderBtn', ov)!.onclick = () => openMenu(S.sel ? 2 : 1);

  const onBranchChange = () => {
    paint();
    if (veil.classList.contains('on')) paintMenu();
  };
  ov.addEventListener('kb-branch-change', onBranchChange);

  // Ice Cream Area Sheet (Häagen-Dazs) / Coffee & Grab-and-Go (Xander's) / Drinks Bar Sheet (other restaurants)
  const BM: Record<string, [string, number, string][]> = parlour
    ? {
        'Scoops & Pints': [
          ['Single Scoop Cup', 950, 'Belgian Chocolate, Vanilla, Strawberry, Salted Caramel or Mango'],
          ['Single Scoop Waffle Cone', 1090, 'Freshly rolled butter waffle cone'],
          ['Double Scoop Cup / Cone', 1550, 'Two classic real-cream scoops'],
          ['Triple Scoop Trio', 2100, 'Three signature scoops'],
          ['Mini Cup (100ml)', 780, 'Chilled single-serve tub'],
          ['Classic Pint (473ml)', 2650, 'Full pint tub to enjoy or take home'],
        ],
        'Waffles & Sundaes': [
          ['Belgian Waffle Stack', 1750, 'Warm waffle, 2 scoops & hot fudge'],
          ['Crunch Parfait Sundae', 1650, 'Caramel, almond brittle & chantilly'],
          ['Brownie À La Mode', 1550, 'Warm dark brownie & Vanilla Bean scoop'],
          ['Flower Blossom Sundae', 1850, '4 mini scoops in crisp waffle bowl'],
          ['Chocolate Fondue (2–4)', 3950, '12 mini scoops, brownies, fruit & molten chocolate'],
        ],
        'Shakes & Café': [
          ['Hand-Spun Milkshake', 1150, 'Thick shake spun from two full scoops'],
          ['Salted Caramel Affogato', 990, 'Hot double espresso over Vanilla Bean'],
          ['Belgian Hot Chocolate', 850, 'Melted Belgian cocoa & steamed milk'],
          ['Caffè Latte', 690, 'Velvety micro-foam & espresso'],
          ['Double Espresso', 520, 'Freshly pulled double ristretto'],
        ],
      }
    : bistro
      ? {
          'Specialty Coffee': [
            ['Iced Spanish Latte', 790, 'Double espresso, chilled milk & sweet condensed cream'],
            ['Flat White', 620, 'Silky micro-foam & double ristretto'],
            ['Iced Matcha Latte', 850, 'Ceremonial matcha whisked over oat or dairy milk'],
            ['Cold Brew Bottle (300ml)', 680, '18-hour slow-steeped house blend'],
          ],
          'Grab-and-Go': [
            ['Burrata & Pesto Ciabatta', 1350, 'Fresh burrata, tomato & arugula press'],
            ['Smoked Turkey Club Wrap', 1150, 'Avocado, herb aioli & crisp lettuce'],
            ['Quinoa & Roasted Veggie Bowl', 1290, 'Chilled grain bowl with lemon tahini'],
            ['Almond Butter Croissant', 590, 'Flaky French butter pastry'],
          ],
          'Bar & Smoothies': [
            ['Peach & Mint Iced Tea', 580, 'Brewed black tea & muddled peach'],
            ['Passion Fruit Cooler', 640, 'Sparkling citrus, mint & passion fruit'],
            ['Mixed Berry Smoothie', 790, 'Chilled berries & Greek yoghurt'],
          ],
        }
      : {
          Mocktails: [
            ['Virgin Mojito', 380, 'Mint, lime, soda'],
            ['Passion Fruit Fizz', 420, 'Passion fruit, vanilla'],
            ['Rose Lychee Cooler', 400, 'Lychee, rose, tonic'],
            ['Masala Soda', 220, 'Spiced lime soda'],
          ],
          'Fresh Juices': [
            ['Pressed Orange', 350, 'Freshly squeezed'],
            ['Watermelon Chiller', 320, 'Lightly salted'],
            ['Seasonal Mango', 380, 'Chilled puree'],
          ],
          'Tea & Coffee': [
            ['Doodh Patti Chai', 180, 'Karachi-style'],
            ['Kashmiri Chai', 260, 'Pink tea with pistachio'],
            ['Flat White', 480, 'Double ristretto'],
            ['Karak Chai', 200, 'Cardamom & ginger'],
          ],
        };
  const BS = { cat: Object.keys(BM)[0], cart: {} as Record<string, { q: number; p: number }> };
  const paintBar = () => {
    const its = Object.entries(BS.cart).filter((e) => e[1].q > 0);
    const sub = its.reduce((s, e) => s + e[1].q * e[1].p, 0);
    const tot = sub + Math.round(sub * 0.05);
    const barLabel = parlour ? 'Ice Cream Area' : bistro ? 'Coffee & Grab-and-Go' : 'Drinks bar';
    const barHeading = parlour ? 'Creamery Menu' : bistro ? 'Espresso, Bar & Vitrine' : 'Refreshments';
    const barServe = parlour ? 'Serving at Ice Cream Area' : bistro ? 'Pickup or table delivery from Coffee Bar' : 'Serving at Bar Counter';
    sheet.innerHTML = `
      <div class="walk-stub">
        <div class="wt" style="font-family:var(--serif);font-size:1.5rem">${esc(restaurant.name)}</div>
        <p class="lbl" style="margin-top:16px">${barLabel}</p>
        <h2>${barHeading}</h2>
        <em>${S.sel ? `Serving at Table ${S.sel.id}` : barServe}</em>
        <div style="margin:14px 0;max-height:150px;overflow:auto">
          ${its.length ? its.map((e) => `<div style="display:flex;justify-content:space-between;padding:5px 0;font-size:0.84rem"><span>${e[1].q} × ${esc(e[0])}</span><b>${inr(e[1].q * e[1].p)}</b></div>`).join('') : `<p class="lbl">${parlour ? 'Select scoops, pints, waffles, or shakes from the Ice Cream Area.' : bistro ? 'Select specialty coffees, cold brews, or grab-and-go bites.' : 'Select drinks from the bar menu.'}</p>`}
        </div>
        <div class="walk-spend">${inr(tot)}</div>
      </div>
      <div class="walk-form">
        <button class="walk-x" id="wkSx" type="button" aria-label="Close">✕</button>
        <h2>${barLabel}</h2>
        <div class="walk-occ">${Object.keys(BM)
          .map((c) => `<button type="button" data-bc="${esc(c)}" aria-pressed="${c === BS.cat}">${esc(c)}</button>`)
          .join('')}</div>
        <div class="walk-menu">${BM[BS.cat]
          .map((m) => {
            const q = (BS.cart[m[0]] || { q: 0 }).q;
            return `<div class="walk-mi"><span><b>${esc(m[0])}</b><small>${inr(m[1])} · ${esc(
              m[2]
            )}</small></span><div class="walk-qty"><button type="button" data-bd="-1" data-bn="${esc(m[0])}" data-bp="${
              m[1]
            }">−</button><b>${q}</b><button type="button" data-bd="1" data-bn="${esc(m[0])}" data-bp="${
              m[1]
            }">+</button></div></div>`;
          })
          .join('')}</div>
        <div style="margin-top:16px"><button class="btn btn-primary btn-block" id="wkBok" type="button" ${
          its.length ? '' : 'disabled'
        }>${parlour ? 'Order from Ice Cream Area' : bistro ? 'Send order to Coffee & Bar' : 'Send drinks order to bar'}</button></div>
      </div>`;
    $<HTMLButtonElement>('#wkSx', sheet)!.onclick = closeSheet;
    $$<HTMLButtonElement>('[data-bc]', sheet).forEach((b) => {
      b.onclick = () => {
        BS.cat = b.dataset.bc!;
        paintBar();
      };
    });
    $$<HTMLButtonElement>('[data-bd]', sheet).forEach((b) => {
      b.onclick = () => {
        const n = b.dataset.bn!;
        const c = BS.cart[n] || (BS.cart[n] = { q: 0, p: +b.dataset.bp! });
        c.q = Math.max(0, c.q + +b.dataset.bd!);
        paintBar();
      };
    });
    $<HTMLButtonElement>('#wkBok', sheet)!.onclick = () => {
      const barCode = `${parlour ? 'HD' : bistro ? 'XND' : 'BAR'}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
      BS.cart = {};
      S.barBusy = performance.now() + 7000;
      sheet.innerHTML = `<div class="walk-done"><h2>${parlour ? 'Ice Cream order on the way' : bistro ? 'Coffee & Grab-and-Go preparing' : 'Drinks on the way'}</h2><p style="color:var(--sand)">${parlour ? 'Our creamery counter is scooping and preparing your order.' : bistro ? 'Our barista & counter team are preparing your order now.' : 'Our bar counter is preparing your order.'}</p><div class="code">${esc(barCode)}</div><div><button class="btn btn-primary" id="wkBd" type="button">Done</button></div></div>`;
      $<HTMLButtonElement>('#wkBd', sheet)!.onclick = closeSheet;
    };
  };
  const openBar = () => {
    if (document.pointerLockElement) {
      S.rel = 1;
      document.exitPointerLock();
    }
    paintBar();
    veil.classList.add('on');
  };
  $<HTMLButtonElement>('#walkBarBtn', ov)!.onclick = openBar;

  // Ambient WebAudio Surf/Room Sound
  let ac: AudioContext | null = null;
  let mg: GainNode | null = null;
  const sndBtn = $<HTMLButtonElement>('#walkSnd', ov)!;
  sndBtn.onclick = () => {
    try {
      if (!ac) {
        ac = new AudioContext();
        const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
        const d = b.getChannelData(0);
        let l = 0;
        for (let i = 0; i < d.length; i++) {
          l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02;
          d[i] = l * 3.5;
        }
        const s = ac.createBufferSource();
        s.buffer = b;
        s.loop = true;
        const f = ac.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = seaside ? 540 : 720;
        const w = ac.createGain();
        w.gain.value = 0.5;
        mg = ac.createGain();
        mg.gain.value = 0;
        s.connect(f);
        f.connect(w);
        w.connect(mg);
        mg.connect(ac.destination);
        s.start();
      }
      const on = sndBtn.getAttribute('aria-pressed') !== 'true';
      ac.resume();
      if (mg) mg.gain.setTargetAtTime(on ? 0.35 : 0, ac.currentTime, 0.4);
      sndBtn.setAttribute('aria-pressed', String(on));
    } catch {
      // ignore audio restrictions
    }
  };

  // Mouse Look & Keyboard Navigation
  const el = R.domElement;
  const mlBtn = $<HTMLButtonElement>('#walkMl', ov)!;
  const setML = (on: boolean) => {
    S.ml = on;
    mlBtn.setAttribute('aria-pressed', String(on));
    mlBtn.textContent = on ? 'Mouse look on' : 'Mouse look off';
    el.style.cursor = on ? 'default' : 'grab';
  };
  mlBtn.onclick = () => setML(!S.ml);

  const RP = TH.roof
    ? [
        { x0: -17.8, x1: -16.2, z0: -1.4, z1: 6.2, ax: 'z', b: 6.2, t: -1.4 },
        { x0: -14.6, x1: -7, z0: 7.3, z1: 9.1, ax: 'x', b: -7, t: -14.6 },
      ]
    : [];
  const rin = (r: (typeof RP)[number], x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
  const rh = (r: (typeof RP)[number], x: number, z: number) =>
    Math.min(5.3, Math.max(0, ((r.b - (r.ax === 'z' ? z : x)) / (r.b - r.t)) * 5.3));
  const gh = (x: number, z: number) => {
    for (const r of RP) if (rin(r, x, z)) return rh(r, x, z);
    if (seaside && !S.lvl) {
      if (z > 15.05 && z <= 16.05 && Math.abs(x) < 4.9) return ((z - 15.05) / 1.0) * 0.34;
      if (z > 16.05 && z <= 23.25) return 0.34;
      if (z > 23.25 && z <= 24.05 && Math.abs(x) < 5.1) return 0.34 - ((z - 23.25) / 0.8) * 0.2;
      if (z > 24.05) return 0.14;
    }
    return 0;
  };
  const ok = (x: number, z: number) => {
    if (S.lvl) {
      const inRoof =
        (x > -17.7 && x < 9.6 && z > -6.6 && z < 6.6) ||
        (x > -17.7 && x < -14.5 && z >= 6.6 && z < 9.1);
      if (!inRoof) return false;
      for (const t of TB) {
        if (!t.removed && t.y && Math.abs(x - t.x) < 0.85 && Math.abs(z - t.zz) < 0.85) return false;
      }
      return true;
    }
    const maxZ = seaside ? 31.6 : 30.8;
    const inArea =
      (x > -17.8 && x < 9.05 && z > -3.9 && z < 6.4) ||
      (x > -17.8 && x < -7.2 && z >= -6.4 && z <= -3.9) ||
      (Math.abs(x) < 0.7 && z >= 6.4 && z <= 7.9) ||
      (x > -21 && x < 15 && z >= 7.9 && z < 15.8) ||
      (x >= 9.05 && x <= 10.8 && Math.abs(z) < 1) ||
      (x >= 10.8 && x < 26 && Math.abs(z) < 9) ||
      (seaside && Math.abs(x) < 4.5 && z >= 15.8 && z < 16.3) ||
      (seaside && Math.abs(x) < 12.6 && z >= 16.3 && z < 23.15) ||
      (seaside && Math.abs(x) < 4.8 && z >= 23.15 && z < 24.15) ||
      (seaside && Math.abs(x) < 12.2 && z >= 24.15 && z < maxZ) ||
      (!seaside && Math.abs(x) < 28 && z >= 15.8 && z < maxZ) ||
      RP.some((r) => rin(r, x, z));
    if (!inArea) return false;

    // Solid obstacle avoidance for counters, stations, planters & table cores
    if (x > -6.25 && x < (bistro ? 5.6 : 6.25) && z > -6.1 && z < -4.55) return false; // Bar / Coffee counter
    if (x > 9.9 && x < 14.5 && z > 10.6 && z < 14.4) return false; // Order cabin
    if (x > 7.85 && x < 9.05 && z > 1.25 && z < 2.85) return false; // Host reception podium
    if (TH.deco !== 'parlour' && x > -9.2 && x < -6.4 && z > -6.75 && z < -5.6) return false; // Tasting credenza
    if (bistro && x > 6.25 && x < 10.1 && z > -7.0 && z < -1.75) return false; // Open Kitchen & Wood-Fired Pizza Oven
    if (bistro) {
      for (const [px, pz] of [
        [-17.1, -3.5],
        [-17.1, 6.2],
        [-9.4, 6.3],
        [6.8, 6.2],
        [9.3, -1.35],
        [9.3, 3.5],
      ]) {
        if (Math.hypot(x - px, z - pz) < 0.72) return false;
      }
    }
    if (TH.deco === 'parlour' && x > -10.35 && x < -6.85 && z > -5.9 && z < -4.55) return false; // Gelato Display Showcase
    if (TH.deco === 'parlour' && x > 7.4 && x < 9.3 && z > -3.2 && z < -1.3) return false; // Chocolate Fondue Island
    if (TH.deco === 'parlour' && x > 6.9 && x < 8.7 && z > -5.8 && z < -4.2) return false; // Ice Cream Cake Vitrine
    if (TH.deco === 'parlour' && x > 13.4 && x < 15.8 && z > -5.6 && z < -3.6) return false; // Outdoor Gelato Cart
    if (TH.deco === 'parlour' && x > 11.45 && x < 12.95 && (Math.abs(z - 2.05) < 0.85 || Math.abs(z + 2.05) < 0.85)) return false; // Entrance Cone Sculptures
    if (seaside && x > -16.8 && x < -10.4 && z > 11.15 && z < 13.3) return false; // Live BBQ & Tandoor hearth

    for (const t of TB) {
      if (t.removed || t.y || t.z === 'bar') continue;
      const hw = t.s >= 8 ? 1.4 : t.s >= 6 ? 1.15 : 0.78;
      const hd = t.s >= 6 ? 0.72 : 0.78;
      if (Math.abs(x - t.x) < hw && Math.abs(z - t.zz) < hd) return false;
    }
    return true;
  };

  // Raycast clicking & hovering
  const rc = new THREE.Raycaster();
  const mv = new THREE.Vector2();
  const ALL = occ.concat(pick);
  const tip = $<HTMLElement>('#walkTip', ov)!;
  let lastSeat = 0;
  let lastCab = false;
  let lastDish = false;
  let lastMC: WalkTable | null = null;
  let lastBar = false;
  let dr: { x: number; y: number; m: number } | null = null;

  const hit = (e: PointerEvent) => {
    const b = glHost.getBoundingClientRect();
    mv.set(((e.clientX - b.left) / b.width) * 2 - 1, -(((e.clientY - b.top) / b.height) * 2 - 1));
    rc.setFromCamera(mv, cam);
    const h = rc.intersectObjects(ALL, false)[0];
    lastSeat = h ? h.object.userData.seat || 0 : 0;
    lastCab = Boolean(h && h.object.userData.cabin);
    lastDish = Boolean(h && h.object.userData.dishMenu);
    lastMC = h && h.object.userData.menu ? (h.object.userData.t as WalkTable) : null;
    lastBar = Boolean(h && h.object.userData.bar);
    return (h && (h.object.userData.t as WalkTable | undefined)) || null;
  };

  const onElDown = (e: PointerEvent) => {
    dr = { x: e.clientX, y: e.clientY, m: 0 };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    el.style.cursor = 'grabbing';
  };
  const onElMove = (e: PointerEvent) => {
    const rect = glHost.getBoundingClientRect();
    S.mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    S.my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    if (dr) {
      const dx = e.clientX - dr.x;
      const dy = e.clientY - dr.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) dr.m = 1;
      if (!S.plan) {
        tg.yaw += dx * 0.004;
        tg.pitch = Math.max(-1.1, Math.min(1.1, tg.pitch + dy * 0.003));
      }
      dr.x = e.clientX;
      dr.y = e.clientY;
      tip.classList.remove('on');
      return;
    }
    const rawHit = hit(e);
    const t = rawHit && !rawHit.removed ? rawHit : null;
    tip.style.left = `${e.clientX - rect.left}px`;
    tip.style.top = `${e.clientY - rect.top}px`;
    if (t) {
      const tblName = t.z === 'bar' ? `Bar Spot ${t.id}` : `Table ${t.id}`;
      const isSeatTaken = lastSeat > 0 && t.bookedSeats.includes(lastSeat);
      const seatTxt = lastSeat
        ? isSeatTaken
          ? ` · Seat ${pad(lastSeat)} (Booked)`
          : ` · Seat ${pad(lastSeat)} (${S.sel === t && S.seats.includes(lastSeat) ? 'click to remove' : 'click to select'})`
        : '';
      tip.textContent = `${lastMC ? 'Menu card · ' : ''}${Zn[t.z].n} · ${tblName}${seatTxt} · ${
        {
          free: `${t.remainingCount}/${t.s} seats remaining`,
          booked: 'All seats booked',
          small: `Only ${t.remainingCount} left, need ${S.g}`,
          removed: 'Unavailable',
        }[st(t)]
      }`;
      tip.classList.add('on');
      el.style.cursor = st(t) === 'free' && !isSeatTaken ? 'pointer' : 'not-allowed';
    } else if (lastDish) {
      tip.textContent = seaside
        ? 'Live Charcoal BBQ & Tasting Menu · click to browse dishes & claim discount'
        : TH.deco === 'parlour'
          ? 'Gelato Showcase & Waffle Counter · click to browse scoops, waffles & claim discount'
          : bistro
            ? 'Open Kitchen & Wood-Fired Pizza Oven · click to view menu & pre-order'
            : 'Tasting Showcase · click to customize menu & claim discount';
      tip.classList.add('on');
      el.style.cursor = 'pointer';
    } else if (lastCab) {
      tip.textContent = 'Host & Order Cabin · click to confirm seats & voucher';
      tip.classList.add('on');
      el.style.cursor = 'pointer';
    } else if (lastBar) {
      tip.textContent = parlour
        ? 'Häagen-Dazs Ice Cream Area · click for scoops, pints, waffles & shakes'
        : bistro
          ? 'Coffee, Bar & Grab-and-Go Counter · click for espresso, cold brew & pastries'
          : `${restaurant.name} Drinks Bar · click for drinks`;
      tip.classList.add('on');
      el.style.cursor = 'pointer';
    } else {
      tip.classList.remove('on');
      el.style.cursor = S.ml ? 'default' : 'grab';
    }
  };
  const onElUp = (e: PointerEvent) => {
    el.style.cursor = 'grab';
    if (dr && !dr.m) {
      const rawHit = hit(e);
      const t = rawHit && !rawHit.removed ? rawHit : null;
      if (lastMC && t) openMenuCard(t);
      else if (lastDish) openMenu(S.sel ? 2 : 1);
      else if (t && st(t) === 'free') {
        if (lastSeat > 0 && t.bookedSeats.includes(lastSeat)) {
          dr = null;
          return;
        }
        if (S.sitting) stand();
        if (S.sel === t && lastSeat > 0) {
          if (S.seats.includes(lastSeat)) {
            if (S.seats.length > 1) S.seats = S.seats.filter((n) => n !== lastSeat);
          } else {
            S.seats = [...S.seats, lastSeat].sort((a, b) => a - b);
          }
          S.seat = lastSeat;
          if (S.seats.length > S.g) S.g = Math.min(t.remainingCount, S.seats.length);
        } else {
          S.sel = t;
          syncSeatsForTable(t, lastSeat > 0 && !t.bookedSeats.includes(lastSeat) ? lastSeat : t.remainingSeats[0]);
        }
        paint();
      } else if (!t && lastCab) openMenu(S.sel ? 3 : 1);
      else if (!t && lastBar) openBar();
      else if (!t && !S.intro && !S.sitting) {
        const p = new THREE.Vector3();
        const planes = S.lvl && !S.plan ? [5.32] : seaside ? [0.34, 0.14, 0] : [0];
        for (const py of planes) {
          FP.constant = -py;
          if (rc.ray.intersectPlane(FP, p) && Math.abs(gh(p.x, p.z) - py) < 0.25 && ok(p.x, p.z)) {
            if (S.plan) view(false);
            S.goto = { x: p.x, z: p.z };
            break;
          }
        }
      }
    }
    dr = null;
  };
  el.addEventListener('pointerdown', onElDown);
  el.addEventListener('pointermove', onElMove);
  el.addEventListener('pointerup', onElUp);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!document.body.contains(ov)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (veil.classList.contains('on')) {
      if (e.key === 'Escape') closeSheet();
      return;
    }
    const kk = e.key.toLowerCase();
    keys[kk] = 1;
    if (kk === 'e' && S.sel) openMenu(3);
    if (kk === 'f' && S.sel) {
      if (S.sitting) stand();
      else sit();
    }
    if (kk === 'o') openMenu(S.sel ? 2 : 1);
    if (kk === 'b') openBar();
    if (kk === 'm') view(!S.plan);
    if (kk === 'escape' && S.sitting) stand();
    if (e.key.startsWith('Arrow')) e.preventDefault();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    delete keys[e.key.toLowerCase()];
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  $$('.walk-mobile-dpad button', ov).forEach((btn) => {
    const dir = (btn as HTMLElement).dataset.dir;
    if (!dir) return;
    const press = (e: Event) => {
      e.preventDefault();
      if (S.intro && !S.go) {
        S.go = performance.now();
        introEl.classList.add('off');
      }
      keys[dir] = 1;
      btn.classList.add('active');
    };
    const release = (e: Event) => {
      e.preventDefault();
      delete keys[dir];
      btn.classList.remove('active');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('touchstart', press, { passive: false });
    btn.addEventListener('touchend', release, { passive: false });
  });

  const enter = () => {
    if (S.intro && !S.go) {
      S.go = performance.now();
      introEl.classList.add('off');
    }
  };
  $<HTMLButtonElement>('#walkEnter', ov)!.onclick = enter;
  const onWheel = () => enter();
  glHost.addEventListener('wheel', onWheel, { passive: true });

  const size = () => {
    const w = glHost.clientWidth;
    const h = glHost.clientHeight;
    if (!w || !h) return;
    R.setSize(w, h);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(glHost);
  size();

  const FP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const MV = new THREE.Vector3();
  const mk = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.1),
    new THREE.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false })
  );
  mk.visible = false;
  sc.add(mk);

  mood('sunset');
  paint();

  let last = performance.now();
  let rafId = 0;
  let disposed = false;

  const frame = (now: number) => {
    if (disposed || !document.body.contains(ov)) return;
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1e3);
    last = now;

    if (S.sitting && (keys.w || keys.a || keys.s || keys.d || keys.arrowup || keys.arrowdown)) stand();
    if (!S.plan && !S.intro && !S.sitting) {
      const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
      const s = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
      const sp = (keys.shift ? 3.8 : 2.1) * dt;
      if (keys.arrowleft) tg.yaw += 1.7 * dt;
      if (keys.arrowright) tg.yaw -= 1.7 * dt;
      if (S.goto) {
        if (f || s) S.goto = null;
        else {
          const gx = S.goto.x - tg.x;
          const gz = S.goto.z - tg.z;
          const d = Math.hypot(gx, gz);
          if (d < 0.15) S.goto = null;
          else {
            const m = Math.min(d, 3 * dt);
            if (ok(tg.x + (gx / d) * m, tg.z + (gz / d) * m)) {
              tg.x += (gx / d) * m;
              tg.z += (gz / d) * m;
            } else S.goto = null;
          }
        }
      }
      const dx = (-Math.sin(tg.yaw) * f + Math.cos(tg.yaw) * s) * sp;
      const dz = (-Math.cos(tg.yaw) * f - Math.sin(tg.yaw) * s) * sp;
      if (ok(tg.x + dx, tg.z + dz)) {
        tg.x += dx;
        tg.z += dz;
      } else if (ok(tg.x + dx, tg.z)) tg.x += dx;
      else if (ok(tg.x, tg.z + dz)) tg.z += dz;

      if (!S.lvl && S.hh > 5 && !RP.some((r) => rin(r, tg.x, tg.z))) S.lvl = 1;
      else if (S.lvl && RP.some((r) => rin(r, tg.x, tg.z) && rh(r, tg.x, tg.z) > 5)) S.lvl = 0;
      S.hh = gh(tg.x, tg.z);
      tg.y = (S.lvl ? 5.32 : S.hh) + 1.65;
    }

    if (S.go) {
      const t = Math.min(1, (now - S.go) / 5200);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      tg.x = 23.5 + (7.8 - 23.5) * e;
      tg.z = 2.6 * (1 - e);
      tg.yaw = Math.PI / 2 + 0.5 * e;
      tg.pitch = 0.03 * (1 - e);
      tg.y = 1.7 - 0.05 * e;
      if (t === 1) {
        S.go = 0;
        S.intro = false;
      }
    }

    // Subtle edge-turn mouse look when active
    if (S.ml && !S.plan && !S.intro && !S.go && !dr && S.mx !== undefined && S.my !== undefined && !veil.classList.contains('on')) {
      const ex = Math.abs(S.mx) - 0.82;
      const ey = Math.abs(S.my) - 0.85;
      if (ex > 0) tg.yaw -= (Math.sign(S.mx) * ex) / 0.18 * 1.4 * dt;
      if (ey > 0) tg.pitch = Math.max(-1.1, Math.min(1.1, tg.pitch - (Math.sign(S.my) * ey) / 0.15 * 0.9 * dt));
    }

    const k = 1 - Math.exp(-dt * (S.plan ? 4 : S.fly > now ? 3 : 14));
    (Object.keys(cs) as (keyof typeof cs)[]).forEach((a) => {
      cs[a] += (tg[a] - cs[a]) * k;
    });
    cam.position.set(cs.x, cs.y, cs.z);
    cam.rotation.set(cs.pitch, cs.yaw, 0);

    ceil.visible = !S.plan && !S.lvl;
    roof.visible = TH.roof && (S.plan ? Boolean(S.roofPlan) : true);

    const doorDist = Math.hypot(cs.x - 10.15, cs.z);
    doorO += ((doorDist < 4.6 && cs.y < 4 ? 1 : 0) - doorO) * (1 - Math.exp(-dt * 3));
    dl.forEach((g, i) => {
      g.position.z = (i ? 1 : -1) * (0.5 + doorO * 1.05);
    });

    const pulse = 1 + Math.sin(now / 300) * 0.05;
    TB.forEach((t) => {
      if (t.ring) t.ring.scale.setScalar((S.plan ? 1.55 : 1) * (S.sel === t ? 1.12 * pulse : 1));
      if (t.seatRings) {
        t.seatRings.forEach((sr, idx) => {
          if (!sr.visible) return;
          if (t === S.sel && S.seats.includes(idx + 1)) sr.scale.setScalar(pulse);
          else sr.scale.setScalar(1);
        });
      }
      if (t.card) {
        t.card.visible = !(veil.classList.contains('on') && S.grab === t);
        (t.card.material as THREE.MeshStandardMaterial).emissiveIntensity =
          t === S.sel ? 0.7 + Math.sin(now / 220) * 0.3 : 0.2;
      }
    });

    if (S.sel && !S.sitting) {
      const c = S.sel.chairs && S.sel.chairs[Math.min(S.seat || 1, S.sel.chairs.length) - 1];
      (c || S.sel.g!).getWorldPosition(MV);
      mk.visible = true;
      mk.position.set(MV.x, MV.y + (c ? 1.55 : 1.7) + Math.sin(now / 260) * 0.06, MV.z);
      mk.rotation.y = now / 400;
    } else mk.visible = false;

    if (S.plan) {
      const w = glHost.clientWidth;
      const h = glHost.clientHeight;
      ZO.forEach((zk, i) => {
        MV.set(ZP[zk][0], zk === 'roof' ? 5.8 : 0.4, ZP[zk][1]).project(cam);
        const visible = (zk === 'roof') === Boolean(S.roofPlan);
        chips[i].style.display = visible ? 'block' : 'none';
        chips[i].style.transform = `translate(${(MV.x * 0.5 + 0.5) * w}px,${(-MV.y * 0.5 + 0.5) * h}px) translate(-50%,-50%)`;
      });
    } else {
      chips.forEach((ch) => (ch.style.display = 'none'));
    }

    // Palm & grass breeze + shaders
    const sec = now / 1000;
    const gust = 1 + Math.sin(sec * 0.35) * 0.5;
    FR.forEach((o) => {
      o.f.rotation.x = o.rx + (Math.sin(sec * 1.5 + o.ph) * 0.07 + Math.sin(sec * 0.7 + o.a) * 0.05) * gust;
      o.f.rotation.z = Math.sin(sec * 1.1 + o.ph) * 0.06 * gust;
    });
    GR.forEach((o) => {
      o.m.rotation.x = Math.sin(sec * 1.8 + o.ph + o.m.position.x * 0.3) * 0.14 * gust;
    });
    PU.forEach((m) => {
      m.uniforms.t.value = sec;
      m.uniforms.lum.value = Math.max(0.45, 1.15 - cur.glow * 0.3);
      m.uniforms.gl.value = cur.glow / 1.9;
      m.uniforms.sky.value.copy(seaU.sky.value);
    });

    blend(dt);
    FX.forEach((fn) => fn(now, dt));
    R.render(sc, cam);
  };

  const onStorageSync = (e: StorageEvent) => {
    if (e.key === LS_KEY && e.newValue) {
      reloadState();
      paint();
    }
  };
  window.addEventListener('storage', onStorageSync);

  rafId = requestAnimationFrame(frame);

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    ro.disconnect();
    ov.removeEventListener('kb-branch-change', onBranchChange);
    el.removeEventListener('pointerdown', onElDown);
    el.removeEventListener('pointermove', onElMove);
    el.removeEventListener('pointerup', onElUp);
    R.domElement.removeEventListener('webglcontextlost', onContextLost);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('storage', onStorageSync);
    glHost.removeEventListener('wheel', onWheel);
    if (ac) {
      try {
        ac.close();
      } catch {
        // ignore
      }
      ac = null;
    }
    sc.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (mat) mat.dispose();
        });
      }
    });
    texturesToDispose.forEach((t) => t.dispose());
    try {
      R.forceContextLoss();
    } catch {
      // ignore
    }
    R.dispose();
    if (R.domElement.parentNode) R.domElement.parentNode.removeChild(R.domElement);
  };
}
