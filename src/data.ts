import type * as THREE from 'three';

export const LS_KEY = 'kb_state_v1';
export const LS_MINE = 'kb_mine_v1';
export const SS_ADMIN = 'kb_admin_session';
export const ADMIN_USER = 'admin';
export const ADMIN_PASS = 'sam1234567';

export const BANKS = [
  'HBL',
  'Meezan Bank',
  'Bank Alfalah',
  'UBL',
  'MCB',
  'Standard Chartered',
  'Faysal Bank',
  'Askari Bank',
  'Bank Al Habib',
  'Allied Bank',
] as const;

export const CATS = ['Cafe', 'Fine Dining', 'Fast Food', 'Dessert'] as const;

export const LOGO_STYLES: [string, string][] = [
  ['shield', 'Shield'],
  ['circle', 'Circle'],
  ['square', 'Block'],
  ['hex', 'Hexagon'],
];

export const TOKEN_DAYS = 14;

export interface Branch {
  id: string;
  name: string;
  address: string;
  open: string;
  close: string;
  phone: string;
  maps: string;
}

export interface PopularItem {
  name: string;
  price: number;
}

export interface BankDiscount {
  id: string;
  bank: string;
  pct: number;
  note: string;
  logo: string | null;
  logoStyle: string;
}

export interface Restaurant {
  id: string;
  name: string;
  category: string;
  cuisines: string[];
  cover: string;
  about: string;
  website: string;
  foodpanda: string;
  phone: string;
  avgBill: number;
  branches: Branch[];
  popular: PopularItem[];
  restDiscounts: BankDiscount[];
  sponsorDiscounts: BankDiscount[];
  createdAt?: number;
  submittedBy?: string;
}

export interface Deal {
  id: string;
  restId: string;
  branchId: string;
  mode: 'min' | 'exact';
  persons: number;
  title: string;
  pct: number;
  banks: string[];
  active: boolean;
}

export interface Review {
  id: string;
  restId: string;
  branchId: string;
  branchName: string;
  name: string;
  rating: number;
  title: string;
  body: string;
  visit: string;
  persons: number;
  bill: number;
  dish: string;
  createdAt: number;
}

export interface TokenMenuItem {
  name: string;
  qty: number;
  price: number;
}

export type WalkZoneKey = 'window' | 'dining' | 'lounge' | 'bar' | 'terrace' | 'cabana' | 'roof';
export type WalkSeatStatus = 'default' | 'available' | 'reserved' | 'removed';

export interface WalkSeatOverride {
  status: WalkSeatStatus;
  seats?: number;
  heldSeats?: number[];
  note?: string;
}

export interface WalkTableBlueprint {
  id: number;
  z: WalkZoneKey;
  x: number;
  zz: number;
  s: number;
  defaultFree: boolean;
  y?: number;
  baseY?: number;
}

export interface TokenRecord {
  id: string;
  code: string;
  restId: string;
  restName: string;
  branchId: string;
  branchName: string;
  persons: number;
  pct: number;
  bank: string;
  cardMask: string;
  name: string;
  dealId: string;
  dealTitle: string;
  issuedAt: number;
  expiresAt: number;
  status: 'active' | 'redeemed';
  seating?: string;
  menuItems?: TokenMenuItem[];
  subtotal?: number;
  discountedTotal?: number;
  source?: 'deals' | 'walk3d';
  tableId?: number;
  zone?: WalkZoneKey;
  seatNumbers?: number[];
  visitDate?: string;
  visitTime?: string;
  phone?: string;
  occasion?: string;
  note?: string;
}

export interface AppState {
  v: number;
  restaurants: Restaurant[];
  deals: Deal[];
  reviews: Review[];
  tokens: TokenRecord[];
  seatConfig?: Record<string, Record<string, WalkSeatOverride>>;
}

export interface WalkTheme {
  kind: 'garden' | 'street' | 'seaside';
  wall: string;
  wood: string;
  cane: string;
  vel: string;
  rust: string;
  brass: string;
  f1: string;
  f2: string;
  sign: string;
  signFg: string;
  roof: boolean;
  facade: 'brick' | 'glass' | 'arch' | 'pagoda' | 'timber' | '';
  deco: 'cafe' | 'industrial' | 'parlour' | 'desi' | 'lantern' | '';
  neon: string;
  lawn: string;
  ground: string;
  bld: string;
  leaf: string;
  viewLabel: string;
}

export type WalkMenuTuple = [string, number, string, number];
export type WalkMenuMap = Record<string, WalkMenuTuple[]>;

export const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document): T | null =>
  el.querySelector<T>(s);

export const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document): T[] => [
  ...el.querySelectorAll<T>(s),
];

export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c)
  );

export const uid = (): string =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

export const pad = (n: number | string): string => String(n).padStart(2, '0');

export const fmt = (n: number | string): string =>
  'PKR ' + Math.round(Number(n) || 0).toLocaleString('en-US');

export const clamp = (n: number, a: number, b: number): number => Math.min(b, Math.max(a, n));

export const joinList = (a: string[]): string =>
  a.length <= 1 ? a[0] || '' : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1];

export const initials = (n: string): string =>
  n
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase();

export const safeUrl = (u: unknown): string =>
  /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';

export const telHref = (p: unknown): string => 'tel:' + String(p || '').replace(/[^\d+]/g, '');

/* ---------- icons (inline SVG, no emoji) ---------- */
export const ICONS: Record<string, string> = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowUR: '<path d="M7 17 17 7M8 7h9v9"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  check: '<path d="M5 12.5 10 17.5 19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  bank: '<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  print: '<path d="M7 9V4h10v5M7 17H4v-6h16v6h-3M7 14h10v6H7z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  utensils: '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.5 1.5-3.5 4-3.5 8h3.5"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.2 7.5-8 9-4.8-1.5-8-4.5-8-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
  calendar: '<rect x="4" y="5" width="16" height="15"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  lock: '<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  reset: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  copy: '<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9h8M8 12h5"/>',
  grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  dish: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>',
  logout: '<path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  cube: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12 4 7.5"/>',
  waves: '<path d="M3 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
};

export const icon = (n: string, s = 20, c = ''): string =>
  `<svg class="ic ${c}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

export const stars = (r: number, cls = ''): string =>
  `<span class="stars ${cls}" style="--r:${clamp(r, 0, 5)}" role="img" aria-label="${(+r).toFixed(1)} out of 5 stars"></span>`;

export const markSVG = (s = 30): string =>
  `<svg width="${s}" height="${s}" viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="2" width="36" height="36" rx="7" fill="#e6b96e"/><circle cx="35" cy="5" r="7" fill="#170e09"/><path d="M13 10v20M13 20l11-10M16 18l9 12" stroke="#170e09" stroke-width="3.6" fill="none" stroke-linecap="round"/></svg>`;

/* ---------- bank logo ---------- */
const BANK_ABBR: Record<string, string> = {
  HBL: 'HBL',
  'Meezan Bank': 'MZN',
  'Bank Alfalah': 'BAF',
  UBL: 'UBL',
  MCB: 'MCB',
  'Standard Chartered': 'SC',
  'Faysal Bank': 'FB',
  'Askari Bank': 'AB',
  'Bank Al Habib': 'BAH',
  'Allied Bank': 'ABL',
};

const abbr = (n: string): string =>
  BANK_ABBR[n] ||
  (n
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 3)
    .toUpperCase() ||
    'BK');

export function defaultStyle(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return LOGO_STYLES[h % LOGO_STYLES.length][0];
}

export function bankLogo(b: { bank?: string; name?: string; logo?: string | null; logoStyle?: string }, size = 44): string {
  const st = `style="width:${size}px;height:${size}px"`;
  if (b.logo) return `<img class="blogo" ${st} src="${esc(b.logo)}" alt="${esc(b.bank || b.name)} logo">`;
  const name = b.bank || b.name || 'Bank';
  const a = abbr(name);
  const style = b.logoStyle || defaultStyle(name);
  const fs = a.length >= 3 ? 12 : 15;
  const shapes: Record<string, [string, string]> = {
    shield: ['<path d="M24 3 42 9v14c0 11-7.5 18-18 22C13.5 41 6 34 6 23V9z" fill="#4a2c1a" stroke="#e6b96e" stroke-width="2.2"/>', '#f6ecd9'],
    circle: ['<circle cx="24" cy="24" r="21" fill="#b9852f" stroke="#f6ecd9" stroke-width="2.2"/><circle cx="24" cy="24" r="16" fill="none" stroke="#170e09" stroke-width="1.5" stroke-dasharray="3 3"/>', '#170e09'],
    square: ['<rect x="3" y="3" width="42" height="42" rx="8" fill="#170e09" stroke="#e6b96e" stroke-width="2.2"/><path d="M3 34h42" stroke="#b9852f" stroke-width="2"/>', '#f6ecd9'],
    hex: ['<path d="M24 3l18 10.5v21L24 45 6 34.5v-21z" fill="#e6b96e" stroke="#170e09" stroke-width="2.2"/>', '#170e09'],
  };
  const [shape, col] = shapes[style] || shapes.shield;
  return `<svg class="blogo" ${st} viewBox="0 0 48 48" role="img" aria-label="${esc(name)} logo">${shape}<text x="24" y="${style === 'shield' ? 27 : 28}" text-anchor="middle" font-family="Plus Jakarta Sans,Arial,sans-serif" font-weight="700" font-size="${fs}" letter-spacing="-0.5" fill="${col}">${esc(a)}</text></svg>`;
}

/* ---------- dates / hours ---------- */
export const fmtVisit = (s: string): string => {
  const d = new Date(s);
  return isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
};
export const fmtDate = (ts: number): string =>
  new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDT = (ts: number): string =>
  new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
export const toMin = (t: string): number => {
  const [h, m] = (t || '0:0').split(':').map(Number);
  return h * 60 + (m || 0);
};
export const fmtTime = (t: string): string => {
  const [h, m] = (t || '0:0').split(':').map(Number);
  const ap = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${pad(m || 0)} ${ap}`;
};

export function nowKhi(): number {
  try {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const h = +(p.find((x) => x.type === 'hour')?.value || 0) % 24;
    const m = +(p.find((x) => x.type === 'minute')?.value || 0);
    return h * 60 + m;
  } catch {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }
}

export function isOpen(b: Branch): boolean {
  const o = toMin(b.open);
  const c = toMin(b.close);
  const n = nowKhi();
  if (o === c) return true;
  return o < c ? n >= o && n < c : n >= o || n < c;
}

export const hoursText = (b: Branch): string => `${fmtTime(b.open)} – ${fmtTime(b.close)}`;

export const localInput = (d = new Date()): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/* =====================================================================
   SEED DATA
   ===================================================================== */
export function seed(): AppState {
  const now = Date.now();
  const DAY = 864e5;
  const ago = (d: number, h: number, m: number) => {
    const t = new Date(now - d * DAY);
    t.setHours(h, m, 0, 0);
    return t;
  };
  const vis = (d: number, h: number, m: number) => localInput(ago(d, h, m));
  const bn = (bank: string, pct: number, note: string, logoStyle?: string): BankDiscount => ({
    id: uid(),
    bank,
    pct,
    note: note || '',
    logo: null,
    logoStyle: logoStyle || defaultStyle(bank),
  });

  const R: Record<string, Restaurant> = {
    hd: {
      id: 'r_haagen',
      name: 'Häagen-Dazs',
      category: 'Dessert',
      cuisines: ['Ice Cream', 'Desserts', 'Waffles'],
      cover: '/src/assets/images/haagen_dazs_parlour_1796222412343.jpg',
      about:
        'The iconic Belgian-chocolate-and-cream dessert lounge serving real-cream scoops, warm Belgian waffles, sundaes, fondue, and hand-packed pints in Karachi.',
      website: 'https://www.haagen-dazs.com',
      foodpanda: 'https://www.foodpanda.pk/',
      phone: '+92 21 3589 1100',
      avgBill: 2200,
      branches: [
        {
          id: 'b_hd1',
          name: 'DHA Phase 7',
          address: 'Khayaban-e-Shaheen, Phase 7 Commercial, DHA, Karachi',
          open: '12:00',
          close: '00:00',
          phone: '+92 21 3589 1100',
          maps: 'https://www.google.com/maps/search/?api=1&query=Haagen-Dazs+DHA+Phase+7+Karachi',
        },
        {
          id: 'b_hd2',
          name: 'Dolmen Mall Clifton',
          address: 'Ground Floor, Dolmen Mall, Marine Drive, Clifton, Karachi',
          open: '12:00',
          close: '00:00',
          phone: '+92 21 3537 4400',
          maps: 'https://www.google.com/maps/search/?api=1&query=Haagen-Dazs+Dolmen+Mall+Clifton+Karachi',
        },
      ],
      popular: [
        { name: 'Single Scoop (Cup / Cone)', price: 950 },
        { name: 'Double Scoop (Cup / Cone)', price: 1550 },
        { name: 'Belgian Waffle Stack', price: 1750 },
        { name: 'Classic Pint (473ml)', price: 2650 },
      ],
      restDiscounts: [bn('HBL', 15, 'Valid on dine-in, all days', 'shield'), bn('Meezan Bank', 10, 'Debit and credit cards', 'circle')],
      sponsorDiscounts: [bn('HBL', 10, 'Extra Karachi-Bites reward', 'shield'), bn('Bank Alfalah', 12, 'Extra on groups of 2+', 'square')],
    },
    xa: {
      id: 'r_xanders',
      name: "Xander's",
      category: 'Fine Dining',
      cuisines: ['Steakhouse', 'Continental', 'Grill'],
      cover: '/src/assets/images/xanders_steakhouse_1796222413421.jpg',
      about: 'Dry-aged cuts, smoke-kissed grills and a candle-lit dining room above Clifton. Book ahead on weekends.',
      website: 'https://www.xanders.pk',
      foodpanda: 'https://www.foodpanda.pk/',
      phone: '+92 21 3586 7700',
      avgBill: 4200,
      branches: [
        {
          id: 'b_xa1',
          name: 'Clifton',
          address: 'Block 4, Clifton, Karachi',
          open: '12:30',
          close: '00:30',
          phone: '+92 21 3586 7700',
          maps: 'https://www.google.com/maps/search/?api=1&query=Xanders+Clifton+Karachi',
        },
        {
          id: 'b_xa2',
          name: 'DHA Phase 6',
          address: 'Bukhari Commercial, Phase 6, DHA, Karachi',
          open: '13:00',
          close: '00:00',
          phone: '+92 21 3585 2200',
          maps: 'https://www.google.com/maps/search/?api=1&query=Xanders+DHA+Phase+6+Karachi',
        },
      ],
      popular: [
        { name: 'Smoked Ribeye Steak', price: 4950 },
        { name: 'Truffle Mushroom Risotto', price: 2450 },
        { name: 'Braised Lamb Shank', price: 3850 },
        { name: 'Burnt Basque Cheesecake', price: 1150 },
      ],
      restDiscounts: [bn('Meezan Bank', 20, 'Valid Monday to Thursday', 'circle'), bn('UBL', 15, 'Credit cards only', 'hex')],
      sponsorDiscounts: [bn('HBL', 15, 'Extra Karachi-Bites reward', 'shield'), bn('Bank Alfalah', 10, 'Extra on groups of 4+', 'square')],
    },
    ko: {
      id: 'r_kolachi',
      name: 'Kolachi Do Darya',
      category: 'Fine Dining',
      cuisines: ['BBQ', 'Pakistani', 'Seafood'],
      cover: '/src/assets/images/kolachi_do_darya_1796222412311.jpg',
      about: 'Charcoal grills, sea breeze and long family tables on stilts over the Arabian Sea. Come at sunset and stay for the tikka.',
      website: 'https://www.kolachi.com.pk',
      foodpanda: 'https://www.foodpanda.pk/',
      phone: '+92 21 3585 4400',
      avgBill: 2600,
      branches: [
        {
          id: 'b_ko1',
          name: 'Do Darya',
          address: 'Do Darya, Phase 8, DHA, Karachi',
          open: '17:00',
          close: '01:00',
          phone: '+92 21 3585 4400',
          maps: 'https://www.google.com/maps/search/?api=1&query=Kolachi+Do+Darya+Karachi',
        },
        {
          id: 'b_ko2',
          name: 'Clifton Seaview',
          address: 'Seaview Promenade, Clifton, Karachi',
          open: '17:30',
          close: '01:00',
          phone: '+92 21 3583 1900',
          maps: 'https://www.google.com/maps/search/?api=1&query=Kolachi+Seaview+Clifton+Karachi',
        },
      ],
      popular: [
        { name: 'Tandoori Prawns', price: 3200 },
        { name: 'Chicken Malai Boti', price: 1450 },
        { name: 'Mutton Karahi (Full)', price: 4200 },
        { name: 'Fish Tikka', price: 2100 },
      ],
      restDiscounts: [bn('Bank Alfalah', 20, 'Valid on dinner, all days', 'square'), bn('Standard Chartered', 10, 'Credit cards', 'hex')],
      sponsorDiscounts: [bn('Meezan Bank', 15, 'Extra Karachi-Bites reward', 'circle'), bn('HBL', 10, 'Extra for tables of 3+', 'shield')],
    },
    es: {
      id: 'r_espresso',
      name: 'Espresso Shahbaz',
      category: 'Cafe',
      cuisines: ['Specialty Coffee', 'Brunch', 'Bakery'],
      cover: '/src/assets/images/espresso_shahbaz_1796222413285.jpg',
      about: 'Single-origin pours, buttery croissants and a pressed-concrete room that fills with laptops by noon and friends by midnight.',
      website: 'https://www.espressocafe.pk',
      foodpanda: 'https://www.foodpanda.pk/',
      phone: '+92 21 3584 0099',
      avgBill: 1500,
      branches: [
        {
          id: 'b_es1',
          name: 'DHA Phase 6',
          address: 'Shahbaz Commercial, Phase 6, DHA, Karachi',
          open: '08:00',
          close: '01:00',
          phone: '+92 21 3584 0099',
          maps: 'https://www.google.com/maps/search/?api=1&query=Espresso+Shahbaz+Commercial+DHA+Karachi',
        },
        {
          id: 'b_es2',
          name: 'Bahadurabad',
          address: 'Bahadurabad Chowrangi, Karachi',
          open: '09:00',
          close: '00:00',
          phone: '+92 21 3411 7788',
          maps: 'https://www.google.com/maps/search/?api=1&query=Espresso+Cafe+Bahadurabad+Karachi',
        },
      ],
      popular: [
        { name: 'Flat White', price: 620 },
        { name: 'Pistachio Croissant', price: 780 },
        { name: 'Smash Burger', price: 1350 },
        { name: 'Tiramisu Jar', price: 890 },
      ],
      restDiscounts: [bn('HBL', 15, 'Valid before 6 PM', 'shield'), bn('UBL', 10, 'All cards', 'hex')],
      sponsorDiscounts: [bn('Meezan Bank', 12, 'Extra Karachi-Bites reward', 'circle'), bn('Bank Alfalah', 10, 'Extra on groups of 2+', 'square')],
    },
  };

  const restaurants = [R.hd, R.xa, R.ko, R.es];
  const deal = (
    restId: string,
    branchId: string,
    mode: 'min' | 'exact',
    persons: number,
    title: string,
    pct: number,
    banks: string[]
  ): Deal => ({ id: uid(), restId, branchId, mode, persons, title, pct, banks, active: true });

  const deals: Deal[] = [
    deal('r_haagen', 'b_hd1', 'min', 4, 'DHA Phase 7 Family Table', 35, ['HBL']),
    deal('r_haagen', 'all', 'min', 2, 'Sweet Pair Offer', 15, ['HBL', 'Meezan Bank', 'Bank Alfalah']),
    deal('r_xanders', 'all', 'min', 4, 'Dinner Party Deal', 25, ['Meezan Bank', 'Bank Alfalah']),
    deal('r_xanders', 'all', 'min', 6, 'Grand Table Deal', 30, ['HBL']),
    deal('r_xanders', 'b_xa1', 'min', 2, 'Clifton Date Night', 12, ['HBL', 'UBL']),
    deal('r_kolachi', 'all', 'min', 3, 'Sea Breeze Group Deal', 20, ['Bank Alfalah', 'HBL']),
    deal('r_kolachi', 'all', 'min', 8, 'Long Table Deal', 30, ['Meezan Bank', 'HBL']),
    deal('r_espresso', 'all', 'min', 2, 'Coffee Catch-up', 15, ['HBL', 'UBL', 'Meezan Bank']),
    deal('r_espresso', 'all', 'min', 5, 'Brunch Squad Deal', 25, ['Bank Alfalah', 'HBL']),
  ];

  const rev = (
    restId: string,
    branchId: string,
    branchName: string,
    name: string,
    rating: number,
    title: string,
    body: string,
    vd: number,
    vh: number,
    vm: number,
    persons: number,
    bill: number,
    dish: string,
    posted: number
  ): Review => ({
    id: uid(),
    restId,
    branchId,
    branchName,
    name,
    rating,
    title,
    body,
    visit: vis(vd, vh, vm),
    persons,
    bill,
    dish,
    createdAt: now - posted * DAY + Math.floor(Math.random() * 36e5),
  });

  const reviews: Review[] = [
    rev(
      'r_haagen',
      'b_hd1',
      'DHA Phase 7',
      'Ayesha Rehman',
      5,
      'The only place I trust for after-dinner dessert',
      'Calm, spotless and the staff remembered our order from the last visit. The chocolate was dense and cold in the best possible way. Parking on the side lane was easy after 9.',
      9,
      21,
      40,
      4,
      7400,
      'Belgian Chocolate Pint',
      8
    ),
    rev(
      'r_haagen',
      'b_hd2',
      'Dolmen Mall Clifton',
      'Hamza Qureshi',
      4,
      'Great scoops, slightly long queue',
      'We went on a Saturday and waited fifteen minutes, but the waffle sundae more than made up for it. Pricey but you do taste the difference.',
      5,
      20,
      15,
      3,
      5200,
      'Waffle Sundae',
      5
    ),
    rev(
      'r_haagen',
      'b_hd1',
      'DHA Phase 7',
      'Sana Farooqui',
      5,
      'Used the HBL group offer and saved a lot',
      'Four of us, one big order, 35 percent off with the token from Karachi-Bites. Cashier scanned it without any fuss.',
      2,
      22,
      5,
      4,
      6100,
      'Salted Caramel Cone',
      2
    ),
    rev(
      'r_xanders',
      'b_xa1',
      'Clifton',
      'Bilal Ahmed Khan',
      5,
      'Ribeye cooked exactly medium',
      'Anniversary dinner. The ribeye arrived with a proper crust and the service was warm without hovering. Book the window table.',
      12,
      20,
      30,
      2,
      10400,
      'Smoked Ribeye Steak',
      11
    ),
    rev(
      'r_xanders',
      'b_xa2',
      'DHA Phase 6',
      'Mariam Siddiqui',
      4,
      'Elegant, but go hungry',
      'Portions are generous. The risotto was creamy and the truffle was real. Dessert menu could use two more options.',
      7,
      19,
      45,
      5,
      22800,
      'Truffle Mushroom Risotto',
      6
    ),
    rev(
      'r_xanders',
      'b_xa1',
      'Clifton',
      'Omar Lakhani',
      4,
      'A proper steakhouse for Karachi',
      'Loud on Friday night, but the kitchen kept up. Shank falls off the bone. Meezan discount applied smoothly.',
      3,
      21,
      10,
      6,
      26500,
      'Braised Lamb Shank',
      3
    ),
    rev(
      'r_kolachi',
      'b_ko1',
      'Do Darya',
      'Zainab Hussain',
      5,
      'Sunset, sea and the best malai boti',
      'Reached around 6 PM and got a table right at the railing. Malai boti was tender and the naan came hot in waves. Worth every rupee.',
      6,
      18,
      20,
      6,
      15800,
      'Chicken Malai Boti',
      5
    ),
    rev(
      'r_kolachi',
      'b_ko1',
      'Do Darya',
      'Faisal Memon',
      4,
      'Family favourite, expect a crowd',
      'We have eaten here for years. Weekend nights get busy so reserve. Prawns were the star again.',
      10,
      20,
      50,
      8,
      22400,
      'Tandoori Prawns',
      9
    ),
    rev(
      'r_kolachi',
      'b_ko2',
      'Clifton Seaview',
      'Hira Baig',
      4,
      'Fish tikka with a view',
      'Smaller branch but quieter. Fish tikka arrived smoky and juicy. Staff were fast with refills.',
      4,
      19,
      10,
      3,
      7900,
      'Fish Tikka',
      4
    ),
    rev(
      'r_espresso',
      'b_es1',
      'DHA Phase 6',
      'Daniyal Shaikh',
      5,
      'My Monday office away from office',
      'Flat white is consistently good, wifi is reliable and the pistachio croissant sells out by noon, so come early.',
      1,
      11,
      20,
      1,
      1400,
      'Pistachio Croissant',
      1
    ),
    rev(
      'r_espresso',
      'b_es2',
      'Bahadurabad',
      'Rabia Ansari',
      4,
      'Cosy, a little tight on weekends',
      'Friendly baristas and a very good tiramisu jar. Seating fills quickly after 8 PM.',
      8,
      20,
      45,
      4,
      6200,
      'Tiramisu Jar',
      7
    ),
    rev(
      'r_espresso',
      'b_es1',
      'DHA Phase 6',
      'Taha Jafri',
      5,
      'Brunch squad approved',
      'Five of us, long table by the glass wall. The smash burger and flat whites made the morning. Alfalah deal brought the bill down nicely.',
      14,
      11,
      50,
      5,
      7800,
      'Smash Burger',
      13
    ),
  ];

  const tok = (
    code: string,
    rest: Restaurant,
    b: Branch,
    persons: number,
    pct: number,
    bank: string,
    name: string,
    mask: string,
    d: number,
    dealRef: Deal
  ): TokenRecord => ({
    id: uid(),
    code,
    restId: rest.id,
    restName: rest.name,
    branchId: b.id,
    branchName: b.name,
    persons,
    pct,
    bank,
    cardMask: mask,
    name,
    dealId: dealRef.id,
    dealTitle: dealRef.title,
    issuedAt: now - d * DAY,
    expiresAt: now - d * DAY + TOKEN_DAYS * DAY,
    status: 'active',
  });

  const tokens: TokenRecord[] = [
    tok('KB-7H2K-9QXA', R.hd, R.hd.branches[0], 4, 35, 'HBL', 'Sana Farooqui', '•••• 4821', 2, deals[0]),
    tok('KB-M4TZ-3WPD', R.es, R.es.branches[0], 5, 25, 'Bank Alfalah', 'Taha Jafri', 'First 6: 421337', 14, deals[8]),
  ];
  tokens[1].status = 'redeemed';

  return { v: 1, restaurants, deals, reviews, tokens, seatConfig: {} };
}

/* ---------- persistence ---------- */
const IMAGE_MIGRATIONS: Record<string, string> = {
  '/images/haagen.jpg': '/src/assets/images/haagen_dazs_parlour_1796222412343.jpg',
  '/images/xanders.jpg': '/src/assets/images/xanders_steakhouse_1796222413421.jpg',
  '/images/kolachi.jpg': '/src/assets/images/kolachi_do_darya_1796222412311.jpg',
  '/images/espresso.jpg': '/src/assets/images/espresso_shahbaz_1796222413285.jpg',
};

export function load(): AppState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const o = JSON.parse(raw) as AppState;
      if (o && o.v === 1 && Array.isArray(o.restaurants)) {
        let migrated = false;
        o.restaurants.forEach((r) => {
          if (IMAGE_MIGRATIONS[r.cover]) {
            r.cover = IMAGE_MIGRATIONS[r.cover];
            migrated = true;
          }
        });
        if (!o.seatConfig || typeof o.seatConfig !== 'object') {
          o.seatConfig = {};
          migrated = true;
        }
        if (migrated) {
          try {
            localStorage.setItem(LS_KEY, JSON.stringify(o));
          } catch {
            // ignore quota issues on migration
          }
        }
        return o;
      }
    }
  } catch {
    // fallback to seed
  }
  const s = seed();
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch {
    // ignore storage restriction
  }
  return s;
}

export let S: AppState = load();

export function setState(next: AppState): void {
  S = next;
}

export function reloadState(): void {
  S = load();
}

export function save(onError?: (msg: string) => void): boolean {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(S));
    return true;
  } catch {
    if (onError) onError('Storage is full. Try a smaller image.');
    return false;
  }
}

export const getMine = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(LS_MINE) || '[]') || [];
  } catch {
    return [];
  }
};

export const setMine = (a: string[]): void => {
  try {
    localStorage.setItem(LS_MINE, JSON.stringify(a));
  } catch {
    // ignore
  }
};

/* ---------- selectors ---------- */
export const RS = (id: string): Restaurant | undefined => S.restaurants.find((r) => r.id === id);

export const reviewsOf = (id: string): Review[] =>
  S.reviews.filter((r) => r.restId === id).sort((a, b) => b.createdAt - a.createdAt);

export function ratingOf(id: string): { avg: number; count: number } {
  const rv = S.reviews.filter((r) => r.restId === id);
  if (!rv.length) return { avg: 0, count: 0 };
  return { avg: rv.reduce((s, r) => s + r.rating, 0) / rv.length, count: rv.length };
}

export const allDiscs = (r: Restaurant): BankDiscount[] => [...r.restDiscounts, ...r.sponsorDiscounts];

export const dealsOf = (id: string): Deal[] => S.deals.filter((d) => d.restId === id && d.active);

export function bestPct(r: Restaurant): number {
  return Math.max(0, ...allDiscs(r).map((d) => d.pct), ...dealsOf(r.id).map((d) => d.pct));
}

export const maxBy = (a: BankDiscount[]): BankDiscount | null =>
  a.reduce<BankDiscount | null>((m, x) => (!m || x.pct > m.pct ? x : m), null);

export const allAreas = (): string[] =>
  [...new Set(S.restaurants.flatMap((r) => r.branches.map((b) => b.name)))].sort();

export function allBankNames(): string[] {
  const s = new Set<string>();
  S.restaurants.forEach((r) => allDiscs(r).forEach((d) => s.add(d.bank)));
  S.deals.forEach((d) => d.banks.forEach((b) => s.add(b)));
  return [...s].sort();
}

export function bankMeta(name: string): { bank: string; logo?: string | null; logoStyle?: string } {
  for (const r of S.restaurants) {
    const d = allDiscs(r).find((x) => x.bank === name);
    if (d) return d;
  }
  return { bank: name };
}

export const branchLabel = (rv: Review): string => {
  const r = RS(rv.restId);
  const b = r && r.branches.find((x) => x.id === rv.branchId);
  return b ? b.name : rv.branchName || '—';
};

export function matchDeals(restId: string, branchId: string, n: number): Deal[] {
  return S.deals
    .filter(
      (d) =>
        d.active &&
        d.restId === restId &&
        (d.branchId === 'all' || d.branchId === branchId) &&
        (d.mode === 'exact' ? n === d.persons : n >= d.persons)
    )
    .sort((a, b) => b.pct - a.pct);
}

export function dealSentence(d: Deal, n: number): string {
  const b = d.banks.length ? joinList(d.banks) : 'any';
  return `${n}-Person Group Deal: ${d.pct}% Off on all items via ${b} ${d.banks.length > 1 ? 'cards' : 'Bank Card'}`;
}

export const tokenStatus = (t: TokenRecord): { label: string; ok: boolean } =>
  t.status === 'redeemed'
    ? { label: 'Redeemed', ok: false }
    : Date.now() > t.expiresAt
      ? { label: 'Expired', ok: false }
      : { label: 'Valid', ok: true };

export function makeCode(): string {
  const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c: string;
  do {
    const r = new Uint8Array(8);
    crypto.getRandomValues(r);
    const s = [...r].map((x) => A[x % A.length]).join('');
    c = `KB-${s.slice(0, 4)}-${s.slice(4)}`;
  } while (S.tokens.some((t) => t.code === c));
  return c;
}

export function barcodeBars(code: string, n = 48): { bars: [number, number][]; total: number } {
  let h = 2166136261;
  for (const ch of code) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  h = h || 1;
  const rnd = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
  const bars: [number, number][] = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    const w = 1 + Math.floor(rnd() * 3);
    if (i % 2 === 0) bars.push([x, w]);
    x += w;
  }
  return { bars, total: x };
}

export const barcodeSVG = (code: string, color = '#170e09'): string => {
  const { bars, total } = barcodeBars(code);
  return `<svg class="bc" viewBox="0 0 ${total} 10" preserveAspectRatio="none" aria-hidden="true">${bars
    .map(([x, w]) => `<rect x="${x}" width="${w}" height="10" fill="${color}"/>`)
    .join('')}</svg>`;
};

/* ---------- 3D theme & menu builders per restaurant ---------- */
export const THEMES3D: Record<string, WalkTheme> = {
  r_kolachi: {
    kind: 'seaside',
    wall: '#c98a52',
    wood: '#4a2a18',
    cane: '#c99b5e',
    vel: '#1f5a3a',
    rust: '#9c3b24',
    brass: '#d9a84a',
    f1: '#ead3ad',
    f2: '#8a4a2a',
    sign: '#1f5a3a',
    signFg: '#f3d9a0',
    facade: 'arch',
    roof: true,
    deco: 'desi',
    neon: '#ffd06a',
    lawn: '#4c7036',
    ground: '#a08868',
    bld: '#9a8470',
    leaf: '#3f7a34',
    viewLabel: 'Sea-Side Deck · Arabian Sea',
  },
  r_xanders: {
    kind: 'street',
    wall: '#ebe0cf',
    wood: '#7a4f2f',
    cane: '#c9a674',
    vel: '#365846',
    rust: '#8f4f32',
    brass: '#c99b4a',
    f1: '#f0e7d8',
    f2: '#cbbba4',
    sign: '#1c1d1f',
    signFg: '#f5dec0',
    facade: 'brick',
    roof: true,
    deco: 'industrial',
    neon: '#ffad5c',
    lawn: '#48733d',
    ground: '#7d7870',
    bld: '#8a8076',
    leaf: '#3d743a',
    viewLabel: 'Contemporary Bistro & Café',
  },
  r_haagen: {
    kind: 'garden',
    wall: '#f6ede2',
    wood: '#4a291b',
    cane: '#e8d7be',
    vel: '#5c1a2d',
    rust: '#7c2940',
    brass: '#d9b062',
    f1: '#faf3e8',
    f2: '#e7d2d6',
    sign: '#541628',
    signFg: '#f7e6c4',
    facade: 'glass',
    roof: false,
    deco: 'parlour',
    neon: '#ff9fc4',
    lawn: '#5f8b49',
    ground: '#c9c3b8',
    bld: '#a99fa6',
    leaf: '#4f8a4a',
    viewLabel: 'Dessert Lounge & Creamery',
  },
  r_espresso: {
    kind: 'street',
    wall: '#c9a77c',
    wood: '#3b2415',
    cane: '#a07a4c',
    vel: '#6b3f26',
    rust: '#8a5a3a',
    brass: '#d9a85a',
    f1: '#e9d9bd',
    f2: '#7a5334',
    sign: '#2b1a10',
    signFg: '#e6b96e',
    facade: 'timber',
    roof: false,
    deco: 'cafe',
    neon: '#ffc46b',
    lawn: '#4f7a3a',
    ground: '#7e7366',
    bld: '#8a7c70',
    leaf: '#4a7a3a',
    viewLabel: 'Shahbaz Coffee Roastery',
  },
};

export function theme3d(r: Restaurant): WalkTheme {
  if (THEMES3D[r.id]) return THEMES3D[r.id];
  const h = (r.name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const c = (s: number, l: number) => `hsl(${h},${s}%,${l}%)`;
  const i = h % 4;
  return {
    kind: i % 2 ? 'garden' : 'street',
    facade: (['brick', 'glass', 'arch', 'pagoda'] as const)[i],
    deco: (['industrial', 'parlour', 'desi', 'lantern'] as const)[i],
    roof: i % 2 === 0,
    neon: `hsl(${h},90%,70%)`,
    wall: c(30, 70),
    wood: c(35, 22),
    cane: c(32, 62),
    vel: c(35, 35),
    rust: c(45, 40),
    brass: '#d4a24a',
    sign: c(50, 25),
    signFg: '#f6ecd9',
    f1: c(20, 85),
    f2: c(25, 30),
    lawn: '#4f7a3a',
    ground: '#8a8780',
    bld: '#8a7f78',
    leaf: '#2f6b2f',
    viewLabel: 'Custom Dining Hall',
  };
}

export function menu3d(r: Restaurant): WalkMenuMap {
  const pop =
    r.popular && r.popular.length
      ? r.popular
      : [{ name: 'Chef special', price: Math.round((+r.avgBill || 1500) * 0.7) }];
  if (r.id === 'r_kolachi') {
    return {
      'BBQ & Charcoal': [
        ...pop.map((p): [string, number, string, number] => [p.name, +p.price || 0, 'Do Darya signature', 0]),
        ['Chicken Malai Boti', 1480, 'Cream-marinated boneless cubes over charcoal embers', 0],
        ['Beef Seekh Kabab', 1290, 'Hand-minced spiced skewers off the live sigri', 0],
        ['Mutton Chops', 2150, 'Charcoal-seared lamb chops with roasted cumin', 0],
      ],
      'Karahi & Handi': [
        ['Peshawari Mutton Karahi (Full)', 4250, 'Wok-seared in tomato, black pepper & green chilli', 0],
        ['Kolachi Special Makhani Handi', 2450, 'Silky butter-cream chicken served in copper handi', 0],
        ['Whole Balochi Sajji', 2890, 'Slow-roasted with spiced rice & tamarind chutney', 0],
      ],
      'Seafood & Sides': [
        ['Tandoori Masala Pomfret', 2650, 'Whole Arabian Sea pomfret charred in clay tandoor', 0],
        ['Crispy Finger Fish', 1750, 'With house tartar sauce & coastal lemon', 1],
        ['Roghni & Garlic Naan Basket', 420, 'Fresh from the hot clay tandoor', 1],
        ['Fresh Mint Raita & Salad', 350, 'Chilled yoghurt & seasonal greens', 1],
      ],
      'Drinks & Desserts': [
        ['Do Darya Mint Margarita', 490, 'Crushed ice, fresh mint & lime', 1],
        ['Peshawari Matka Kulfi', 480, 'Pistachio saffron kulfi in clay pot', 1],
        ['Gulab Jamun Duo', 390, 'Warm syrup-soaked milk dumplings', 1],
        ['Kashmiri Pink Chai', 290, 'Slow-brewed with crushed pistachios', 1],
      ],
    };
  }
  if (r.id === 'r_haagen') {
    return {
      'Scoops & Cones': [
        ['Single Scoop Cup', 950, 'Belgian Chocolate, Vanilla, Strawberry, Salted Caramel, Macadamia, Mango or Cookies & Cream', 0],
        ['Single Scoop Waffle Cone', 1090, 'Fresh crisp butter waffle cone with your choice of classic flavour', 0],
        ['Double Scoop Cup / Cone', 1550, 'Two generous scoops of signature real-cream flavours', 0],
        ['Triple Scoop Trio', 2100, 'Three classic scoops served in a cup or freshly rolled waffle cone', 0],
        ['Kids Mini Scoop', 690, 'Single child-sized scoop in cup or crisp wafer cone', 1],
      ],
      'Sundaes & Fondue': [
        ['Belgian Waffle Stack', 1750, 'Warm crisp waffles, two scoops, hot Belgian chocolate fudge & cream', 0],
        ['Crunch Parfait Sundae', 1650, 'Salted Caramel & Vanilla scoops, almond brittle, hot caramel & chantilly', 0],
        ['Brownie À La Mode', 1550, 'Warm dark chocolate brownie crowned with Vanilla Bean & hot fudge', 0],
        ['Flower Blossom Sundae', 1850, 'Four mini scoops in a crisp waffle tulip bowl with berries & drizzle', 0],
        ['Chocolate Fondue Sharing (2–4)', 3950, '12 mini scoops, brownie bites, waffle pieces, fresh fruit & warm chocolate dip', 0],
      ],
      'Pints & Take-Home': [
        ['Mini Cup (100ml)', 780, 'Chilled single-serve Belgian Chocolate, Vanilla, Strawberry or Salted Caramel', 1],
        ['Classic Pint (473ml)', 2650, 'Full 473ml pint tub in any signature Häagen-Dazs flavour', 0],
        ['Signature Ice Cream Cake', 5800, 'Layered Belgian chocolate & vanilla ice cream celebration cake', 0],
      ],
      'Shakes & Café Drinks': [
        ['Hand-Spun Milkshake', 1150, 'Thick creamery shake spun from two full scoops of your chosen flavour', 1],
        ['Salted Caramel Affogato', 990, 'Hot double espresso poured over Vanilla Bean scoop & caramel drizzle', 1],
        ['Belgian Hot Chocolate', 850, 'Steamed milk whisked with melted dark Belgian chocolate', 1],
        ['Caffè Latte', 690, 'Steamed micro-foam & freshly pulled single-origin espresso', 1],
        ['Double Espresso', 520, 'Rich freshly pulled double ristretto shot', 1],
      ],
      'Cones & Toppings': [
        ['Chocolate-Dipped Cone Upgrade', 240, 'Crisp waffle cone dipped in Belgian dark chocolate & crushed nuts', 1],
        ['Warm Belgian Fudge Pour', 280, 'Side carafe of molten Belgian dark chocolate', 1],
        ['Fresh Strawberries & Cream', 320, 'Sliced seasonal berries & lightly whipped chantilly', 1],
        ['Roasted Hazelnut Praline', 240, 'Caramelized crushed Piedmont hazelnuts', 1],
      ],
    };
  }
  if (r.id === 'r_xanders') {
    return {
      'Wood-Fired Pizza & Pasta': [
        ['Margherita Sourdough Pizza', 2250, 'San Marzano tomato, buffalo mozzarella & fresh basil', 0],
        ['Pepperoni & Hot Honey Pizza', 2650, 'Crisp wood-fired sourdough, beef pepperoni & chili honey', 0],
        ['Truffle Mushroom Risotto', 2450, 'Carnaroli rice, roasted wild mushrooms & parmesan crisp', 0],
        ['Creamy Pesto Penne', 1980, 'House basil pesto, sun-dried tomatoes & charred chicken', 0],
      ],
      'Grill, Steaks & Mains': [
        ['Smoked Ribeye Steak', 4950, '280g prime cut, herb butter, potato gratin & jus', 0],
        ['Braised Lamb Shank', 3850, 'Slow-braised in rosemary reduction over buttery mash', 0],
        ['Grilled Harissa Chicken', 2150, 'Char-grilled breast, herb rice & charred seasonal greens', 0],
        ["Xander's Club Brioche", 1790, 'Triple-decker roast chicken, smoked turkey & hand-cut fries', 1],
      ],
      'Salads & Small Plates': [
        ['Crispy Calamari & Aioli', 1450, 'Lightly dusted rings with charred lemon & garlic dip', 1],
        ['Burrata & Heirloom Salad', 1850, 'Wild rocket, toasted pine nuts & aged balsamic glaze', 1],
        ['Truffle Parmesan Fries', 950, 'Hand-cut crispy fries tossed in herb & parmesan dust', 1],
      ],
      'Coffee & Desserts': [
        ['Burnt Basque Cheesecake', 1150, 'Caramelized crust, molten center & berry compote', 1],
        ['Warm Chocolate Skillet Cookie', 1050, 'Belgian cocoa cookie with vanilla bean ice cream', 1],
        ['Iced Spanish Latte', 790, 'Double espresso over chilled milk & sweet cream', 1],
        ['Peach & Mint Iced Tea', 580, 'House-brewed tea muddled with peach & garden mint', 1],
      ],
    };
  }
  return {
    Signature: pop.map((p) => [p.name, +p.price || 0, `${r.category} favourite`, 0]),
    Sides: [
      ['Fries', 390, 'Crisp and salted', 1],
      ['Garlic naan', 150, 'Fresh and hot', 1],
      ['Green salad', 320, 'Seasonal', 1],
    ],
    Desserts: [
      ['Gulab jamun', 350, 'Warm, two pieces', 1],
      ['Kheer', 320, 'Slow-cooked rice pudding', 1],
      ['Brownie', 420, 'With vanilla ice cream', 1],
    ],
    Drinks: [
      ['Fresh lime soda', 250, 'Chilled', 1],
      ['Mint lemonade', 300, 'House made', 1],
      ['Doodh patti chai', 180, 'Karachi-style', 1],
      ['Mineral water', 120, '500ml', 1],
    ],
  };
}

export function isSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const ren = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      return /SwiftShader|llvmpipe|Software/i.test(ren);
    }
  } catch {
    // ignore
  }
  return false;
}

export interface WalkDiscountQuote {
  pct: number;
  label: string;
  bank: string;
  dealId: string;
  dealTitle: string;
}

export function getWalkVoucherQuote(
  restId: string,
  branchId: string,
  persons: number,
  hasMenu: boolean,
  preferredBank = 'Website Booking'
): WalkDiscountQuote {
  const matched = matchDeals(restId, branchId, persons);
  const topDeal = matched[0];
  const baseWebPct = hasMenu ? 20 : 15;
  if (topDeal && (preferredBank === 'Website Booking' || topDeal.banks.includes(preferredBank) || topDeal.banks.length === 0)) {
    const boostedPct = Math.min(40, Math.max(topDeal.pct + (hasMenu ? 5 : 0), baseWebPct));
    return {
      pct: boostedPct,
      label: hasMenu
        ? `${topDeal.title} + Website Pre-Order Bonus`
        : `${topDeal.title} · Website Confirmation`,
      bank: preferredBank === 'Website Booking' ? topDeal.banks[0] || 'Website Exclusive' : preferredBank,
      dealId: topDeal.id,
      dealTitle: topDeal.title,
    };
  }
  return {
    pct: baseWebPct,
    label: hasMenu ? 'Website Seat & Menu Confirmation' : 'Website Table Confirmation',
    bank: preferredBank,
    dealId: hasMenu ? 'web_seat_menu' : 'web_seat_only',
    dealTitle: hasMenu ? 'Website Seat & Menu Voucher' : 'Website Seating Voucher',
  };
}

/* ---------- Walk-3D Shared Blueprint & Seat/Voucher Sync Helpers ---------- */
export function walkZoneLabel(r: Restaurant, z: WalkZoneKey): string {
  const th = theme3d(r);
  const seaside = th.kind === 'seaside';
  const parlour = th.deco === 'parlour';
  const bistro = r.id === 'r_xanders';
  switch (z) {
    case 'window':
      return seaside ? 'Sea-View Windows' : bistro ? 'Sunny Window Bistro' : 'Window Tables';
    case 'dining':
      return bistro ? 'Bistro & Communal Hall' : 'Dining Room';
    case 'lounge':
      return bistro ? 'Cognac Banquettes' : 'Banquette Lounge';
    case 'bar':
      return parlour ? 'Ice Cream Counter Seats' : bistro ? 'Coffee & Bar Counter Seats' : 'Bar Counter Seats';
    case 'terrace':
      return seaside ? 'Sea-Side Deck' : 'Garden Terrace';
    case 'cabana':
      return seaside ? 'Do Darya Pier Cabanas' : 'Garden Pavilion';
    case 'roof':
      return 'Rooftop Lounge';
  }
}

export function getWalkTableBlueprint(r: Restaurant): WalkTableBlueprint[] {
  const th = theme3d(r);
  const seaside = th.kind === 'seaside';
  const bistro = r.id === 'r_xanders';
  const list: WalkTableBlueprint[] = [];
  let tId = 21;
  const add = (z: WalkZoneKey, x: number, zz: number, s: number, defaultFree: boolean, y?: number, baseY = 0) =>
    list.push({ id: tId++, z, x, zz, s, defaultFree, y, baseY });

  [-12.25, -8.75, -5.25, -1.75, 1.75, 5.25].forEach((x, i) =>
    add('window', x, 5.2, 2 + (i % 2) * 2, [0, 3, 4].includes(i))
  );

  if (seaside) {
    [
      [-13.8, 1.8, 4, false],
      [-9.2, 0.3, 8, true],
      [-4.6, 1.8, 4, true],
      [-1.4, -0.6, 6, true],
      [2.6, 1.8, 4, false],
      [5.8, 0.2, 4, true],
      [-13.8, -1.5, 2, true],
      [-4.6, -1.6, 4, false],
      [2.6, -1.6, 2, true],
    ].forEach(([x, zz, s, f]) => add('dining', x as number, zz as number, s as number, f as boolean));
  } else if (bistro) {
    [
      [-6.8, 0.4, 8, true],
      [1.8, 1.6, 6, true],
      [-12.2, 1.8, 4, false],
      [-12.2, -1.6, 4, true],
      [-1.8, -1.6, 4, true],
      [4.8, -1.2, 4, false],
      [-7.2, -2.0, 2, true],
      [-2.0, 2.0, 2, false],
      [5.0, 2.2, 2, true],
    ].forEach(([x, zz, s, f]) => add('dining', x as number, zz as number, s as number, f as boolean));
  } else {
    [1.8, -1.5].forEach((z, row) =>
      [-13.75, -11, -8.25, -5.5, -2.75, 0, 2.75, 5.5].forEach((x, i) =>
        add('dining', x, z, (i + row) % 3 ? 4 : 2, (row ? [1, 4, 7] : [2, 6]).includes(i))
      )
    );
  }

  if (th.deco === 'parlour') {
    [-16.2, -12.8].forEach((x, i) => add('lounge', x, -5.1, 4, i === 0));
  } else if (bistro) {
    [-15.8, -13.1, -10.4].forEach((x, i) => add('lounge', x, -5.2, 4, i !== 1));
  } else {
    [-16, -13.5, -11].forEach((x, i) => add('lounge', x, -5.2, 4, i !== 1));
  }

  (bistro ? [-3.8, -1.4, 1.0, 3.4] : [-3.9, -1.3, 1.3, 3.9]).forEach((x, idx) =>
    add('bar', x, -4.55, 2, idx !== 2)
  );

  if (seaside) {
    [
      [-9.6, 19.6, 4, true],
      [-5.6, 19.6, 6, true],
      [-2.0, 19.6, 2, false],
      [2.0, 19.6, 4, true],
      [5.6, 19.6, 6, true],
      [9.6, 19.6, 2, true],
    ].forEach(([x, zz, s, f]) => add('terrace', x as number, zz as number, s as number, f as boolean, undefined, 0.34));
    add('cabana', -6.8, 27.6, 8, true, undefined, 0.14);
    add('cabana', 6.8, 27.6, 6, true, undefined, 0.14);
  } else {
    [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].forEach((x, i) =>
      add('terrace', x, 10.2, i % 2 ? 4 : 2, i === 1 || i === 4)
    );
    [-5.5, 5.5].forEach((x) => add('cabana', x, 22, 6, true));
  }

  if (th.roof) {
    [-14, -11, -8, -5, -2, 1, 4, 7].forEach((x, i) =>
      add('roof', x, 3.8, i % 2 ? 4 : 2, [1, 2, 5, 6].includes(i), 1)
    );
    [
      [-12, -3],
      [-9, -3],
      [-6, -3],
      [5.5, -2.4],
      [8.4, -2.4],
    ].forEach((p, i) => add('roof', p[0], p[1], i % 2 ? 2 : 4, [0, 3].includes(i), 1));
  }

  return list;
}

export function getSeatOverride(restId: string, tableId: number): WalkSeatOverride | undefined {
  return S.seatConfig?.[restId]?.[String(tableId)];
}

export function setSeatOverride(restId: string, tableId: number, patch: Partial<WalkSeatOverride> | null): void {
  if (!S.seatConfig) S.seatConfig = {};
  if (!S.seatConfig[restId]) S.seatConfig[restId] = {};
  const key = String(tableId);
  if (!patch) {
    delete S.seatConfig[restId][key];
    return;
  }
  const cur = S.seatConfig[restId][key] || { status: 'default' as WalkSeatStatus };
  const next: WalkSeatOverride = { ...cur, ...patch };
  if (next.heldSeats) {
    next.heldSeats = [...new Set(next.heldSeats)].filter((n) => n >= 1).sort((a, b) => a - b);
    if (!next.heldSeats.length) delete next.heldSeats;
  }
  if (next.status === 'default' && !next.seats && !next.note && !next.heldSeats?.length) {
    delete S.seatConfig[restId][key];
  } else {
    S.seatConfig[restId][key] = next;
  }
}

export function getTableBookings(restId: string, tableId: number): TokenRecord[] {
  return S.tokens
    .filter((t) => t.restId === restId && t.tableId === tableId)
    .sort((a, b) => b.issuedAt - a.issuedAt);
}

export interface EffectiveWalkTableState {
  bp: WalkTableBlueprint;
  override?: WalkSeatOverride;
  bookings: TokenRecord[];
  activeBooking?: TokenRecord;
  seats: number;
  userBookedSeats: number[];
  adminHeldSeats: number[];
  bookedSeats: number[];
  remainingSeats: number[];
  remainingCount: number;
  removed: boolean;
  isBooked: boolean;
  isAvailable: boolean;
  stateKind: 'available' | 'partial' | 'booked_user' | 'reserved_admin' | 'removed';
}

export function getEffectiveWalkTable(r: Restaurant, bp: WalkTableBlueprint): EffectiveWalkTableState {
  const override = getSeatOverride(r.id, bp.id);
  const bookings = getTableBookings(r.id, bp.id);
  const activeBooking = bookings[0];
  const seats = override?.seats && override.seats >= 1 ? override.seats : bp.s;
  const removed = override?.status === 'removed';

  const userSet = new Set<number>();
  bookings.forEach((tok) => {
    if (tok.seatNumbers && tok.seatNumbers.length) {
      tok.seatNumbers.forEach((n) => {
        if (n >= 1 && n <= seats) userSet.add(n);
      });
    } else {
      const cnt = Math.min(seats, Math.max(1, tok.persons || seats));
      for (let i = 1; i <= cnt; i++) userSet.add(i);
    }
  });

  const adminSet = new Set<number>();
  if (override?.heldSeats?.length) {
    override.heldSeats.forEach((n) => {
      if (n >= 1 && n <= seats) adminSet.add(n);
    });
  }
  if (override?.status === 'reserved' || (override?.status !== 'available' && !bp.defaultFree && !bookings.length && !override?.heldSeats)) {
    for (let i = 1; i <= seats; i++) adminSet.add(i);
  }

  const allBookedSet = new Set<number>([...userSet, ...adminSet]);
  const userBookedSeats = [...userSet].sort((a, b) => a - b);
  const adminHeldSeats = [...adminSet].filter((n) => !userSet.has(n)).sort((a, b) => a - b);
  const bookedSeats = [...allBookedSet].sort((a, b) => a - b);
  const remainingSeats = Array.from({ length: seats }, (_, i) => i + 1).filter((n) => !allBookedSet.has(n));
  const remainingCount = removed ? 0 : remainingSeats.length;

  let stateKind: EffectiveWalkTableState['stateKind'];
  if (removed) {
    stateKind = 'removed';
  } else if (remainingCount === 0) {
    stateKind = bookings.length ? 'booked_user' : 'reserved_admin';
  } else if (bookedSeats.length > 0) {
    stateKind = 'partial';
  } else {
    stateKind = 'available';
  }

  return {
    bp,
    override,
    bookings,
    activeBooking,
    seats,
    userBookedSeats,
    adminHeldSeats,
    bookedSeats,
    remainingSeats,
    remainingCount,
    removed,
    isBooked: !removed && remainingCount === 0,
    isAvailable: !removed && remainingCount > 0,
    stateKind,
  };
}

export function releaseTableBooking(restId: string, tableId: number, revokeVouchers = false): void {
  if (revokeVouchers) {
    S.tokens = S.tokens.filter((t) => !(t.restId === restId && t.tableId === tableId));
  } else {
    S.tokens.forEach((t) => {
      if (t.restId === restId && t.tableId === tableId) {
        delete t.tableId;
        delete t.seatNumbers;
      }
    });
  }
  setSeatOverride(restId, tableId, { status: 'available', heldSeats: [] });
}

export function releaseBookingSeats(tokenId: string): TokenRecord | undefined {
  const tok = S.tokens.find((t) => t.id === tokenId);
  if (!tok) return undefined;
  const rid = tok.restId;
  const tid = tok.tableId;
  delete tok.tableId;
  delete tok.zone;
  delete tok.seatNumbers;
  if (tid) {
    const r = RS(rid);
    const bp = r ? getWalkTableBlueprint(r).find((x) => x.id === tid) : undefined;
    if (bp && !bp.defaultFree) {
      setSeatOverride(rid, tid, { status: 'available' });
    }
  }
  return tok;
}

export function toggleAdminSeatHold(
  r: Restaurant,
  bp: WalkTableBlueprint,
  seatNum: number
): { action: 'released_user' | 'freed_admin' | 'held_admin'; modifiedTokens: TokenRecord[] } {
  const eff = getEffectiveWalkTable(r, bp);
  const modifiedTokens: TokenRecord[] = [];

  if (eff.userBookedSeats.includes(seatNum)) {
    // Admin removes this user-booked seat from active bookings
    eff.bookings.forEach((tok) => {
      const seatsForTok =
        tok.seatNumbers && tok.seatNumbers.length
          ? [...tok.seatNumbers]
          : Array.from({ length: Math.min(eff.seats, Math.max(1, tok.persons || eff.seats)) }, (_, i) => i + 1);
      if (seatsForTok.includes(seatNum)) {
        const nextSeats = seatsForTok.filter((n) => n !== seatNum);
        if (nextSeats.length) {
          tok.seatNumbers = nextSeats;
          tok.persons = nextSeats.length;
          tok.seating = `${walkZoneLabel(r, bp.z)} · ${bp.z === 'bar' ? `Bar Spot ${bp.id}` : `Table ${bp.id}`} · ${nextSeats
            .map((n) => `Seat ${pad(n)}`)
            .join(', ')}`;
        } else {
          delete tok.tableId;
          delete tok.zone;
          delete tok.seatNumbers;
        }
        modifiedTokens.push(tok);
      }
    });
    const nextHeld = eff.adminHeldSeats.filter((n) => n !== seatNum);
    setSeatOverride(r.id, bp.id, {
      status: bp.defaultFree || nextHeld.length ? 'default' : 'available',
      heldSeats: nextHeld,
    });
    return { action: 'released_user', modifiedTokens };
  }

  if (eff.adminHeldSeats.includes(seatNum)) {
    const nextHeld = eff.adminHeldSeats.filter((n) => n !== seatNum);
    setSeatOverride(r.id, bp.id, {
      status: !bp.defaultFree && nextHeld.length === 0 ? 'available' : 'default',
      heldSeats: nextHeld,
    });
    return { action: 'freed_admin', modifiedTokens };
  }

  // Otherwise mark this free seat as Held/Booked by Admin
  const nextHeld = [...eff.adminHeldSeats, seatNum];
  setSeatOverride(r.id, bp.id, {
    status: 'default',
    heldSeats: nextHeld,
  });
  return { action: 'held_admin', modifiedTokens };
}

function rr(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number): void {
  x.beginPath();
  x.moveTo(l + r, t);
  x.arcTo(l + w, t, l + w, t + h, r);
  x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r);
  x.arcTo(l, t, l + w, t, r);
  x.closePath();
}

export async function drawTokenCanvas(t: TokenRecord): Promise<HTMLCanvasElement> {
  try {
    await Promise.all([
      document.fonts.load('700 40px "Cormorant Garamond"'),
      document.fonts.load('700 24px "Plus Jakarta Sans"'),
      document.fonts.load('500 20px "Plus Jakarta Sans"'),
      document.fonts.load('400 20px "Plus Jakarta Sans"'),
    ]);
  } catch {
    // fallback fonts available
  }
  const W = 1200;
  const H = 560;
  const SX = 870;
  const K = 2;
  const FONT = '"Plus Jakarta Sans","Helvetica Neue",Arial,sans-serif';
  const SERIF = '"Cormorant Garamond",Georgia,serif';
  const c = document.createElement('canvas');
  c.width = W * K;
  c.height = H * K;
  const x = c.getContext('2d')!;
  x.scale(K, K);

  const txt = (
    s: string,
    px: number,
    py: number,
    size: number,
    w: number | string,
    col: string,
    al: CanvasTextAlign = 'left',
    sp = 0,
    family = FONT
  ) => {
    x.font = `${w} ${size}px ${family}`;
    x.fillStyle = col;
    x.textAlign = al;
    x.textBaseline = 'alphabetic';
    if ('letterSpacing' in x) (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = sp + 'px';
    x.fillText(s, px, py);
    if ('letterSpacing' in x) (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  };

  const st = tokenStatus(t);
  x.save();
  rr(x, 0, 0, W, H, 34);
  x.clip();

  let g = x.createLinearGradient(0, 0, SX, H);
  g.addColorStop(0, '#170e09');
  g.addColorStop(0.62, '#4a2c1a');
  g.addColorStop(1, '#b9852f');
  x.fillStyle = g;
  x.fillRect(0, 0, SX, H);

  g = x.createLinearGradient(SX, 0, W, H);
  g.addColorStop(0, '#f6ecd9');
  g.addColorStop(1, '#e2bb78');
  x.fillStyle = g;
  x.fillRect(SX, 0, W - SX, H);

  x.strokeStyle = 'rgba(226,187,120,.16)';
  x.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    x.beginPath();
    x.arc(80, 540, 110 + i * 62, 0, Math.PI * 2);
    x.stroke();
  }
  x.setLineDash([12, 10]);
  x.strokeStyle = '#170e09';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(SX, 44);
  x.lineTo(SX, H - 44);
  x.stroke();
  x.setLineDash([]);

  x.lineWidth = 8;
  x.strokeStyle = '#170e09';
  rr(x, 0, 0, W, H, 34);
  x.stroke();

  x.globalCompositeOperation = 'destination-out';
  x.beginPath();
  x.arc(SX, 0, 28, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.arc(SX, H, 28, 0, Math.PI * 2);
  x.fill();
  x.globalCompositeOperation = 'source-over';
  x.restore();

  // Brand mark
  x.fillStyle = '#e6b96e';
  x.fillRect(64, 52, 40, 40);
  x.fillStyle = '#170e09';
  x.beginPath();
  x.arc(104, 52, 12, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#170e09';
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(78, 60);
  x.lineTo(78, 86);
  x.moveTo(78, 73);
  x.lineTo(92, 59);
  x.moveTo(82, 71);
  x.lineTo(94, 86);
  x.stroke();

  txt('Karachi', 118, 82, 26, 700, '#f6ecd9', 'left', -1);
  x.font = `700 26px ${FONT}`;
  const kw = x.measureText('Karachi').width;
  txt('-Bites', 118 + kw, 82, 26, 700, '#e2bb78', 'left', -1);
  txt(t.source === 'walk3d' ? 'CONFIRMED ORDER VOUCHER' : 'DEAL ACCESS TOKEN', SX - 56, 76, 15, 500, '#e2bb78', 'right', 3);

  // Restaurant
  txt('RESTAURANT', 64, 154, 14, 500, '#e2bb78', 'left', 4);
  let fs = 72;
  while (fs > 34) {
    x.font = `700 ${fs}px ${SERIF}`;
    if (x.measureText(t.restName).width <= SX - 128) break;
    fs -= 3;
  }
  txt(t.restName, 64, 154 + fs + 6, fs, 700, '#f6ecd9', 'left', -1, SERIF);
  txt(t.branchName + (t.seating ? '  ·  ' + t.seating : ''), 64, 154 + fs + 46, 22, 500, '#e2bb78');
  if (t.menuItems && t.menuItems.length) {
    const summary = t.menuItems.map((m) => `${m.qty}× ${m.name}`).join(', ');
    const clip = summary.length > 68 ? summary.slice(0, 65) + '…' : summary;
    txt(`Pre-order: ${clip}${t.discountedTotal ? `  (${fmt(t.discountedTotal)} after ${t.pct}% off)` : ''}`, 64, 154 + fs + 78, 17, 500, '#f6ecd9');
  }

  // Details
  const det: [string, string][] = [
    ['GROUP SIZE', `${t.persons} ${t.persons === 1 ? 'person' : 'persons'}`],
    ['DISCOUNT SOURCE', t.bank],
    ['CONFIRMATION', t.cardMask],
    ['ISSUED', fmtDT(t.issuedAt)],
    ['VALID UNTIL', fmtDate(t.expiresAt)],
    ['VOUCHER HOLDER', t.name],
  ];
  det.forEach((d, i) => {
    const cx = 64 + (i % 3) * 262;
    const cy = i < 3 ? 382 : 454;
    txt(d[0], cx, cy, 13, 500, '#e2bb78', 'left', 3);
    const v = d[1];
    let sz = 23;
    x.font = `700 ${sz}px ${FONT}`;
    while (x.measureText(v).width > 238 && sz > 14) {
      sz -= 1;
      x.font = `700 ${sz}px ${FONT}`;
    }
    txt(v, cx, cy + 29, sz, 700, '#f6ecd9');
  });

  // Status line
  x.fillStyle = st.ok ? '#e6b96e' : 'transparent';
  x.strokeStyle = '#f6ecd9';
  x.lineWidth = 2;
  if (st.ok) {
    x.fillRect(64, 504, 112, 30);
  } else {
    x.strokeRect(65, 505, 110, 28);
  }
  txt(st.label.toUpperCase(), 120, 525, 14, 700, st.ok ? '#170e09' : '#f6ecd9', 'center', 2);
  txt(
    st.ok
      ? 'Present this confirmed voucher at the host desk to claim your discount.'
      : 'This voucher can no longer be redeemed.',
    190,
    525,
    16,
    400,
    '#e2bb78'
  );

  // Stub
  const cx = (SX + W) / 2;
  txt('VOUCHER DISCOUNT', cx, 112, 14, 500, '#4a2c1a', 'center', 3);
  txt(t.pct + '%', cx, 238, 136, 700, '#170e09', 'center', -4, SERIF);
  txt('OFF YOUR BILL', cx, 276, 15, 500, '#4a2c1a', 'center', 4);

  const { bars, total } = barcodeBars(t.code);
  const bw = 250;
  const bx2 = cx - bw / 2;
  const u = bw / total;
  x.fillStyle = '#170e09';
  bars.forEach(([bx3, w]) => x.fillRect(bx2 + bx3 * u, 310, Math.max(1, w * u), 84));
  x.fillStyle = '#170e09';
  x.fillRect(cx - W * 0.1, 420, W * 0.2, 46);
  txt(t.code, cx, 452, 24, 700, '#f6ecd9', 'center', 2);
  txt('VOUCHER CODE', cx, 496, 13, 500, '#4a2c1a', 'center', 4);
  return c;
}

