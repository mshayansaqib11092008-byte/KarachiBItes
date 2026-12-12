import './index.css';
import {
  clearAllCloudData,
  deleteDealFromCloud,
  deleteRestaurantFromCloud,
  deleteReviewFromCloud,
  deleteSeatConfigFromCloud,
  deleteTokenFromCloud,
  listenToCloudData,
  syncDealToCloud,
  syncRestaurantToCloud,
  syncReviewToCloud,
  syncSeatConfigToCloud,
  syncTokenToCloud,
} from './firebase';
import {
  $,
  $$,
  ADMIN_PASS,
  ADMIN_USER,
  BANKS,
  CATS,
  LOGO_STYLES,
  LS_KEY,
  RS,
  S,
  SS_ADMIN,
  TOKEN_DAYS,
  allAreas,
  allBankNames,
  allDiscs,
  bankLogo,
  bankMeta,
  barcodeBars,
  bestPct,
  branchLabel,
  clamp,
  dealSentence,
  dealsOf,
  drawTokenCanvas,
  esc,
  fmt,
  fmtDT,
  fmtDate,
  fmtVisit,
  getEffectiveWalkTable,
  getMine,
  getWalkTableBlueprint,
  hoursText,
  icon,
  initials,
  isOpen,
  localInput,
  makeCode,
  markSVG,
  matchDeals,
  maxBy,
  pad,
  ratingOf,
  releaseBookingSeats,
  releaseTableBooking,
  reloadState,
  reviewsOf,
  safeUrl,
  save as saveState,
  seed,
  setMine,
  setSeatOverride,
  setState,
  stars,
  telHref,
  toggleAdminSeatHold,
  tokenStatus,
  uid,
  walkZoneLabel,
  type BankDiscount,
  type Branch,
  type Deal,
  type Restaurant,
  type Review,
  type TokenRecord,
  type WalkSeatStatus,
  type WalkZoneKey,
} from './data';
import { focusHeroRestaurant, initHero3D, stopHero3D } from './hero3d';
import { initDealCoin3D, stopDealCoin3D, updateDealCoin3D } from './deal3d';
import { walkClose, walkOpen } from './walk3d';

document.documentElement.classList.add('js');

type ActionHandler = (t: HTMLElement, args: string[], e: Event) => void;
type BindHandler = (el: HTMLElement, e: Event) => void;
type FormHandler = (form: HTMLFormElement) => void;

const ACTIONS: Record<string, ActionHandler> = {};
const BIND: Record<string, BindHandler> = {};
const CHANGE: Record<string, BindHandler> = {};
const FORMS: Record<string, FormHandler> = {};

const field = (form: HTMLFormElement, name: string): HTMLInputElement =>
  form.elements.namedItem(name) as HTMLInputElement;

const selectField = (form: HTMLFormElement, name: string): HTMLSelectElement =>
  form.elements.namedItem(name) as HTMLSelectElement;

const textareaField = (form: HTMLFormElement, name: string): HTMLTextAreaElement =>
  form.elements.namedItem(name) as HTMLTextAreaElement;

/* =====================================================================
   UI INFRASTRUCTURE — toast, modal, scroll lock, helpers
   ===================================================================== */
function toast(msg: string, type: 'ok' | 'err' = 'ok'): void {
  const root = $('#toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${icon(type === 'err' ? 'close' : 'check', 18)}<span>${esc(msg)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 320);
  }, 3200);
}

const save = (): boolean => saveState((msg) => toast(msg, 'err'));

function lockScroll(): void {
  const n = Number(document.body.dataset.scrollLocks || '0') + 1;
  document.body.dataset.scrollLocks = String(n);
  document.body.style.overflow = 'hidden';
}

function unlockScroll(): void {
  const n = Math.max(0, Number(document.body.dataset.scrollLocks || '0') - 1);
  document.body.dataset.scrollLocks = String(n);
  if (n === 0) {
    document.body.style.overflow = '';
  }
}

const modals: HTMLElement[] = [];

function openModal(opts: {
  title: string;
  eyebrow?: string;
  body: string;
  wide?: boolean;
  onMount?: (el: HTMLElement) => void;
}): HTMLElement {
  const { title, eyebrow, body, wide, onMount } = opts;
  const root = $('#modal-root');
  const el = document.createElement('div');
  el.className = 'modal-wrap';
  el.innerHTML = `<div class="modal-backdrop" data-close-modal></div><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="modal-head"><div>${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h3>${esc(title)}</h3></div><button class="icon-btn" data-close-modal aria-label="Close dialog">${icon('close')}</button></header><div class="modal-body">${body}</div></div>`;
  root?.appendChild(el);
  modals.push(el);
  lockScroll();
  requestAnimationFrame(() => {
    el.classList.add('open');
    const f = $<HTMLElement>('input:not([type=hidden]):not([type=file]),select,textarea', el);
    if (f && matchMedia('(hover:hover)').matches) f.focus({ preventScroll: true });
  });
  if (onMount) onMount(el);
  return el;
}

function closeModal(el?: HTMLElement | null): void {
  const target = el || modals[modals.length - 1];
  if (!target) return;
  const i = modals.indexOf(target);
  if (i < 0) return;
  modals.splice(i, 1);
  target.classList.remove('open');
  setTimeout(() => {
    target.remove();
    unlockScroll();
  }, 230);
}

function confirmDialog(msg: string, okLabel = 'Delete'): Promise<boolean> {
  return new Promise((res) => {
    const m = openModal({
      title: 'Please confirm',
      body: `<p style="font-size:1.1rem;margin-bottom:.5rem">${esc(msg)}</p><div class="modal-foot"><button class="btn" data-c="0">Cancel</button><button class="btn btn-dark" data-c="1">${esc(okLabel)}</button></div>`,
    });
    let done = false;
    const fin = (v: boolean) => {
      if (done) return;
      done = true;
      closeModal(m);
      res(v);
    };
    m.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      const b = target?.closest<HTMLElement>('[data-c]');
      if (b) fin(b.dataset.c === '1');
      else if (target?.closest('[data-close-modal]')) fin(false);
    });
  });
}

function fieldErr(el: Element | null, msg: string): void {
  if (!el) return;
  const f = el.closest('.field');
  if (!f) return;
  el.classList.add('err');
  f.classList.add('has-err');
  let m = $('.errmsg', f);
  if (!m) {
    m = document.createElement('span');
    m.className = 'errmsg';
    f.appendChild(m);
  }
  m.textContent = msg;
}

function clearErrs(root: ParentNode): void {
  $$('.err', root).forEach((e) => e.classList.remove('err'));
  $$('.has-err', root).forEach((e) => e.classList.remove('has-err'));
}

function readImage(file: File, maxDim: number, type: string, q?: number): Promise<string> {
  return new Promise((res, rej) => {
    if (!file || !file.type.startsWith('image/')) return rej(new Error('Not an image'));
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('Read error'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error('Image load error'));
      im.onload = () => {
        const k = Math.min(1, maxDim / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        const x = c.getContext('2d');
        if (!x) return rej(new Error('Canvas context unavailable'));
        if (type === 'image/jpeg') {
          x.fillStyle = '#170e09';
          x.fillRect(0, 0, c.width, c.height);
        }
        x.drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL(type, q));
      };
      im.src = String(fr.result || '');
    };
    fr.readAsDataURL(file);
  });
}

function countTo(el: HTMLElement, to: number, dur = 420): void {
  const from = +(el.dataset.v || 0);
  el.dataset.v = String(to);
  if (from === to || matchMedia('(prefers-reduced-motion:reduce)').matches) {
    el.textContent = fmt(to);
    return;
  }
  const t0 = performance.now();
  const step = (t: number) => {
    const k = clamp((t - t0) / dur, 0, 1);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* =====================================================================
   ROUTER + EVENT PLUMBING
   ===================================================================== */
interface UIState {
  f: { q: string; area: string; cat: string; bank: string; sort: string };
  est: { n: number };
  deal: { restId: string; branchId: string; persons: number; pick: string | null; tokenId: string | null };
}

const UI: UIState = {
  f: { q: '', area: 'all', cat: 'all', bank: 'all', sort: 'featured' },
  est: { n: 2 },
  deal: { restId: '', branchId: '', persons: 4, pick: null, tokenId: null },
};

document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement | null;
  if (!target) return;
  const t = target.closest<HTMLElement>('[data-act]');
  if (t && t.dataset.act) {
    const [a, ...args] = t.dataset.act.split(':');
    if (ACTIONS[a]) {
      if (t.tagName === 'A' && t.dataset.act.startsWith('walk3d')) e.preventDefault();
      ACTIONS[a](t, args, e);
    }
  }
  const c = target.closest<HTMLElement>('[data-close-modal]');
  if (c) {
    const w = c.closest<HTMLElement>('.modal-wrap');
    if (w && !w.dataset.locked) closeModal(w);
  }
});

document.addEventListener('input', (e) => {
  const target = e.target as HTMLElement | null;
  const b = target?.dataset?.bind;
  if (b && BIND[b] && target) BIND[b](target, e);
});

document.addEventListener('change', (e) => {
  const target = e.target as HTMLElement | null;
  const b = target?.dataset?.change;
  if (b && CHANGE[b] && target) CHANGE[b](target, e);
});

document.addEventListener('submit', (e) => {
  const form = e.target as HTMLFormElement | null;
  const k = form?.dataset?.form;
  if (k && FORMS[k] && form) {
    e.preventDefault();
    FORMS[k](form);
  }
});

document.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement | null;
  if (e.key === 'Enter' && target?.classList.contains('rcard') && target.dataset.act?.startsWith('openRest:')) {
    e.preventDefault();
    const id = target.dataset.act.split(':')[1];
    location.hash = '#/r/' + id;
  }
});

interface PageDef {
  title: (arg: string) => string;
  render: (arg: string) => string;
  mount?: (arg: string) => void;
}

const PAGES: Record<string, PageDef> = {};
let navId = 0;
let io: IntersectionObserver | null = null;

const parseRoute = (): { name: string; arg: string } => {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, arg] = h.split('/');
  return { name: name || '', arg: arg ? decodeURIComponent(arg) : '' };
};

function observeReveals(): void {
  const els = $$('.rv:not(.in)');
  if (!('IntersectionObserver' in window)) {
    els.forEach((e) => e.classList.add('in'));
    return;
  }
  io =
    io ||
    new IntersectionObserver(
      (es) =>
        es.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            io?.unobserve(en.target);
          }
        }),
      { threshold: 0.06, rootMargin: '0px 0px -4% 0px' }
    );
  els.forEach((e) => io?.observe(e));
}

function route(instant = false): void {
  const { name, arg } = parseRoute();
  const pg = PAGES[name] || PAGES[''];
  const app = $('#app');
  if (!app || !pg) return;
  const id = ++navId;
  $$<HTMLElement>('[data-nav]').forEach((a) =>
    a.classList.toggle('active', a.dataset.nav === (name === 'r' ? '' : PAGES[name] ? name : ''))
  );
  $('#nav')?.classList.remove('open');
  $('#burger')?.setAttribute('aria-expanded', 'false');

  const go = () => {
    stopHero3D();
    stopDealCoin3D();
    const y = window.scrollY;
    app.innerHTML = pg.render(arg);
    app.classList.remove('leaving');
    if (!instant) {
      window.scrollTo(0, 0);
      app.classList.add('entering');
      setTimeout(() => app.classList.remove('entering'), 650);
    } else {
      window.scrollTo(0, y);
    }
    document.title = (pg.title ? pg.title(arg) + ' — ' : '') + 'Karachi-Bites';
    if (pg.mount) pg.mount(arg);
    observeReveals();
  };

  if (instant || !app.innerHTML.trim()) {
    go();
    return;
  }
  app.classList.add('leaving');
  setTimeout(() => {
    if (id === navId) go();
  }, 160);
}

ACTIONS.go = (_t, [h]) => {
  location.hash = h === 'explore' ? '#/' : '#/' + h;
};

ACTIONS.scroll = (_t, [id]) => {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

ACTIONS.navtoggle = () => {
  const n = $('#nav');
  if (!n) return;
  const o = n.classList.toggle('open');
  $('#burger')?.setAttribute('aria-expanded', String(o));
};

ACTIONS.openRest = (_t, [id]) => {
  location.hash = '#/r/' + id;
};

ACTIONS.publicAddRest = () => {
  openRestForm('');
};

ACTIONS.heroFocus = (_t, [id]) => {
  focusHeroRestaurant(id);
};

ACTIONS.walk3d = (_t, [id]) => {
  walkOpen(id, (info) => {
    const r = RS(info.rid);
    UI.deal = {
      restId: info.rid,
      branchId: info.bid || r?.branches[0]?.id || '',
      persons: clamp(info.n, 1, 50),
      pick: null,
      tokenId: info.tokenId || null,
    };
    walkClose();
    if (location.hash === '#/deals') route(true);
    else location.hash = '#/deals';
  });
};

ACTIONS.walk3dStop = (t, [id], e) => {
  e.stopPropagation();
  ACTIONS.walk3d(t, [id], e);
};

window.addEventListener('hashchange', () => route());

/* ---- 3D card tilt + glare + hero parallax (mouse devices) ---- */
let tiltEl: HTMLElement | null = null;
let rafTilt = 0;

document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cx = e.clientX;
  const cy = e.clientY;
  const tg = e.target as HTMLElement | null;
  cancelAnimationFrame(rafTilt);
  rafTilt = requestAnimationFrame(() => {
    const card = tg?.closest<HTMLElement>('.rcard') || null;
    if (tiltEl && tiltEl !== card) {
      tiltEl.classList.remove('tilting');
      tiltEl.style.setProperty('--tx', '0deg');
      tiltEl.style.setProperty('--ty', '0deg');
      tiltEl = null;
    }
    if (card) {
      const b = card.getBoundingClientRect();
      const px = (cx - b.left) / b.width - 0.5;
      const py = (cy - b.top) / b.height - 0.5;
      card.classList.add('tilting');
      card.style.setProperty('--ty', (px * 12).toFixed(2) + 'deg');
      card.style.setProperty('--tx', (-py * 12).toFixed(2) + 'deg');
      card.style.setProperty('--gx', ((px + 0.5) * 100).toFixed(0) + '%');
      card.style.setProperty('--gy', ((py + 0.5) * 100).toFixed(0) + '%');
      tiltEl = card;
    }
  });
});

document.addEventListener(
  'pointerleave',
  () => {
    if (tiltEl) {
      tiltEl.classList.remove('tilting');
      tiltEl.style.setProperty('--tx', '0deg');
      tiltEl.style.setProperty('--ty', '0deg');
      tiltEl = null;
    }
  },
  true
);

/* =====================================================================
   PAGE A — EXPLORE
   ===================================================================== */
function restBanks(r: Restaurant): Set<string> {
  return new Set([...allDiscs(r).map((d) => d.bank), ...dealsOf(r.id).flatMap((d) => d.banks)]);
}

function filtered(): Restaurant[] {
  const f = UI.f;
  const q = f.q.trim().toLowerCase();
  let list = S.restaurants.filter((r) => {
    if (f.cat !== 'all' && r.category !== f.cat) return false;
    if (f.area !== 'all' && !r.branches.some((b) => b.name === f.area)) return false;
    if (f.bank === 'any') {
      if (!restBanks(r).size) return false;
    } else if (f.bank !== 'all' && !restBanks(r).has(f.bank)) {
      return false;
    }
    if (q) {
      const hay = [
        r.name,
        r.category,
        ...r.cuisines,
        ...r.branches.map((b) => b.name + ' ' + b.address),
        ...r.popular.map((p) => p.name),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (f.sort === 'rating') list = [...list].sort((a, b) => ratingOf(b.id).avg - ratingOf(a.id).avg);
  if (f.sort === 'discount') list = [...list].sort((a, b) => bestPct(b) - bestPct(a));
  if (f.sort === 'bill') list = [...list].sort((a, b) => a.avgBill - b.avgBill);
  return list;
}

function cardHTML(r: Restaurant, i: number): string {
  const { avg, count } = ratingOf(r.id);
  const pct = bestPct(r);
  const open = r.branches.some(isOpen);
  return `<article class="rcard rv" style="--d:${(i % 4) * 0.06}s" data-act="openRest:${r.id}" tabindex="0" role="link" aria-label="${esc(r.name)} — view details">
    <div class="rc-media">
      ${r.cover ? `<img src="${esc(r.cover)}" alt="${esc(r.name)}" loading="lazy" onerror="this.remove()">` : ''}
      <span class="rc-idx">${pad(i + 1)}</span>
      ${pct ? `<span class="rc-off">Up to <b>${pct}%</b> off</span>` : ''}
      <button type="button" class="rc-walk-btn" data-act="walk3dStop:${r.id}" aria-label="Walk in 3D at ${esc(r.name)}">${icon('cube', 14)} Walk in 3D</button>
    </div>
    <div class="rc-body">
      <div class="rc-kicker"><span>${esc(r.category)}</span></div>
      <div class="rc-top"><h3>${esc(r.name)}</h3>
        <div class="rc-rate">${count ? `<b>${avg.toFixed(1)}</b>${stars(avg)}<small>${count} review${count > 1 ? 's' : ''}</small>` : '<small>No reviews yet</small>'}</div></div>
      <div class="rc-cuisines">${r.cuisines.map((c) => `<span class="tag">${esc(c)}</span>`).join('')}</div>
      <div class="rc-meta"><span>${icon('pin', 16)}${esc(r.branches.map((b) => b.name).slice(0, 2).join(', '))}${r.branches.length > 2 ? ` +${r.branches.length - 2}` : ''}</span>
        <span class="status ${open ? '' : 'closed'}"><i></i>${open ? 'Open now' : 'Closed now'}</span></div>
      <div class="rc-foot"><div><small>Avg. per person</small>${fmt(r.avgBill)}</div><span class="rc-go">Details ${icon('arrowUR', 18)}</span></div>
    </div></article>`;
}

function gridHTML(): string {
  const list = filtered();
  if (!list.length)
    return `<div class="empty" style="grid-column:1/-1"><h3>Nothing matches yet</h3><p>Try a wider search, another area or remove the bank filter.</p><button class="btn btn-dark" data-act="clearFilters">Clear all filters</button></div>`;
  return list.map(cardHTML).join('');
}

function refreshGrid(): void {
  const g = $('#rgrid');
  if (!g) return;
  g.innerHTML = gridHTML();
  const n = filtered().length;
  const rc = $('#resCount');
  const sc = $('#secCount');
  if (rc) rc.textContent = `${n} ${n === 1 ? 'place' : 'places'}`;
  if (sc) sc.textContent = String(n);
  $$<HTMLElement>('#catChips .chip').forEach((c) => c.classList.toggle('on', c.dataset.cat === UI.f.cat));
  observeReveals();
}

BIND.fq = (el) => {
  UI.f.q = (el as HTMLInputElement).value;
  refreshGrid();
};
BIND.farea = (el) => {
  UI.f.area = (el as HTMLSelectElement).value;
  refreshGrid();
};
BIND.fbank = (el) => {
  UI.f.bank = (el as HTMLSelectElement).value;
  refreshGrid();
};
BIND.fsort = (el) => {
  UI.f.sort = (el as HTMLSelectElement).value;
  refreshGrid();
};
ACTIONS.cat = (_t, [c]) => {
  UI.f.cat = c;
  refreshGrid();
};
ACTIONS.clearFilters = () => {
  UI.f = { q: '', area: 'all', cat: 'all', bank: 'all', sort: 'featured' };
  route(true);
};

function marqueeHTML(): string {
  const banks = allBankNames();
  if (!banks.length) return '';
  const items: string[] = [];
  while (items.length < 8) items.push(...banks);
  const one = items
    .map((b) => {
      const m = Math.max(0, ...S.restaurants.flatMap((r) => allDiscs(r).filter((d) => d.bank === b).map((d) => d.pct)));
      return `<div class="mq-item">${bankLogo(bankMeta(b), 30)}<span>${esc(b)}</span>${m ? `<em>up to ${m}% off</em>` : ''}</div>`;
    })
    .join('');
  return `<section class="marquee" aria-label="Partner banks"><div class="mq-track">${one}${one}</div></section>`;
}

PAGES[''] = {
  title: () => 'Restaurants, Reviews & Bank Deals',
  render() {
    const rs = S.restaurants;
    const revN = S.reviews.length;
    const brN = rs.reduce((n, r) => n + r.branches.length, 0);
    const top = Math.max(0, ...rs.map(bestPct));
    const avgScore = revN ? (S.reviews.reduce((a, r) => a + r.rating, 0) / revN).toFixed(1) : '4.8';
    const areas = allAreas();
    const banks = allBankNames();
    const n = filtered().length;
    return `
    <section class="hero">
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <p class="eyebrow">Karachi &nbsp;/&nbsp; Restaurant Index &nbsp;/&nbsp; Verified by diners</p>
          <h1><span>Eat</span><span class="o">Karachi.</span><span class="s">Pay less.</span></h1>
          <p class="lede">Real timings, honest bills and stacked bank discounts for the city's best cafes, grills and dessert counters. Preview any dining room in 3D, check your table cost, then walk in with a deal token.</p>
          <div class="cta-row">
            <button class="btn btn-lg btn-primary" data-act="scroll:directory">Browse restaurants ${icon('arrow', 20, 'go')}</button>
            <button class="btn btn-lg btn-cream" data-act="go:deals">${icon('ticket', 20)} Generate a deal token</button>
            <button class="btn btn-lg" data-act="walk3d:">${icon('cube', 20)} Walk in 3D</button>
          </div>
          <div class="hero-stats">
            <div><b>${rs.length}</b><span>Places</span></div>
            <div><b>${brN}</b><span>Branches</span></div>
            <div><b>${revN}</b><span>Diner reviews</span></div>
            <div><b>${top}%</b><span>Top discount</span></div>
          </div>
        </div>
        <div class="scene-wrap">
          <div class="scene">
            <div class="gl3d" id="heroGL"><div class="gl-tip"></div></div>
            <div class="scene-chip" aria-hidden="true">
              <b>${avgScore}</b>
              <div>${stars(+avgScore)}<small>Diner rating</small></div>
            </div>
            <div class="gl-hint">Drag to spin · click a dish to open</div>
          </div>
          ${
            rs.length
              ? `<div class="scene-switcher" role="group" aria-label="Focus a restaurant on the 3D table">${rs
                  .slice(0, 6)
                  .map(
                    (r, i) =>
                      `<button type="button" class="${i === 0 ? 'on' : ''}" data-hero-focus="${r.id}" data-act="heroFocus:${r.id}">${esc(r.name)}</button>`
                  )
                  .join('')}</div>`
              : ''
          }
        </div>
      </div>
    </section>
    ${marqueeHTML()}
    <section class="section dir" id="directory">
      <div class="wrap">
        <div class="sec-head rv"><span class="sec-idx">01</span><div><h2>The directory</h2><p>Every listing carries branch timings, a Google Maps pin, Foodpanda ordering, a 3D dining preview and the bank offers that stack.</p></div><div class="sec-count"><b id="secCount">${n}</b>listed</div></div>
        <div class="filters rv">
          <div class="field"><label for="f-q">Search</label><div class="input-ic">${icon('search', 18)}<input id="f-q" class="input" data-bind="fq" placeholder="Restaurant, cuisine, dish or area" value="${esc(UI.f.q)}" autocomplete="off"></div></div>
          <div class="field"><label for="f-area">Area / branch</label><select id="f-area" class="select" data-bind="farea"><option value="all">All areas</option>${areas.map((a) => `<option ${UI.f.area === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div>
          <div class="field"><label for="f-bank">Bank discount</label><select id="f-bank" class="select" data-bind="fbank"><option value="all">Any / no filter</option><option value="any" ${UI.f.bank === 'any' ? 'selected' : ''}>Has an active bank discount</option>${banks.map((b) => `<option ${UI.f.bank === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div>
          <div class="field"><label for="f-sort">Sort by</label><select id="f-sort" class="select" data-bind="fsort">${[
            ['featured', 'Featured'],
            ['rating', 'Highest rated'],
            ['discount', 'Biggest discount'],
            ['bill', 'Lowest avg. bill'],
          ]
            .map(([v, l]) => `<option value="${v}" ${UI.f.sort === v ? 'selected' : ''}>${l}</option>`)
            .join('')}</select></div>
        </div>
        <div class="chips rv" id="catChips" role="group" aria-label="Category">
          <button class="chip ${UI.f.cat === 'all' ? 'on' : ''}" data-cat="all" data-act="cat:all">All</button>
          ${CATS.map((c) => `<button class="chip ${UI.f.cat === c ? 'on' : ''}" data-cat="${c}" data-act="cat:${c}">${c}</button>`).join('')}
          <span class="spacer"></span><span class="res-count" id="resCount">${n} ${n === 1 ? 'place' : 'places'}</span>
        </div>
        <div class="rgrid" id="rgrid">${gridHTML()}</div>
      </div>
    </section>
    <section class="band">
      <div class="wrap band-in">
        <div class="rv"><p class="eyebrow">Bank rewards</p><h2 style="margin-top:1rem">Your card already has a table <span>reserved.</span></h2>
          <p>Pick the restaurant, branch and group size. If a deal is live, we mint a referral token you can show at the table or save as an image.</p>
          <div class="cta-row"><button class="btn btn-lg btn-sage" data-act="go:deals">Find my deal ${icon('arrow', 20, 'go')}</button><button class="btn btn-lg btn-dark" data-act="go:how">How it works</button></div></div>
        <div class="band-art rv" aria-hidden="true"><div class="tk"><small><span>Karachi-Bites</span><span>Deal token</span></small><b>${top || 35}%</b><small><span>KB-••••-••••</span><span>Redeem in restaurant</span></small></div></div>
      </div>
    </section>`;
  },
  mount() {
    initHero3D((id) => {
      location.hash = '#/r/' + id;
    });
  },
};

/* =====================================================================
   PAGE — RESTAURANT DETAIL
   ===================================================================== */
const detailId = (): string => parseRoute().arg;

function discRow(d: BankDiscount): string {
  return `<div class="drow">${bankLogo(d, 46)}<div class="bn">${esc(d.bank)}<small>${esc(d.note || 'Bank card offer')}</small></div><div class="pc">${d.pct}%<small>OFF</small></div></div>`;
}

function estOptions(): string {
  let o = '';
  for (let i = 1; i <= 20; i++) o += `<option value="${i}">${i} ${i === 1 ? 'person' : 'persons'}</option>`;
  return o + '<option value="20+">20+ persons</option>';
}

function estUpdate(animate: boolean): void {
  const r = RS(detailId());
  const tot = $('#estTotal');
  if (!r || !tot) return;
  const n = clamp(Math.round(UI.est.n) || 1, 1, 500);
  UI.est.n = n;
  const sel = $<HTMLSelectElement>('#estSel');
  const cw = $('#estCustomWrap');
  const ci = $<HTMLInputElement>('#estCustom');
  if (sel) sel.value = n <= 20 ? String(n) : '20+';
  if (cw) cw.classList.toggle('show', n > 20);
  if (ci && n > 20 && document.activeElement !== ci) ci.value = String(n);

  const sub = r.avgBill * n;
  const rd = maxBy(r.restDiscounts);
  const sd = maxBy(r.sponsorDiscounts);
  const afterR = rd ? sub * (1 - rd.pct / 100) : sub;
  const afterS = sd ? afterR * (1 - sd.pct / 100) : afterR;

  if (animate) countTo(tot, sub);
  else {
    tot.dataset.v = String(sub);
    tot.textContent = fmt(sub);
  }
  const rows = $('#estRows');
  if (rows) {
    rows.innerHTML =
      `<div><span>${n} × ${fmt(r.avgBill)}</span><b>${fmt(sub)}</b></div>` +
      (rd ? `<div><span>After ${esc(rd.bank)} ${rd.pct}% (restaurant offer)</span><b>${fmt(afterR)}</b></div>` : '') +
      (sd ? `<div><span>Plus ${esc(sd.bank)} ${sd.pct}% (Karachi-Bites extra)</span><b>${fmt(afterS)}</b></div>` : '') +
      (rd || sd ? `<div class="save"><span>Best-case saving</span><b>${fmt(sub - afterS)}</b></div>` : '');
  }
}

BIND.estSel = (el) => {
  const v = (el as HTMLSelectElement).value;
  UI.est.n = v === '20+' ? Math.max(21, UI.est.n > 20 ? UI.est.n : 25) : +v;
  estUpdate(true);
};
BIND.estCustom = (el) => {
  const v = parseInt((el as HTMLInputElement).value, 10);
  if (v >= 1) {
    UI.est.n = v;
    estUpdate(true);
  }
};
ACTIONS.estStep = (_t, [d]) => {
  UI.est.n = clamp(UI.est.n + +d, 1, 500);
  estUpdate(true);
};

function reviewsBlock(r: Restaurant): string {
  const rv = reviewsOf(r.id);
  const { avg, count } = ratingOf(r.id);
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: rv.filter((x) => x.rating === n).length }));
  const ab = count ? rv.reduce((s, x) => s + x.bill, 0) / count : 0;
  const ag = count ? rv.reduce((s, x) => s + x.persons, 0) / count : 0;
  const feed = rv
    .map(
      (x) => `<article class="review" id="rv-${x.id}">
    <div class="rv-av" aria-hidden="true">${esc(initials(x.name))}</div>
    <div class="rv-body">
      <div class="rv-h"><span class="who">${esc(x.name)}<span class="ver">${icon('shield', 14)} Verified diner metrics</span></span><time>Posted ${fmtDate(x.createdAt)}</time></div>
      <div style="margin-bottom:.6rem">${stars(x.rating, 'lg')}</div>
      <h4>${esc(x.title)}</h4><p class="t">${esc(x.body)}</p>
      <div class="rv-meta">
        <div><small>Date &amp; time of visit</small><b>${fmtVisit(x.visit)}</b></div>
        <div><small>Branch visited</small><b>${esc(branchLabel(x))}</b></div>
        <div><small>Group size</small><b>${x.persons} ${x.persons === 1 ? 'person' : 'persons'}</b></div>
        <div><small>Total bill paid</small><b>${fmt(x.bill)}</b></div>
        <div class="dish"><small>Recommended dish</small><b>${esc(x.dish)}</b></div>
      </div></div></article>`
    )
    .join('');

  return `<div class="rv-top">
      <div class="rv-avg"><b>${count ? avg.toFixed(1) : '—'}</b>${stars(avg, 'lg')}<small>${count} review${count === 1 ? '' : 's'}</small></div>
      <div class="bars">${dist.map((d) => `<div class="bar"><span>${d.n}</span><i style="--w:${count ? (d.c / count) * 100 : 0}%"></i><span>${d.c}</span></div>`).join('')}</div>
      <div class="rv-aggs"><div><small class="lbl">Avg. bill paid</small><b>${count ? fmt(ab) : '—'}</b></div><div><small class="lbl">Avg. group size</small><b>${count ? ag.toFixed(1) + ' persons' : '—'}</b></div></div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:1.4rem"><span class="lbl">Newest first</span><button class="btn btn-primary" data-act="writeReview">${icon('edit', 18)} Write a review</button></div>
    <div class="feed" id="feed">${feed || `<div class="empty"><h3>Be the first to review</h3><p>Share your bill, group size and the one dish everyone should order.</p></div>`}</div>`;
}

PAGES.r = {
  title: (id) => RS(id)?.name || 'Not found',
  render(id) {
    const r = RS(id);
    if (!r)
      return `<section class="wrap section"><div class="empty"><h3>That place isn't listed</h3><p>It may have been removed. Head back to the directory.</p><a class="btn btn-dark" href="#/">Back to directory</a></div></section>`;
    const { avg, count } = ratingOf(r.id);
    const fp = safeUrl(r.foodpanda);
    const web = safeUrl(r.website);
    const deals = dealsOf(r.id).sort((a, b) => b.pct - a.pct).slice(0, 4);
    const brName = (bid: string) => (bid === 'all' ? 'all branches' : r.branches.find((b) => b.id === bid)?.name || 'selected branch');
    return `
    <section class="d-cover dark">
      ${r.cover ? `<img src="${esc(r.cover)}" alt="${esc(r.name)} cover photo" onerror="this.remove()">` : ''}
      <div class="d-back"><div class="wrap"><a class="btn btn-sm" href="#/">${icon('back', 18)} All restaurants</a></div></div>
      <div class="wrap"><div class="d-title">
        <div><p class="eyebrow">${esc(r.category)} &nbsp;/&nbsp; Karachi</p><h1>${esc(r.name)}</h1>
          <div class="tags"><span class="tag fill">${esc(r.category)}</span>${r.cuisines.map((c) => `<span class="tag">${esc(c)}</span>`).join('')}</div></div>
        <div class="d-score"><b>${count ? avg.toFixed(1) : '—'}</b><div>${stars(avg, 'lg')}<small>${count} verified review${count === 1 ? '' : 's'}</small></div></div>
      </div></div>
    </section>
    <section class="d-actions"><div class="wrap">
      ${fp ? `<a class="btn btn-primary" href="${esc(fp)}" target="_blank" rel="noopener">${icon('bag', 18)} Order on Foodpanda</a>` : ''}
      ${web ? `<a class="btn" href="${esc(web)}" target="_blank" rel="noopener">${icon('globe', 18)} Official website</a>` : ''}
      ${r.phone ? `<a class="btn" href="${telHref(r.phone)}">${icon('phone', 18)} ${esc(r.phone)}</a>` : ''}
      <button class="btn btn-primary" data-act="walk3d:${r.id}">${icon('cube', 18)} Walk in 3D</button>
      <button class="btn btn-dark push" data-act="writeReview">${icon('edit', 18)} Write a review</button>
    </div></section>
    <div class="wrap d-grid">
      <div class="d-main">
        ${r.about ? `<p class="about rv">${esc(r.about)}</p>` : ''}
        <section class="rv" aria-labelledby="h-loc"><div class="blk-head"><span class="n">01</span><h2 id="h-loc">Locations &amp; timings</h2><span class="r">${r.branches.length} branch${r.branches.length === 1 ? '' : 'es'}</span></div>
          <div class="branches">${r.branches
            .map((b) => {
              const o = isOpen(b);
              const mp = safeUrl(b.maps);
              const ph = b.phone || r.phone;
              return `<div class="branch"><div style="display:flex;justify-content:space-between;gap:.8rem;align-items:flex-start"><h3>${esc(b.name)}</h3><span class="status ${o ? '' : 'closed'}"><i></i>${o ? 'Open now' : 'Closed'}</span></div>
            <div class="row">${icon('clock', 18)}<span>${hoursText(b)}<br><small class="muted">Daily &middot; Pakistan time</small></span></div>
            ${b.address ? `<div class="row">${icon('pin', 18)}<span>${esc(b.address)}</span></div>` : ''}
            ${ph ? `<div class="row">${icon('phone', 18)}<a href="${telHref(ph)}">${esc(ph)}</a></div>` : ''}
            <div class="acts">${mp ? `<a class="btn btn-sm btn-sage" href="${esc(mp)}" target="_blank" rel="noopener">${icon('map', 16)} Google Maps</a>` : ''}</div></div>`;
            })
            .join('')}</div></section>
        <section class="rv" aria-labelledby="h-menu"><div class="blk-head"><span class="n">02</span><h2 id="h-menu">Menu highlights</h2><span class="r">Most popular dishes</span></div>
          ${r.popular.length ? `<ol class="menu-list">${r.popular.map((p, i) => `<li><span class="dn">${esc(p.name)}${i === 0 ? '<span class="top">Top pick</span>' : ''}</span><span class="dp">${p.price ? fmt(p.price) : ''}</span></li>`).join('')}</ol>` : '<div class="empty"><p>Menu highlights are coming soon.</p></div>'}</section>
        <section class="rv" aria-labelledby="h-disc"><div class="blk-head"><span class="n">03</span><h2 id="h-disc">Bank discounts</h2><span class="r">Two layers that stack</span></div>
          <div class="duo">
            <div class="dpanel a"><span class="kicker">${icon('bank', 16)} From the restaurant</span><h3>Restaurant bank discounts</h3><div class="dlist">${r.restDiscounts.length ? r.restDiscounts.map(discRow).join('') : '<div class="none">No restaurant-direct bank offers right now.</div>'}</div></div>
            <div class="dpanel b"><span class="kicker">${icon('tag', 16)} Only on Karachi-Bites</span><h3>Exclusive sponsor discounts</h3><div class="dlist">${r.sponsorDiscounts.length ? r.sponsorDiscounts.map(discRow).join('') : '<div class="none">No sponsor offers right now.</div>'}</div></div>
          </div></section>
        <section class="rv" aria-labelledby="h-rev" id="reviews"><div class="blk-head"><span class="n">04</span><h2 id="h-rev">Verified diner reviews</h2><span class="r">Bill, group size &amp; dish on every review</span></div>
          <div id="revBlock">${reviewsBlock(r)}</div></section>
      </div>
      <aside class="d-aside">
        <div class="panel dark est rv" id="est"><p class="eyebrow">Bill estimator</p><h3 style="margin-top:.7rem">What will the table cost?</h3>
          <div class="pp"><b>${fmt(r.avgBill)}</b><span>average per person</span></div>
          <label class="lbl" for="estSel">Number of persons</label>
          <div class="stepper"><button data-act="estStep:-1" aria-label="One fewer person">${icon('minus', 18)}</button><select id="estSel" class="select" data-bind="estSel">${estOptions()}</select><button data-act="estStep:1" aria-label="One more person">${icon('plus', 18)}</button></div>
          <div class="custom" id="estCustomWrap"><label class="lbl" style="display:block;margin:.6rem 0 .3rem" for="estCustom">Exact number of persons</label><input id="estCustom" class="input" type="number" min="21" max="500" inputmode="numeric" data-bind="estCustom"></div>
          <div class="est-total"><small>Estimated total bill</small><b id="estTotal" data-v="0">${fmt(0)}</b></div>
          <div class="est-rows" id="estRows"></div>
          <p class="est-note">Estimate based on the average spend per diner. Actual bills vary with what you order.</p>
        </div>
        <div class="panel sage rv"><p class="eyebrow">Group deals</p><h3 style="font-size:1.4rem;margin:.6rem 0 1rem">Bigger table, bigger discount</h3>
          ${deals.length ? `<div class="mini-deals">${deals.map((d) => `<div class="mini-deal"><b>${d.pct}%</b><span>${d.mode === 'exact' ? 'Exactly' : ''} ${d.persons}${d.mode === 'exact' ? '' : '+'} persons at ${esc(brName(d.branchId))}<small>${esc(d.banks.join(', ') || 'Any bank card')}</small></span></div>`).join('')}</div>` : '<p>No group deals live for this place yet.</p>'}
          <button class="btn btn-primary btn-block" style="margin-top:1.1rem" data-act="tokenFor:${r.id}">${icon('ticket', 18)} Generate deal token</button></div>
      </aside>
    </div>`;
  },
  mount() {
    estUpdate(false);
  },
};

ACTIONS.tokenFor = (_t, [id]) => {
  const r = RS(id);
  UI.deal = {
    restId: id,
    branchId: r && r.branches.length === 1 ? r.branches[0].id : '',
    persons: Math.max(1, UI.est.n > 20 ? 20 : UI.est.n),
    pick: null,
    tokenId: null,
  };
  location.hash = '#/deals';
};

/* ---- write a review ---- */
ACTIONS.writeReview = () => {
  const r = RS(detailId());
  if (!r) return;
  openModal({
    title: `Review ${r.name}`,
    eyebrow: 'Share your visit',
    wide: true,
    body: `
  <form id="rvForm" data-form="review" novalidate>
    <div class="form-grid">
      <div class="field"><label for="rv-name">Your name</label><input class="input" id="rv-name" name="name" maxlength="60" autocomplete="name" placeholder="e.g. Ayesha Rehman"></div>
      <div class="field"><label id="rv-rl">Star rating</label><div class="star-pick" id="starPick" data-v="0" role="group" aria-labelledby="rv-rl">${[5, 4, 3, 2, 1].map((n) => `<button type="button" data-act="rate:${n}" aria-label="${n} star${n > 1 ? 's' : ''}"></button>`).join('')}</div><input type="hidden" name="rating" value="0"></div>
      <div class="field full"><label for="rv-title">Review title</label><input class="input" id="rv-title" name="title" maxlength="90" placeholder="Sum up your visit in one line"></div>
      <div class="field full"><label for="rv-body">Detailed description</label><textarea class="textarea" id="rv-body" name="body" maxlength="1200" placeholder="What stood out? Service, food, atmosphere, value..."></textarea></div>
      <div class="field"><label for="rv-visit">Date &amp; time of visit</label><input class="input" id="rv-visit" type="datetime-local" name="visit" max="${localInput()}" value="${localInput()}"></div>
      <div class="field"><label for="rv-branch">Branch visited</label><select class="select" id="rv-branch" name="branch">${r.branches.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="rv-pers">Group size (persons)</label><input class="input" id="rv-pers" name="persons" type="number" min="1" max="100" inputmode="numeric" placeholder="e.g. 4"></div>
      <div class="field"><label for="rv-bill">Total bill paid (PKR)</label><input class="input" id="rv-bill" name="bill" type="number" min="1" inputmode="numeric" placeholder="e.g. 7400"></div>
      <div class="field full"><label for="rv-dish">One recommended dish</label><input class="input" id="rv-dish" name="dish" maxlength="80" list="dishList" placeholder="The one dish you'd tell a friend to order"><datalist id="dishList">${r.popular.map((p) => `<option value="${esc(p.name)}">`).join('')}</datalist></div>
    </div>
    <div class="modal-foot"><button type="button" class="btn" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">Publish review ${icon('arrow', 18, 'go')}</button></div>
  </form>`,
  });
};

ACTIONS.rate = (t, [n]) => {
  const p = t.closest<HTMLElement>('.star-pick');
  if (!p) return;
  p.dataset.v = n;
  const inp = p.parentElement?.querySelector<HTMLInputElement>('input[name=rating]');
  if (inp) inp.value = n;
};

FORMS.review = (form) => {
  clearErrs(form);
  const r = RS(detailId());
  if (!r) return;
  let ok = true;
  const bad = (el: Element | null, m: string) => {
    fieldErr(el, m);
    ok = false;
  };
  const fName = field(form, 'name');
  const fTitle = field(form, 'title');
  const fBody = textareaField(form, 'body');
  const fDish = field(form, 'dish');
  const fRating = field(form, 'rating');
  const fPersons = field(form, 'persons');
  const fBill = field(form, 'bill');
  const fVisit = field(form, 'visit');
  const fBranch = selectField(form, 'branch');

  const name = fName.value.trim();
  const title = fTitle.value.trim();
  const body = fBody.value.trim();
  const dish = fDish.value.trim();
  const rating = +fRating.value;
  const persons = parseInt(fPersons.value, 10);
  const bill = parseFloat(fBill.value);

  if (name.length < 2) bad(fName, 'Please enter your name.');
  if (!rating) {
    const sp = $('#starPick');
    if (sp) {
      sp.classList.add('shake');
      setTimeout(() => sp.classList.remove('shake'), 450);
    }
    toast('Please choose a star rating.', 'err');
    ok = false;
  }
  if (title.length < 3) bad(fTitle, 'Add a short title.');
  if (body.length < 15) bad(fBody, 'Tell us a bit more (15+ characters).');
  const vd = new Date(fVisit.value);
  if (!fVisit.value || isNaN(vd.getTime())) bad(fVisit, 'Choose the date and time of your visit.');
  else if (vd.getTime() > Date.now() + 6e4) bad(fVisit, 'Visit time cannot be in the future.');
  if (!(persons >= 1 && persons <= 100)) bad(fPersons, 'Enter 1 to 100 persons.');
  if (!(bill > 0)) bad(fBill, 'Enter the total bill paid.');
  if (dish.length < 2) bad(fDish, 'Name one recommended dish.');

  if (!ok) {
    const e = $<HTMLElement>('.err', form);
    e?.focus();
    return;
  }

  const br = r.branches.find((b) => b.id === fBranch.value) || r.branches[0];
  const rv: Review = {
    id: uid(),
    restId: r.id,
    branchId: br.id,
    branchName: br.name,
    name,
    rating,
    title,
    body,
    visit: fVisit.value,
    persons,
    bill: Math.round(bill),
    dish,
    createdAt: Date.now(),
  };
  S.reviews.push(rv);
  syncReviewToCloud(rv).catch((err) => console.warn('Cloud review sync:', err));
  save();
  closeModal();
  route(true);
  const el = document.getElementById('rv-' + rv.id);
  if (el) {
    el.classList.add('fresh');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  toast('Thanks! Your review is live.');
};

/* =====================================================================
   PAGE B — DEAL FINDER + TOKEN GENERATOR
   ===================================================================== */
const barcodeSVG = (code: string, color = '#170e09'): string => {
  const { bars, total } = barcodeBars(code);
  return `<svg class="bc" viewBox="0 0 ${total} 10" preserveAspectRatio="none" aria-hidden="true">${bars
    .map(([x, w]) => `<rect x="${x}" width="${w}" height="10" fill="${color}"/>`)
    .join('')}</svg>`;
};

function passHTML(t: TokenRecord): string {
  const st = tokenStatus(t);
  const isWalk = t.source === 'walk3d';
  const menuSummary =
    t.menuItems && t.menuItems.length
      ? `<div style="margin-top:0.75rem;padding:0.65rem 0.85rem;border:1px solid rgba(230,185,110,0.28);border-radius:10px;background:rgba(20,13,9,0.55);font-size:0.84rem">
          <small style="display:block;color:var(--gold);letter-spacing:0.12em;text-transform:uppercase;font-size:0.66rem;margin-bottom:0.35rem">Pre-ordered dishes</small>
          <div>${t.menuItems.map((m) => `${m.qty} × ${esc(m.name)}`).join(' · ')}</div>
          ${t.discountedTotal ? `<b style="display:block;margin-top:0.35rem;color:var(--gold-bright)">Discounted est. bill: ${fmt(t.discountedTotal)}</b>` : ''}
        </div>`
      : '';
  return `<div class="pass" id="pass">
    <div class="pass-main">
      <div class="pass-top"><span class="brand">${markSVG(30)}<span>Karachi<b>-Bites</b></span></span><small>${isWalk ? 'Confirmed Order Voucher' : 'Deal access token'}</small></div>
      <div class="pass-rest"><small>Restaurant</small><h3>${esc(t.restName)}</h3><p>${esc(t.branchName)}${t.seating ? ` &middot; ${esc(t.seating)}` : ''}</p></div>
      <div class="pass-det">
        <div><small>Group size</small><b>${t.persons} ${t.persons === 1 ? 'person' : 'persons'}</b></div>
        <div><small>${isWalk ? 'Discount tier' : 'Bank card'}</small><b>${esc(t.bank)}</b></div>
        <div><small>${isWalk ? 'Confirmation' : 'Card identifier'}</small><b>${esc(t.cardMask)}</b></div>
        <div><small>Issued</small><b>${fmtDT(t.issuedAt)}</b></div>
        <div><small>Valid until</small><b>${fmtDate(t.expiresAt)}</b></div>
        <div><small>Voucher holder</small><b>${esc(t.name)}</b></div>
      </div>
      ${menuSummary}
      <div class="pass-foot"><span class="vs ${st.ok ? '' : 'off'}">${icon(st.ok ? 'check' : 'close', 12)} ${st.label}</span><span>${st.ok ? 'Show this voucher at the host desk or table to redeem your discount.' : 'This voucher can no longer be redeemed.'}</span></div>
    </div>
    <div class="pass-stub"><small>Discount</small><div class="pct">${t.pct}<sup>%</sup></div><small>off your bill</small>${barcodeSVG(t.code)}<div><small>${isWalk ? 'Voucher code' : 'Referral code'}</small><div class="code" style="margin-top:.35rem">${esc(t.code)}</div></div></div>
  </div>`;
}

function tokenStageHTML(t: TokenRecord): string {
  return `<div class="panel token-stage" id="tokenStage"><div class="blk-head"><span class="n">TOKEN</span><h2 style="font-size:clamp(1.5rem,3vw,2.2rem)">Your deal access token</h2></div>
    ${passHTML(t)}
    <div class="token-acts">
      <button class="btn btn-primary" data-act="tokenDownload:${t.id}">${icon('download', 18)} Download Token as PNG</button>
      <button class="btn" data-act="tokenPrint:${t.id}">${icon('print', 18)} Print</button>
      <button class="btn" data-act="tokenCopy:${t.id}">${icon('copy', 18)} Copy code</button>
      <button class="btn btn-sage" data-act="tokenNew">${icon('plus', 18)} Find another deal</button>
    </div></div>`;
}

function stepsHTML(): string {
  const D = UI.deal;
  const r = RS(D.restId);
  const b = r && r.branches.find((x) => x.id === D.branchId);
  const rOpts =
    `<option value="">Choose a restaurant or cafe</option>` +
    S.restaurants.map((x) => `<option value="${x.id}" ${x.id === D.restId ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  const bOpts =
    `<option value="">Choose a branch</option>` +
    (r ? r.branches.map((x) => `<option value="${x.id}" ${x.id === D.branchId ? 'selected' : ''}>${esc(r.name)} — ${esc(x.name)}</option>`).join('') : '');
  const quick = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20];
  return `
  <div class="step ${r ? 'done' : ''}"><span class="sn">${r ? icon('check', 20) : '1'}</span><div><h3>Restaurant or cafe</h3><p class="sd">Where are you eating?</p></div>
    <div class="body"><div class="field"><label class="sr" for="dl-rest">Restaurant</label><select id="dl-rest" class="select" data-bind="dlRest">${rOpts}</select></div>
    ${r ? `<div class="rest-prev"><img src="${esc(r.cover)}" alt="" onerror="this.style.visibility='hidden'"><div><b>${esc(r.name)}</b><small>${esc(r.category)} &middot; ${r.branches.length} branch${r.branches.length === 1 ? '' : 'es'}</small></div></div>` : ''}</div></div>
  <div class="step ${r ? '' : 'locked'} ${b ? 'done' : ''}"><span class="sn">${b ? icon('check', 20) : '2'}</span><div><h3>Branch</h3><p class="sd">Deals can differ by location.</p></div>
    <div class="body"><div class="field"><label class="sr" for="dl-branch">Branch</label><select id="dl-branch" class="select" data-bind="dlBranch" ${r ? '' : 'disabled'}>${bOpts}</select></div></div></div>
  <div class="step ${b ? '' : 'locked'}"><span class="sn">3</span><div><h3>Number of persons</h3><p class="sd">Bigger groups unlock bigger deals.</p></div>
    <div class="body"><div class="pstep"><button id="dl-minus" data-act="dlPers:-1" aria-label="One fewer person">${icon('minus', 20)}</button><output aria-live="polite"><span>${D.persons}<small>${D.persons === 1 ? 'Person' : 'Persons'}</small></span></output><button id="dl-plus" data-act="dlPers:1" aria-label="One more person">${icon('plus', 20)}</button></div>
    <div class="pquick">${quick.map((n) => `<button class="chip ${n === D.persons ? 'on' : ''}" data-act="dlSet:${n}">${n}</button>`).join('')}</div></div></div>`;
}

function resultHTML(): string {
  const D = UI.deal;
  const r = RS(D.restId);
  const b = r && r.branches.find((x) => x.id === D.branchId);
  const tk = D.tokenId && S.tokens.find((t) => t.id === D.tokenId);
  if (tk) return tokenStageHTML(tk);
  if (!r || !b) {
    const top = Math.max(0, ...S.deals.filter((d) => d.active).map((d) => d.pct));
    return `<div class="ph"><span class="eyebrow">Deal finder</span><h3>Three picks to your pass</h3><p>Choose a restaurant, a branch and your group size. We'll check every live deal and show what your table qualifies for.</p><div class="mini-ticket"><b>${top || 35}%</b><span>Up to off<br>for large tables</span></div></div>`;
  }
  const ms = matchDeals(r.id, b.id, D.persons);
  if (ms.length && !ms.find((m) => m.id === D.pick)) D.pick = ms[0].id;
  if (!ms.length) {
    const poss = S.deals
      .filter((d) => d.active && d.restId === r.id && (d.branchId === 'all' || d.branchId === b.id))
      .sort((a, c) => a.persons - c.persons);
    return `<div class="suggest"><p class="eyebrow">No match for ${D.persons} ${D.persons === 1 ? 'person' : 'persons'}</p><h4>No live deal at ${esc(r.name)} — ${esc(b.name)} for this group size.</h4>
      ${poss.length ? `<p>Change your group size to unlock one of these:</p><div class="sg">${poss.map((d) => `<button class="btn btn-sm btn-sage" data-act="dlSet:${d.persons}">${d.persons}${d.mode === 'exact' ? '' : '+'} persons: ${d.pct}% off</button>`).join('')}</div>` : '<p>This branch has no active group deals right now. Check back soon.</p>'}</div>`;
  }
  return `<div class="res-bar"><div><p class="eyebrow">Deal match</p><h2 style="font-size:clamp(1.6rem,3vw,2.4rem);margin-top:.5rem">${ms.length} deal${ms.length > 1 ? 's' : ''} for ${D.persons} ${D.persons === 1 ? 'person' : 'persons'}</h2></div><span class="sum">${esc(r.name)} — ${esc(b.name)}</span></div>
  <div class="mlist">${ms
    .map(
      (d, i) => `<button class="match ${d.id === D.pick ? 'sel' : ''}" data-act="dealPick:${d.id}" aria-pressed="${d.id === D.pick}">
      ${i === 0 ? '<span class="best">Best deal</span>' : ''}
      <div class="pc"><b>${d.pct}%</b><small>off</small></div>
      <div class="tx"><h4>${esc(dealSentence(d, D.persons))}</h4><p>${esc(d.title)}${d.branchId === 'all' ? ' — all branches' : ''}</p><div class="bl">${d.banks.map((x) => `<span class="tag sage">${esc(x)}</span>`).join('') || '<span class="tag sage">Any bank card</span>'}</div></div>
      <span class="rad">${icon('check', 14)}</span></button>`
    )
    .join('')}</div>
  <div><button class="btn btn-lg btn-primary" data-act="avail">${icon('ticket', 20)} Avail Deal ${icon('arrow', 20, 'go')}</button></div>`;
}

function myTokensHTML(): string {
  const mine = getMine()
    .map((id) => S.tokens.find((t) => t.id === id))
    .filter((t): t is TokenRecord => Boolean(t))
    .sort((a, b) => b.issuedAt - a.issuedAt);
  if (!mine.length) return '';
  return `<div class="blk-head" style="margin-top:1rem"><span class="n">SAVED</span><h2>Your tokens on this device</h2></div><div class="mytok">${mine
    .map((t) => {
      const s = tokenStatus(t);
      return `<div class="mt"><b class="p">${t.pct}%</b><div class="i"><b>${esc(t.restName)} — ${esc(t.branchName)}</b><small>${esc(t.code)} &middot; ${t.persons} persons &middot; ${esc(t.bank)} &middot; ${s.label}</small></div><button class="btn btn-sm" data-act="tokenView:${t.id}">View</button></div>`;
    })
    .join('')}</div>`;
}

function syncDealMedallion(): void {
  const D = UI.deal;
  const tk = D.tokenId ? S.tokens.find((t) => t.id === D.tokenId) : null;
  if (tk) {
    updateDealCoin3D(tk.pct, tk.code);
    return;
  }
  const r = RS(D.restId);
  const b = r && r.branches.find((x) => x.id === D.branchId);
  if (r && b) {
    const ms = matchDeals(r.id, b.id, D.persons);
    const chosen = ms.find((m) => m.id === D.pick) || ms[0];
    if (chosen) {
      updateDealCoin3D(chosen.pct, `${D.persons} Persons`);
      return;
    }
  }
  const top = Math.max(0, ...S.deals.filter((d) => d.active).map((d) => d.pct)) || 35;
  updateDealCoin3D(top, 'Group Deal');
}

function refreshDeal(): void {
  const a = document.activeElement?.id;
  const s = $('#steps');
  const r = $('#result');
  if (!s || !r) return;
  s.innerHTML = stepsHTML();
  r.innerHTML = resultHTML();
  const mt = $('#myTokens');
  if (mt) mt.innerHTML = myTokensHTML();
  syncDealMedallion();
  if (a) {
    const e = document.getElementById(a) as HTMLElement | null;
    if (e && !(e as HTMLButtonElement).disabled) e.focus({ preventScroll: true });
  }
}

PAGES.deals = {
  title: () => 'Deal Token Generator',
  render() {
    return `
    <section class="pg-hero"><div class="wrap"><div>
      <p class="eyebrow">Discount rewards &nbsp;/&nbsp; Deal tokens</p>
      <h1>Your table,<br><span class="o">discounted.</span></h1>
      <p class="lede">Three quick choices, one live deal check. If your group qualifies, avail it with your bank card and walk away with a printable referral token.</p></div>
      <div class="deal-coin-stage" id="dealCoin3D" aria-label="Interactive 3D deal medallion"></div>
    </div></section>
    <div class="wrap finder">
      <div class="steps rv" id="steps">${stepsHTML()}</div>
      <div class="result" id="result">${resultHTML()}</div>
    </div>
    <div class="wrap" style="padding-bottom:4rem" id="myTokens">${myTokensHTML()}</div>`;
  },
  mount() {
    const top = Math.max(0, ...S.deals.filter((d) => d.active).map((d) => d.pct)) || 35;
    initDealCoin3D(top, 'Group Deal');
    syncDealMedallion();
  },
};

function resetPick(): void {
  UI.deal.pick = null;
  UI.deal.tokenId = null;
}

BIND.dlRest = (el) => {
  const val = (el as HTMLSelectElement).value;
  const r = RS(val);
  UI.deal.restId = val;
  UI.deal.branchId = r && r.branches.length === 1 ? r.branches[0].id : '';
  resetPick();
  refreshDeal();
};
BIND.dlBranch = (el) => {
  UI.deal.branchId = (el as HTMLSelectElement).value;
  resetPick();
  refreshDeal();
};
ACTIONS.dlPers = (_t, [d]) => {
  UI.deal.persons = clamp(UI.deal.persons + +d, 1, 50);
  resetPick();
  refreshDeal();
};
ACTIONS.dlSet = (_t, [n]) => {
  UI.deal.persons = clamp(+n, 1, 50);
  resetPick();
  refreshDeal();
};
ACTIONS.dealPick = (_t, [id]) => {
  UI.deal.pick = id;
  refreshDeal();
};
ACTIONS.tokenNew = () => {
  UI.deal.tokenId = null;
  UI.deal.pick = null;
  refreshDeal();
  $('#steps')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
ACTIONS.tokenView = (_t, [id]) => {
  UI.deal.tokenId = id;
  refreshDeal();
  $('#result')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

ACTIONS.avail = () => {
  const D = UI.deal;
  const r = RS(D.restId);
  const b = r && r.branches.find((x) => x.id === D.branchId);
  if (!r || !b) return;
  const d = matchDeals(r.id, b.id, D.persons).find((x) => x.id === D.pick);
  if (!d) return;
  const banks = d.banks.length ? d.banks : [...BANKS];
  openModal({
    title: 'Avail this deal',
    eyebrow: 'Verify your bank card',
    body: `
    <div class="summary-box"><span>${esc(r.name)} — ${esc(b.name)}</span><b>${esc(dealSentence(d, D.persons))}</b></div>
    <form data-form="avail" data-deal="${d.id}" novalidate><div class="form-grid">
      <div class="field full"><label for="av-name">Name on token</label><input id="av-name" name="name" class="input" maxlength="60" autocomplete="name" placeholder="Your full name"></div>
      <div class="field full"><label for="av-bank">Bank card</label><select id="av-bank" name="bank" class="select">${banks.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
      <div class="field full"><span class="lbl">Card identifier</span><div class="seg" role="radiogroup" aria-label="Identifier type"><label><input type="radio" name="idType" value="last4" checked data-bind="idType"><span>Last 4 digits</span></label><label><input type="radio" name="idType" value="first6" data-bind="idType"><span>First 6 digits</span></label></div></div>
      <div class="field full"><label for="av-digits" id="av-dl">Last 4 digits of your card</label><input id="av-digits" name="digits" class="input" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="e.g. 4821"><span class="help">We never ask for your full card number, expiry or PIN. This identifier only helps staff verify the token.</span></div>
    </div>
    <div class="modal-foot"><button type="button" class="btn" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">Generate my token ${icon('ticket', 18)}</button></div></form>`,
  });
};

BIND.idType = (el) => {
  const input = el as HTMLInputElement;
  const f = input.form;
  if (!f) return;
  const six = input.value === 'first6';
  const lbl = $('#av-dl');
  if (lbl) lbl.textContent = six ? 'First 6 digits of your card' : 'Last 4 digits of your card';
  const fDigits = field(f, 'digits');
  fDigits.placeholder = six ? 'e.g. 421337' : 'e.g. 4821';
  fDigits.maxLength = six ? 6 : 4;
  fDigits.value = fDigits.value.slice(0, six ? 6 : 4);
};

FORMS.avail = (form) => {
  clearErrs(form);
  let ok = true;
  const bad = (el: Element | null, m: string) => {
    fieldErr(el, m);
    ok = false;
  };
  const fName = field(form, 'name');
  const fDigits = field(form, 'digits');
  const fBank = selectField(form, 'bank');
  const idRadio = form.querySelector<HTMLInputElement>('input[name=idType]:checked');

  const name = fName.value.trim();
  const digits = fDigits.value.trim();
  const type = idRadio?.value || 'last4';
  const need = type === 'first6' ? 6 : 4;
  if (name.length < 2) bad(fName, 'Please enter your name.');
  if (!/^\d+$/.test(digits) || digits.length !== need) bad(fDigits, `Enter exactly ${need} digits.`);
  if (!ok) return;

  const D = UI.deal;
  const r = RS(D.restId);
  const b = r?.branches.find((x) => x.id === D.branchId);
  const d = S.deals.find((x) => x.id === form.dataset.deal);
  if (!r || !b || !d) return;
  const now = Date.now();
  const t: TokenRecord = {
    id: uid(),
    code: makeCode(),
    restId: r.id,
    restName: r.name,
    branchId: b.id,
    branchName: b.name,
    persons: D.persons,
    pct: d.pct,
    bank: fBank.value,
    cardMask: type === 'first6' ? 'First 6: ' + digits : '•••• ' + digits,
    name,
    dealId: d.id,
    dealTitle: d.title,
    issuedAt: now,
    expiresAt: now + TOKEN_DAYS * 864e5,
    status: 'active',
  };
  S.tokens.push(t);
  syncTokenToCloud(t).catch((err) => console.warn('Cloud token sync:', err));
  save();
  setMine([...getMine(), t.id]);
  D.tokenId = t.id;
  closeModal();
  refreshDeal();
  setTimeout(() => {
    const s = $('#tokenStage');
    if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 120);
  toast(`Token ${t.code} generated.`);
};

/* ---- canvas rendering (Download as PNG / Print) ---- */
async function tokenPNG(t: TokenRecord): Promise<string> {
  const c = await drawTokenCanvas(t);
  return c.toDataURL('image/png');
}

ACTIONS.tokenDownload = async (btn, [id]) => {
  const t = S.tokens.find((x) => x.id === id);
  if (!t) return;
  const b = btn as HTMLButtonElement;
  b.disabled = true;
  try {
    const url = await tokenPNG(t);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Karachi-Bites-Token-${t.code}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('Token saved as PNG.');
  } catch {
    toast('Could not render the token image.', 'err');
  }
  b.disabled = false;
};

ACTIONS.tokenPrint = async (_btn, [id]) => {
  const t = S.tokens.find((x) => x.id === id);
  if (!t) return;
  const url = await tokenPNG(t);
  const z = $('#print-zone');
  if (!z) return;
  z.innerHTML = `<img alt="Deal token ${esc(t.code)}" src="${url}">`;
  const im = $<HTMLImageElement>('img', z);
  const go = () => setTimeout(() => window.print(), 50);
  if (im?.complete) go();
  else if (im) im.onload = go;
};

ACTIONS.tokenCopy = async (_btn, [id]) => {
  const t = S.tokens.find((x) => x.id === id);
  if (!t) return;
  try {
    await navigator.clipboard.writeText(t.code);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = t.code;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // ignore
    }
    ta.remove();
  }
  toast(`Copied ${t.code}`);
};

/* =====================================================================
   PAGE C — HOW IT WORKS
   ===================================================================== */
PAGES.how = {
  title: () => 'How it works',
  render() {
    const r = S.restaurants[0];
    const b = r && r.branches[0];
    const tick = `<li>${icon('check', 18)}`;
    return `
    <section class="pg-hero"><div class="wrap"><div>
      <p class="eyebrow">The method &nbsp;/&nbsp; Four ideas, one table</p>
      <h1>Know before<br><span class="o">you go.</span></h1>
      <p class="lede">Karachi-Bites replaces guesswork with facts: when a place is open, what the room feels like in 3D, what a table will cost, which bank cards save you money, and what real diners actually paid.</p></div>
      <div class="deal-coin-stage" id="dealCoin3D" aria-label="Interactive 3D guide medallion"></div>
    </div></section>
    <div class="wrap">
      <section class="chap rv"><div class="cn" aria-hidden="true">01</div>
        <div class="tx"><h2>Curated, never crowded.</h2>
          <p>We list authentic dining spots across Karachi, from Do Darya's charcoal grills over the Arabian Sea to DHA's specialty cafes. Each listing is built by hand, not scraped, so the details you see are the ones you can rely on.</p>
          <p>Verified timings show whether each branch is open right now. One tap lets you walk inside an interactive 3D dining room, open Google Maps for navigation, or place a direct Foodpanda order.</p>
          <ul>${tick} Branch-by-branch opening and closing hours</li>${tick} Interactive 3D walk-in previews for every venue</li>${tick} Google Maps, Foodpanda and direct phone in one place</li></ul></div>
        <div class="vis"><div class="vis-box dk">
          <p class="eyebrow" style="margin-bottom:.8rem">Branch snapshot</p>
          ${(r ? r.branches : []).slice(0, 3).map((x) => {
            const o = isOpen(x);
            return `<div class="vb-row"><span><b>${esc(x.name)}</b><br><small style="color:var(--sand)">${hoursText(x)}</small></span><span class="status ${o ? '' : 'closed'}"><i></i>${o ? 'Open now' : 'Closed'}</span></div>`;
          }).join('')}
          <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1rem"><span class="tag">${icon('cube', 14)} Walk in 3D</span><span class="tag">${icon('map', 14)} Google Maps</span><span class="tag">${icon('bag', 14)} Foodpanda</span></div>
        </div></div></section>
      <section class="chap rv"><div class="cn" aria-hidden="true">02</div>
        <div class="tx"><h2>No more budget surprises.</h2>
          <p>Every restaurant page includes a per-person bill estimator. Pick your group size, anywhere from one diner to twenty-plus, and the estimated total updates instantly in rupees.</p>
          <p>It also shows what the same table could cost once the restaurant's own bank offer and a Karachi-Bites sponsor discount are applied, so you can decide where to eat with the final number in mind.</p>
          <ul>${tick} Average spend per person set by our editors</li>${tick} Live total for 1 to 20+ persons</li>${tick} Best-case saving shown after stacked offers</li></ul></div>
        <div class="vis"><div class="vis-box sg"><p class="eyebrow" style="margin-bottom:.8rem">Estimator preview</p>
          <div class="vb-row"><span>Persons</span><b>6</b></div><div class="vb-row"><span>Average per person</span><b>PKR 2,600</b></div>
          <div class="vb-big" style="margin:1rem 0 .2rem">PKR 15,600</div><span class="lbl">Estimated total bill</span>
          <div class="mini-bars" aria-hidden="true">${[30, 45, 55, 70, 85, 100].map((h, i) => `<i style="height:${h}%;animation-delay:${i * 0.08}s"></i>`).join('')}</div></div></div></section>
      <section class="chap rv"><div class="cn" aria-hidden="true">03</div>
        <div class="tx"><h2>Stack the discounts. Show the token.</h2>
          <p>Many restaurants run bank-card offers of their own. On top of that, our sponsor banks add exclusive Karachi-Bites discounts. We show both clearly, side by side, so you always know where each saving comes from.</p>
          <p>Choose a restaurant, a branch and your group size. If a live group deal matches, avail it with your bank card and we mint a unique referral token. Download it as a PNG or print it, then present it at the table.</p>
          <ul>${tick} Restaurant offers and sponsor offers shown separately</li>${tick} Group deals matched to branch and head-count</li>${tick} Unique referral code, valid for ${TOKEN_DAYS} days</li></ul></div>
        <div class="vis"><div class="vis-box"><p class="eyebrow" style="margin-bottom:1rem">Stacking example</p><div class="pipeline">
          <div class="pipe"><i>1</i><div><b>Restaurant offer: 20% off</b><small>Bank card offer from the restaurant</small></div></div>
          <div class="pipe"><i>2</i><div><b>Sponsor extra: 15% off</b><small>Exclusive Karachi-Bites reward</small></div></div>
          <div class="pipe"><i>3</i><div><b>Token: KB-7H2K-9QXA</b><small>Show at the table, redeem on the bill</small></div></div></div></div></div></section>
      <section class="chap rv"><div class="cn" aria-hidden="true">04</div>
        <div class="tx"><h2>Reviews with receipts.</h2>
          <p>A star rating alone doesn't tell you much. Every Karachi-Bites review carries real diner metrics: the date and time of the visit, the branch, the group size, the total bill paid and one recommended dish.</p>
          <p>Together they turn opinions into context. You can see whether a table of four really spent PKR 7,000, and which dish regulars swear by. Reviews appear in a clear feed and our editors remove spam.</p>
          <ul>${tick} Bill paid, group size and branch on every review</li>${tick} One recommended dish per diner</li>${tick} Averages that show real spend, not only stars</li></ul></div>
        <div class="vis"><div class="vis-box dk"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.8rem"><b>Sana F.</b>${stars(5)}</div><b style="font-size:1.3rem;letter-spacing:-.02em">Saved a lot with the group offer</b>
          <div class="rv-meta" style="margin-top:1rem"><div><small>Branch</small><b>${b ? esc(b.name) : 'DHA Phase 7'}</b></div><div><small>Group</small><b>4 persons</b></div><div><small>Bill paid</small><b>PKR 6,100</b></div><div class="dish"><small>Recommended</small><b>Salted Caramel Cone</b></div></div></div></div></section>
    </div>
    <section class="journey"><div class="wrap"><p class="eyebrow">Token journey</p><h2>From card to table in three steps.</h2>
      <div class="jgrid"><div class="jstep rv"><b class="n">01</b><h3>Pick your table</h3><p>Choose the restaurant, the branch and how many people are dining.</p></div>
      <div class="jstep rv" style="--d:.08s"><b class="n">02</b><h3>Match a deal</h3><p>We check every live group deal and surface the best one for your group size and bank.</p></div>
      <div class="jstep rv" style="--d:.16s"><b class="n">03</b><h3>Show the token</h3><p>Enter your bank and a card identifier, then save the pass as PNG or print it for the table.</p></div></div></div></section>
    <section class="section"><div class="wrap" style="max-width:900px"><div class="blk-head"><span class="n">FAQ</span><h2>Good questions</h2></div>
      <div class="faq">
        <details><summary>Is the deal token a payment?${icon('plus', 22)}</summary><p>No. The token is a pass that shows your group qualifies for a bank-card discount. You still pay the restaurant directly with your eligible card.</p></details>
        <details><summary>Do I enter my full card number?${icon('plus', 22)}</summary><p>Never. We only ask for the first six or the last four digits, so restaurant staff can match the token to your card. We never ask for expiry dates or PINs.</p></details>
        <details><summary>How long is a token valid?${icon('plus', 22)}</summary><p>Tokens stay valid for ${TOKEN_DAYS} days from the time they are issued. The validity status is printed on the pass itself.</p></details>
        <details><summary>Who can write reviews?${icon('plus', 22)}</summary><p>Any diner who has visited. To keep reviews useful, each one includes the visit time, branch, group size, bill paid and a recommended dish.</p></details>
      </div></div></section>
    <section class="band"><div class="wrap band-in"><div><h2>Ready to eat <span>smarter?</span></h2><p>Start with a restaurant, then see what your table can save.</p><div class="cta-row"><button class="btn btn-lg btn-sage" data-act="go:explore">Browse restaurants ${icon('arrow', 20, 'go')}</button><button class="btn btn-lg btn-dark" data-act="go:deals">Get a deal token</button></div></div>
      <div class="band-art" aria-hidden="true"><div class="tk"><small><span>Karachi-Bites</span><span>Deal token</span></small><b>35%</b><small><span>KB-7H2K-9QXA</span><span>Valid</span></small></div></div></div></section>`;
  },
  mount() {
    initDealCoin3D(4, 'Easy Steps');
  },
};

/* =====================================================================
   HIDDEN ADMIN CONSOLE — stealth access only (Ctrl+Shift+S)
   ===================================================================== */
type AdminTab = 'overview' | 'restaurants' | 'seating' | 'discounts' | 'reviews' | 'users';
const AD: {
  tab: AdminTab;
  discRest: string;
  seatRest: string;
  seatZone: 'all' | WalkZoneKey;
  seatQ: string;
  revRest: string;
  revQ: string;
  open: boolean;
} = {
  tab: 'overview',
  discRest: '',
  seatRest: '',
  seatZone: 'all',
  seatQ: '',
  revRest: 'all',
  revQ: '',
  open: false,
};

const adminAuthed = (): boolean => sessionStorage.getItem(SS_ADMIN) === '1';

sessionStorage.removeItem(SS_ADMIN);

function adminOpen(): void {
  if (AD.open) return;
  if (document.querySelector('.walk-ov')) walkClose();
  sessionStorage.removeItem(SS_ADMIN);
  loginModal();
}

function loginModal(): void {
  if (modals.some((m) => m.dataset.login)) return;
  const m = openModal({
    title: 'Admin Login',
    eyebrow: 'Restricted area',
    body: `
    <form data-form="login" novalidate>
      <div class="form-grid">
        <div class="field full"><label for="lg-u">Username</label><input id="lg-u" name="u" class="input" autocomplete="off" autocapitalize="off" spellcheck="false" value=""></div>
        <div class="field full"><label for="lg-p">Password</label><input id="lg-p" name="p" type="password" class="input" autocomplete="off" value=""></div>
      </div>
      <div class="modal-foot"><button type="button" class="btn" data-close-modal>Cancel</button><button class="btn btn-dark" type="submit">${icon('lock', 18)} Unlock</button></div>
    </form>`,
  });
  m.dataset.login = '1';
}

FORMS.login = (form) => {
  clearErrs(form);
  const fu = field(form, 'u');
  const fp = field(form, 'p');
  if (fu.value.trim() === ADMIN_USER && fp.value === ADMIN_PASS) {
    sessionStorage.setItem(SS_ADMIN, '1');
    closeModal(form.closest<HTMLElement>('.modal-wrap'));
    showAdmin();
  } else {
    fieldErr(fp, 'Those credentials do not match.');
    const mo = form.closest<HTMLElement>('.modal');
    if (mo) {
      mo.classList.remove('shake');
      void mo.offsetWidth;
      mo.classList.add('shake');
    }
    fp.value = '';
    fp.focus();
  }
};

function showAdmin(): void {
  if (!adminAuthed()) {
    loginModal();
    return;
  }
  AD.open = true;
  if (!AD.discRest && S.restaurants[0]) AD.discRest = S.restaurants[0].id;
  if (!AD.seatRest && S.restaurants[0]) AD.seatRest = S.restaurants[0].id;
  const root = $('#admin-root');
  if (!root) return;
  root.classList.add('open');
  root.setAttribute('aria-hidden', 'false');
  lockScroll();
  renderAdmin();
}

function closeAdmin(): void {
  sessionStorage.removeItem(SS_ADMIN);
  if (!AD.open) return;
  AD.open = false;
  const root = $('#admin-root');
  if (!root) return;
  root.classList.remove('open');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
  unlockScroll();
  route(true);
}

const ADTABS: [AdminTab, string, string][] = [
  ['overview', 'Overview', 'grid'],
  ['restaurants', 'Restaurants', 'utensils'],
  ['seating', '3D Seats & Vouchers', 'cube'],
  ['discounts', 'Discounts & deals', 'tag'],
  ['reviews', 'Reviews', 'chat'],
  ['users', 'Users & activity', 'users'],
];

const admHead = (t: string, p?: string, act = ''): string =>
  `<div class="adm-h"><div><h2>${t}</h2>${p ? `<p>${p}</p>` : ''}</div>${act}</div>`;

function usersRegistry(): { name: string; reviews: Review[]; tokens: TokenRecord[]; restaurants: Restaurant[] }[] {
  const m = new Map<string, { name: string; reviews: Review[]; tokens: TokenRecord[]; restaurants: Restaurant[] }>();
  const get = (n: string) => {
    const k = n.trim().toLowerCase();
    if (!m.has(k)) m.set(k, { name: n.trim(), reviews: [], tokens: [], restaurants: [] });
    return m.get(k)!;
  };
  S.reviews.forEach((r) => get(r.name).reviews.push(r));
  S.tokens.forEach((t) => get(t.name).tokens.push(t));
  S.restaurants.filter((r) => r.submittedBy).forEach((r) => get(r.submittedBy!).restaurants.push(r));
  return [...m.values()];
}

function adOverview(): string {
  const users = usersRegistry();
  const ev = [
    ...S.reviews.map((r) => ({
      t: r.createdAt,
      i: 'chat',
      x: `<b>${esc(r.name)}</b> reviewed ${esc(RS(r.restId)?.name || 'a removed place')} (${r.rating}/5)`,
    })),
    ...S.tokens.map((k) => ({
      t: k.issuedAt,
      i: 'ticket',
      x: `<b>${esc(k.name)}</b> ${k.source === 'walk3d' ? 'booked 3D seating' : 'generated voucher'} ${esc(k.code)} (${k.pct}%) at ${esc(k.restName)}${k.seating ? ` &mdash; ${esc(k.seating)}` : ''}`,
    })),
    ...S.restaurants
      .filter((r) => r.createdAt)
      .map((r) => ({
        t: r.createdAt!,
        i: 'plus',
        x: `<b>${esc(r.submittedBy || 'Guest Diner')}</b> submitted new restaurant <b>${esc(r.name)}</b>`,
      })),
  ]
    .sort((a, b) => b.t - a.t)
    .slice(0, 10);
  const stats: [string, number][] = [
    ['Restaurants', S.restaurants.length],
    ['Branches', S.restaurants.reduce((n, r) => n + r.branches.length, 0)],
    ['Active deals', S.deals.filter((d) => d.active).length],
    ['Reviews', S.reviews.length],
    ['Tokens issued', S.tokens.length],
    ['Unique users', users.length],
  ];
  return (
    admHead('Overview', 'Everything the public site shows, in one place. Changes sync instantly.') +
    `<div class="stats">${stats.map(([l, v]) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`).join('')}</div>
  <h3 class="adm-sub">Recent activity</h3><div class="activity">${ev.map((e) => `<div class="act-i">${icon(e.i, 18)}<span>${e.x}</span><time>${fmtDT(e.t)}</time></div>`).join('') || '<div class="empty"><p>No activity yet.</p></div>'}</div>
  <div style="margin-top:2rem;display:flex;gap:.8rem;flex-wrap:wrap"><button class="btn" data-act="adReset">${icon('reset', 18)} Reset to demo data</button></div>`
  );
}

function adRestaurants(): string {
  return (
    admHead(
      'Restaurants & cafes',
      'Add, edit or remove listings. Cover images can be uploaded or linked.',
      `<button class="btn btn-primary" data-act="adResAdd">${icon('plus', 18)} Add restaurant</button>`
    ) +
    `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Cover</th><th>Restaurant</th><th>Branches</th><th>Avg. bill</th><th>Offers</th><th>Rating</th><th>Actions</th></tr></thead><tbody>
  ${S.restaurants
    .map((r) => {
      const { avg, count } = ratingOf(r.id);
      return `<tr><td><img class="thumb" src="${esc(r.cover)}" alt="" onerror="this.style.visibility='hidden'"></td><td><b>${esc(r.name)}</b>${r.createdAt ? `<br><small style="color:var(--gold-bright);display:inline-flex;align-items:center;gap:4px"><svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg> Added ${fmtDT(r.createdAt)} by ${esc(r.submittedBy || 'Guest')}</small>` : ''}<small>${esc(r.category)} &middot; ${esc(r.cuisines.join(', '))}</small></td><td>${r.branches.map((b) => `<span class="ln">${esc(b.name)}</span>`).join('')}</td><td>${fmt(r.avgBill)}</td><td>${r.restDiscounts.length} restaurant<br>${r.sponsorDiscounts.length} sponsor<br>${dealsOf(r.id).length} deals</td><td>${count ? avg.toFixed(1) + ' (' + count + ')' : '—'}</td><td><div class="acts"><button class="btn btn-sm" data-act="adResEdit:${r.id}">${icon('edit', 16)} Edit</button><button class="btn btn-sm btn-dark" data-act="adResDel:${r.id}">${icon('trash', 16)}</button></div></td></tr>`;
    })
    .join('') || '<tr><td colspan="7">No restaurants yet.</td></tr>'}
  </tbody></table></div>`
  );
}

function discList(kind: 'rest' | 'sponsor', r: Restaurant): string {
  const list = kind === 'rest' ? r.restDiscounts : r.sponsorDiscounts;
  return `<div class="panel" style="padding:1.2rem"><div class="adm-sub"><span>${kind === 'rest' ? 'Restaurant bank discounts' : 'Karachi-Bites sponsor discounts'}</span><button class="btn btn-sm btn-primary" data-act="adDiscAdd:${kind}">${icon('plus', 16)} Add</button></div>
  ${list
    .map(
      (d) =>
        `<div class="item-row">${bankLogo(d, 44)}<div><b>${esc(d.bank)}</b><small>${esc(d.note || '—')}</small></div><div class="acts"><span class="pc">${d.pct}%</span><button class="btn btn-sm" data-act="adDiscEdit:${kind}:${d.id}" aria-label="Edit">${icon('edit', 16)}</button><button class="btn btn-sm btn-dark" data-act="adDiscDel:${kind}:${d.id}" aria-label="Delete">${icon('trash', 16)}</button></div></div>`
    )
    .join('') || '<div class="empty" style="padding:1.5rem"><p style="margin:0">None yet.</p></div>'}</div>`;
}

function adDiscounts(): string {
  const r = RS(AD.discRest) || S.restaurants[0];
  if (r) AD.discRest = r.id;
  const brn = (d: Deal) =>
    d.branchId === 'all' ? 'All branches' : RS(d.restId)?.branches.find((b) => b.id === d.branchId)?.name || '—';
  return (
    admHead(
      'Discounts & deals',
      'Restaurant-direct offers, Karachi-Bites sponsor offers and the group deals that power the token generator.'
    ) +
    (r
      ? `<div class="adm-toolbar"><div class="field"><label for="ad-dr">Restaurant</label><select id="ad-dr" class="select" data-bind="adDiscRest">${S.restaurants.map((x) => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div></div>
  <div class="adm-grid2">${discList('rest', r)}${discList('sponsor', r)}</div>`
      : '<div class="empty"><p>Add a restaurant first.</p></div>') +
    `<div class="adm-sub"><span>Group deals (feed the token generator)</span><button class="btn btn-primary" data-act="adDealAdd" ${S.restaurants.length ? '' : 'disabled'}>${icon('plus', 18)} Create group deal</button></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Restaurant</th><th>Branch</th><th>Rule</th><th>Deal</th><th>Discount</th><th>Eligible cards</th><th>Status</th><th>Actions</th></tr></thead><tbody>
  ${S.deals
    .map(
      (d) =>
        `<tr><td><b>${esc(RS(d.restId)?.name || '(removed)')}</b></td><td>${esc(brn(d))}</td><td>${d.mode === 'exact' ? 'Exactly' : 'At least'} ${d.persons}</td><td>${esc(d.title)}</td><td><b>${d.pct}%</b></td><td>${esc(d.banks.join(', ') || 'Any')}</td><td><button class="tk-chip ${d.active ? 'ok' : 'used'}" data-act="adDealToggle:${d.id}" title="Toggle status">${d.active ? 'Active' : 'Paused'}</button></td><td><div class="acts"><button class="btn btn-sm" data-act="adDealEdit:${d.id}">${icon('edit', 16)}</button><button class="btn btn-sm btn-dark" data-act="adDealDel:${d.id}">${icon('trash', 16)}</button></div></td></tr>`
    )
    .join('') || '<tr><td colspan="8">No group deals yet.</td></tr>'}
  </tbody></table></div>`
  );
}

function revRows(): string {
  const q = AD.revQ.trim().toLowerCase();
  const list = [...S.reviews]
    .filter(
      (v) =>
        (AD.revRest === 'all' || v.restId === AD.revRest) &&
        (!q || [v.name, v.title, v.body, v.dish].join(' ').toLowerCase().includes(q))
    )
    .sort((a, b) => b.createdAt - a.createdAt);
  return (
    list
      .map(
        (v) =>
          `<tr><td style="white-space:nowrap">${fmtDT(v.createdAt)}</td><td><b>${esc(v.name)}</b></td><td><b>${esc(RS(v.restId)?.name || '(removed)')}</b><small>${esc(branchLabel(v))}</small></td><td>${stars(v.rating)}<small>${v.rating}/5</small></td><td style="min-width:240px"><b>${esc(v.title)}</b><small>${esc(v.body.length > 140 ? v.body.slice(0, 140) + '…' : v.body)}</small></td><td>${fmt(v.bill)}<small>${v.persons} persons &middot; ${esc(v.dish)}</small></td><td><button class="btn btn-sm btn-dark" data-act="adRevDel:${v.id}">${icon('trash', 16)} Delete</button></td></tr>`
      )
      .join('') || '<tr><td colspan="7">No reviews match.</td></tr>'
  );
}

function adReviews(): string {
  return (
    admHead(
      'Reviews moderation',
      `${S.reviews.length} review${S.reviews.length === 1 ? '' : 's'} across all restaurants. Remove spam or inappropriate posts with one click.`
    ) +
    `<div class="adm-toolbar"><div class="field"><label for="rv-f">Restaurant</label><select id="rv-f" class="select" data-bind="adRevRest"><option value="all">All restaurants</option>${S.restaurants.map((r) => `<option value="${r.id}" ${AD.revRest === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
  <div class="field" style="flex:1"><label for="rv-q">Search</label><input id="rv-q" class="input" data-bind="adRevQ" value="${esc(AD.revQ)}" placeholder="Name, title or text"></div></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Posted</th><th>Reviewer</th><th>Restaurant</th><th>Rating</th><th>Review</th><th>Bill &amp; dish</th><th></th></tr></thead><tbody id="revTbl">${revRows()}</tbody></table></div>`
  );
}

function adUsers(): string {
  const users = usersRegistry().sort(
    (a, b) =>
      b.reviews.length + b.tokens.length + b.restaurants.length -
        (a.reviews.length + a.tokens.length + a.restaurants.length) || a.name.localeCompare(b.name)
  );
  const redeemed = S.tokens.filter((t) => t.status === 'redeemed').length;
  const stats: [string, number][] = [
    ['Unique users', users.length],
    ['Reviews', S.reviews.length],
    ['Tokens issued', S.tokens.length],
    ['User places', S.restaurants.filter((r) => r.createdAt).length],
  ];
  return (
    admHead('Users & activity', 'Everyone who has reviewed a restaurant, submitted a place or generated a deal token on this site.') +
    `<div class="stats">${stats.map(([l, v]) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`).join('')}</div>
  <div class="tbl-wrap"><table class="tbl" style="min-width:860px"><thead><tr><th>User</th><th>Reviewed &amp; added places</th><th>Bill &amp; rating summary</th><th>Deal tokens</th></tr></thead><tbody>
  ${users
    .map((u) => {
      const n = u.reviews.length;
      const avg = n ? u.reviews.reduce((s, r) => s + r.rating, 0) / n : 0;
      const bill = u.reviews.reduce((s, r) => s + r.bill, 0);
      const restCount = u.restaurants.length;
      return `<tr><td><b>${esc(u.name)}</b><small>${n} review${n === 1 ? '' : 's'} &middot; ${u.tokens.length} token${u.tokens.length === 1 ? '' : 's'}${restCount ? ` &middot; ${restCount} added place${restCount === 1 ? '' : 's'}` : ''}</small></td>
    <td>${[
      ...u.reviews.map((r) => `<span class="ln">${esc(RS(r.restId)?.name || '(removed)')} <small style="display:inline">&mdash; ${esc(branchLabel(r))}</small></span>`),
      ...u.restaurants.map((r) => `<span class="ln" style="color:var(--gold-bright)"><svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg> Added place: <b>${esc(r.name)}</b> <small style="display:inline">(${fmtDT(r.createdAt || 0)})</small></span>`),
    ].join('') || '<small>—</small>'}</td>
    <td>${n ? `<b>${avg.toFixed(1)}</b> avg rating<small>${fmt(bill)} total bills</small>` : '<small>—</small>'}</td>
    <td>${u.tokens
      .map((t) => {
        const s = tokenStatus(t);
        return `<span class="tk-chip ${s.ok ? 'ok' : 'used'}">${esc(t.code)} &middot; ${t.pct}% &middot; ${s.label} ${
          t.status === 'redeemed'
            ? `<button data-act="adTokToggle:${t.id}">undo</button>`
            : s.ok
              ? `<button data-act="adTokToggle:${t.id}">mark redeemed</button>`
              : ''
        } <button data-act="adTokEdit:${t.id}">edit</button> <button data-act="adTokDel:${t.id}">revoke</button></span><small style="margin-bottom:.4rem">${esc(t.restName)} — ${esc(t.branchName)}${t.seating ? ` &middot; ${esc(t.seating)}` : ''} &middot; ${esc(t.bank)} &middot; ${t.persons} persons${t.phone ? ` &middot; ${esc(t.phone)}` : ''} &middot; ${fmtDT(t.issuedAt)}</small>`;
      })
      .join('') || '<small>—</small>'}</td></tr>`;
    })
    .join('') || '<tr><td colspan="4">No users yet.</td></tr>'}
  </tbody></table></div>`
  );
}

function seatRows(r: Restaurant): string {
  const q = AD.seatQ.trim().toLowerCase();
  const list = getWalkTableBlueprint(r)
    .map((bp) => getEffectiveWalkTable(r, bp))
    .filter((eff) => {
      if (AD.seatZone !== 'all' && eff.bp.z !== AD.seatZone) return false;
      if (!q) return true;
      const label = eff.bp.z === 'bar' ? `bar spot ${eff.bp.id}` : `table ${eff.bp.id}`;
      const hay = [
        label,
        String(eff.bp.id),
        walkZoneLabel(r, eff.bp.z),
        eff.override?.note || '',
        ...eff.bookings.flatMap((b) => [b.name, b.phone || '', b.code, b.bank, b.dealTitle, b.seating || '']),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

  return (
    list
      .map((eff) => {
        const { bp, override, bookings, activeBooking, seats, removed, isBooked, stateKind } = eff;
        const isBar = bp.z === 'bar';
        const maxCap = isBar ? 4 : 8;
        const spotName = isBar ? `Bar Spot ${bp.id}` : `Table ${bp.id}`;
        const statusChip =
          stateKind === 'removed'
            ? '<span class="tk-chip off">Removed from 3D</span>'
            : stateKind === 'booked_user'
              ? '<span class="tk-chip warn">Booked · Walk-3D (Full)</span>'
              : stateKind === 'reserved_admin'
                ? '<span class="tk-chip warn">Reserved / Held (Full)</span>'
                : stateKind === 'partial'
                  ? `<span class="tk-chip ok">Partial (${eff.remainingCount}/${seats} free)</span>`
                  : `<span class="tk-chip ok">Available (${seats}/${seats} free)</span>`;

        const seatPillsHtml = removed
          ? ''
          : `<div class="seat-pills">${Array.from({ length: seats }, (_, idx) => {
              const n = idx + 1;
              const isUser = eff.userBookedSeats.includes(n);
              const isHeld = eff.adminHeldSeats.includes(n);
              const cls = isUser ? 'seat-pill user' : isHeld ? 'seat-pill held' : 'seat-pill';
              const lbl = isUser ? `S${n} · User` : isHeld ? `S${n} · Held` : `S${n}`;
              const title = isUser
                ? `Seat ${n} booked by customer — click to remove from bookings`
                : isHeld
                  ? `Seat ${n} held by Admin — click to make free`
                  : `Seat ${n} remaining/free — click to mark Booked/Held`;
              return `<button type="button" class="${cls}" data-act="adSeatToggleSeat:${bp.id}:${n}" title="${title}">${lbl}</button>`;
            }).join('')}</div><span class="seat-rem">${eff.remainingCount} of ${seats} remaining &middot; ${eff.bookedSeats.length} booked</span>`;

        let whoHtml = '';
        if (bookings.length) {
          whoHtml = bookings
            .map((bk) => {
              const seatNums =
                bk.seatNumbers && bk.seatNumbers.length
                  ? bk.seatNumbers.map((s) => `Seat ${pad(s)}`).join(', ')
                  : bk.seating || `${bk.persons} seats`;
              const menuNote =
                bk.menuItems && bk.menuItems.length
                  ? `<small>Pre-order: ${bk.menuItems.length} item(s) &middot; ${fmt(bk.discountedTotal || bk.subtotal || 0)}</small>`
                  : '';
              return `<div style="padding-bottom:.45rem;margin-bottom:.45rem;border-bottom:1px dashed rgba(230,185,110,.2)"><b>${esc(bk.name)}</b>${bk.phone ? `<small>${esc(bk.phone)}</small>` : ''}<small>${esc(bk.branchName)}${bk.visitDate ? ` &middot; ${esc(bk.visitDate)}` : ''}${bk.visitTime ? ` ${esc(bk.visitTime)}` : ''}</small><small>${bk.persons} guests (${esc(seatNums)})</small>${menuNote}${bk.occasion || bk.note ? `<small>${esc([bk.occasion, bk.note].filter(Boolean).join(' · '))}</small>` : ''}</div>`;
            })
            .join('');
          if (eff.adminHeldSeats.length) {
            whoHtml += `<small>Admin held seats: ${eff.adminHeldSeats.map((s) => `S${s}`).join(', ')}</small>`;
          }
        } else if (stateKind === 'reserved_admin' || eff.adminHeldSeats.length) {
          whoHtml = `<small>${esc(override?.note || 'Held on 3D floor plan (click seat pill or Free All Seats to open)')}</small>`;
        } else if (removed) {
          whoHtml = `<small>Hidden from 3D floor &amp; zone counts</small>`;
        } else {
          whoHtml = `<small>Open for Walk-3D booking${override?.note ? ` &middot; ${esc(override.note)}` : ''}</small>`;
        }

        let voucherHtml = '<small>—</small>';
        if (bookings.length) {
          voucherHtml = bookings
            .map((bk) => {
              const ts = tokenStatus(bk);
              return `<div style="padding-bottom:.45rem;margin-bottom:.45rem;border-bottom:1px dashed rgba(230,185,110,.2)"><span class="tk-chip ${ts.ok ? 'ok' : 'used'}">${esc(bk.code)} &middot; ${bk.pct}% &middot; ${ts.label} ${
                bk.status === 'redeemed'
                  ? `<button data-act="adTokToggle:${bk.id}">undo</button>`
                  : ts.ok
                    ? `<button data-act="adTokToggle:${bk.id}">redeem</button>`
                    : ''
              }</span><small>${esc(bk.bank)} &middot; ${esc(bk.dealTitle)}</small><div class="acts" style="margin-top:.3rem"><button class="btn btn-sm" data-act="adTokUnseat:${bk.id}">Remove from bookings</button><button class="btn btn-sm" data-act="adTokEdit:${bk.id}">Edit</button><button class="btn btn-sm btn-dark" data-act="adTokDel:${bk.id}">Revoke</button></div></div>`;
            })
            .join('');
        }

        const actsHtml = removed
          ? `<button class="btn btn-sm btn-sage" data-act="adSeatStatus:${bp.id}:default">${icon('check', 16)} Keep / Restore</button>`
          : `<button class="btn btn-sm" data-act="adSeatModal:${bp.id}:${activeBooking ? 'edit' : 'book'}">${icon('edit', 16)} ${activeBooking ? 'Edit' : 'Book & Voucher'}</button>
             ${eff.remainingCount > 0 ? `<button class="btn btn-sm" data-act="adSeatStatus:${bp.id}:reserved">Hold All</button>` : ''}
             ${eff.bookedSeats.length > 0 || isBooked ? `<button class="btn btn-sm btn-sage" data-act="adSeatFree:${bp.id}">${icon('check', 16)} Free All Seats</button>` : ''}
             <button class="btn btn-sm btn-dark" data-act="adSeatStatus:${bp.id}:removed" title="Remove from 3D">${icon('trash', 16)} Remove</button>`;

        return `<tr>
          <td><b>${esc(spotName)}</b> ${isBar ? '<span class="tk-chip bar">Bar</span>' : ''}${bp.y ? '<span class="tk-chip">Rooftop</span>' : ''}<small>${esc(walkZoneLabel(r, bp.z))}</small>${override?.note ? `<small>${esc(override.note)}</small>` : ''}</td>
          <td><div class="cap-ctrl"><button type="button" class="btn btn-sm" data-act="adSeatCap:${bp.id}:-1" ${removed || seats <= 1 ? 'disabled' : ''} aria-label="Decrease seats">&minus;</button><strong>${seats} ${seats === 1 ? 'seat' : 'seats'}</strong><button type="button" class="btn btn-sm" data-act="adSeatCap:${bp.id}:1" ${removed || seats >= maxCap ? 'disabled' : ''} aria-label="Increase seats">+</button></div>${seatPillsHtml}</td>
          <td>${statusChip}</td>
          <td style="min-width:210px">${whoHtml}</td>
          <td style="min-width:220px">${voucherHtml}</td>
          <td><div class="acts">${actsHtml}</div></td>
        </tr>`;
      })
      .join('') || '<tr><td colspan="6">No tables or bar seats match this filter.</td></tr>'
  );
}

function voucherLedgerRows(r: Restaurant): string {
  const q = AD.seatQ.trim().toLowerCase();
  const list = S.tokens
    .filter((t) => {
      if (t.restId !== r.id) return false;
      if (!q) return true;
      return [t.code, t.name, t.phone || '', t.bank, t.dealTitle, t.seating || '', String(t.tableId || '')]
        .join(' ')
        .toLowerCase()
        .includes(q);
    })
    .sort((a, b) => b.issuedAt - a.issuedAt);

  return (
    list
      .map((t) => {
        const s = tokenStatus(t);
        const spot = t.tableId ? `${t.zone === 'bar' ? 'Bar Spot' : 'Table'} ${t.tableId}` : 'Unassigned';
        return `<tr>
          <td><span class="tk-chip ${s.ok ? 'ok' : 'used'}">${esc(t.code)} &middot; ${s.label}</span><small>${fmtDT(t.issuedAt)}</small></td>
          <td><b>${esc(t.name)}</b>${t.phone ? `<small>${esc(t.phone)}</small>` : ''}<small>${t.persons} ${t.persons === 1 ? 'guest' : 'guests'}${t.visitDate ? ` &middot; ${esc(t.visitDate)}` : ''}${t.visitTime ? ` ${esc(t.visitTime)}` : ''}</small></td>
          <td><b>${esc(spot)}</b><small>${esc(t.branchName)}${t.seating ? ` &middot; ${esc(t.seating)}` : ''}</small></td>
          <td><b>${t.pct}% off</b><small>${esc(t.bank)} &middot; ${esc(t.dealTitle)}</small></td>
          <td>${t.menuItems?.length ? `<b>${fmt(t.discountedTotal || t.subtotal || 0)}</b><small>${t.menuItems.length} item(s)</small>` : '<small>Voucher only</small>'}</td>
          <td><div class="acts">${t.tableId ? `<button class="btn btn-sm" data-act="adTokUnseat:${t.id}">Remove from bookings</button>` : ''}<button class="btn btn-sm" data-act="adTokToggle:${t.id}">${t.status === 'redeemed' ? 'Set Active' : 'Redeem'}</button><button class="btn btn-sm" data-act="adTokEdit:${t.id}">${icon('edit', 16)} Edit</button><button class="btn btn-sm btn-dark" data-act="adTokDel:${t.id}">${icon('trash', 16)} Revoke</button></div></td>
        </tr>`;
      })
      .join('') || '<tr><td colspan="6">No vouchers issued for this restaurant yet.</td></tr>'
  );
}

function adSeating(): string {
  const r = RS(AD.seatRest) || S.restaurants[0];
  if (r) AD.seatRest = r.id;
  if (!r) return admHead('3D Seats & Vouchers', 'Add a restaurant first.');

  const all = getWalkTableBlueprint(r).map((bp) => getEffectiveWalkTable(r, bp));
  const active = all.filter((x) => !x.removed);
  const avail = active.filter((x) => x.isAvailable);
  const booked = active.filter((x) => x.isBooked);
  const removed = all.filter((x) => x.removed);
  const barAll = active.filter((x) => x.bp.z === 'bar');
  const barRemainingSeats = barAll.reduce((n, x) => n + x.remainingCount, 0);
  const barTotalSeats = barAll.reduce((n, x) => n + x.seats, 0);
  const totalSeats = active.reduce((n, x) => n + x.seats, 0);
  const totalRemainingSeats = active.reduce((n, x) => n + x.remainingCount, 0);
  const totalBookedSeats = active.reduce((n, x) => n + x.bookedSeats.length, 0);
  const zonesPresent = [...new Set(all.map((x) => x.bp.z))];
  const restTokens = S.tokens.filter((t) => t.restId === r.id);

  const stats: [string, string | number][] = [
    ['Remaining Free Seats', `${totalRemainingSeats} / ${totalSeats}`],
    ['Booked / Held Seats', totalBookedSeats],
    ['Open / Partial Spots', avail.length],
    ['Full / Held Spots', booked.length],
    ['Bar Seats Free', `${barRemainingSeats} / ${barTotalSeats}`],
    ['Removed from 3D', removed.length],
    ['Issued Vouchers', restTokens.length],
  ];

  return (
    admHead(
      '3D Seats, Bar Counter & Vouchers',
      'Click any individual seat pill (S1, S2...) to mark it Booked/Held or release it from user bookings. Full tables or single bookings can also be removed from Bookings.',
      `<div class="acts">${
        removed.length
          ? `<button class="btn btn-sage" data-act="adSeatRestoreAll">${icon('check', 18)} Restore ${removed.length} removed</button>`
          : ''
      }<button class="btn btn-primary" data-act="adSeatOpenWalk:${r.id}">${icon('cube', 18)} Open 3D Walk-in</button></div>`
    ) +
    `<div class="adm-toolbar">
      <div class="field"><label for="ad-sr">Restaurant</label><select id="ad-sr" class="select" data-bind="adSeatRest">${S.restaurants.map((x) => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="ad-sz">Seating Zone</label><select id="ad-sz" class="select" data-bind="adSeatZone"><option value="all" ${AD.seatZone === 'all' ? 'selected' : ''}>All zones &amp; bar (${all.length})</option>${zonesPresent.map((z) => `<option value="${z}" ${AD.seatZone === z ? 'selected' : ''}>${esc(walkZoneLabel(r, z))}</option>`).join('')}</select></div>
      <div class="field" style="flex:1"><label for="ad-sq">Search Table, Guest or Voucher</label><input id="ad-sq" class="input" data-bind="adSeatQ" value="${esc(AD.seatQ)}" placeholder="Table #, Bar Spot #, guest name, phone or KB-XXXX"></div>
    </div>
    <div class="stats">${stats.map(([l, v]) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`).join('')}</div>
    <h3 class="adm-sub">3D Tables &amp; Bar Counter Seats</h3>
    <div class="tbl-wrap" style="margin-bottom:2rem"><table class="tbl" style="min-width:1040px"><thead><tr><th>Table / Spot</th><th>Per-Seat Control (Click S#)</th><th>3D Status</th><th>Booked By (Guest Details)</th><th>Issued Voucher &amp; Bookings</th><th>Admin Controls</th></tr></thead><tbody id="seatTbl">${seatRows(r)}</tbody></table></div>
    <h3 class="adm-sub"><span>${esc(r.name)} &middot; Issued Vouchers &amp; Bookings Ledger (${restTokens.length})</span></h3>
    <div class="tbl-wrap"><table class="tbl" style="min-width:960px"><thead><tr><th>Voucher Code</th><th>Customer</th><th>Assigned 3D Seat / Branch</th><th>Discount &amp; Bank</th><th>Pre-Order</th><th>Actions</th></tr></thead><tbody id="voucherTbl">${voucherLedgerRows(r)}</tbody></table></div>`
  );
}

function renderAdmin(): void {
  const root = $('#admin-root');
  if (!AD.open || !root) return;
  const old = $('#admMain');
  const sy = old ? old.scrollTop : 0;
  const renderers: Record<AdminTab, () => string> = {
    overview: adOverview,
    restaurants: adRestaurants,
    seating: adSeating,
    discounts: adDiscounts,
    reviews: adReviews,
    users: adUsers,
  };
  const body = renderers[AD.tab]();
  root.innerHTML = `<div class="adm"><aside class="adm-side"><a class="brand" href="javascript:void(0)" style="pointer-events:none">${markSVG(34)}<span>Karachi<b>-Bites</b></span></a><p class="tagline">Operations console</p>
    ${ADTABS.map(([k, l, i]) => `<button class="adm-tab ${AD.tab === k ? 'on' : ''}" data-act="adTab:${k}">${icon(i, 18)}<span>${l}</span></button>`).join('')}
    <span class="sp"></span><button class="adm-tab" data-act="adLogout">${icon('logout', 18)}<span>Sign out</span></button><button class="adm-tab" data-act="adClose">${icon('close', 18)}<span>Close console</span></button></aside>
    <main class="adm-main" id="admMain">${body}</main></div>`;
  const m = $('#admMain');
  if (m) m.scrollTop = sy;
}

ACTIONS.adTab = (_t, [k]) => {
  AD.tab = k as AdminTab;
  renderAdmin();
  const m = $('#admMain');
  if (m) m.scrollTop = 0;
};
ACTIONS.adClose = () => closeAdmin();
ACTIONS.adLogout = () => {
  sessionStorage.removeItem(SS_ADMIN);
  closeAdmin();
  toast('Signed out.');
};

ACTIONS.adReset = async () => {
  if (await confirmDialog('Reset everything (restaurants, deals, reviews, tokens, 3D seats) back to the demo data?', 'Reset')) {
    await clearAllCloudData().catch((err) => console.warn('Cloud reset error:', err));
    knownCloudRests.clear();
    knownCloudDeals.clear();
    knownCloudRevs.clear();
    knownCloudTokens.clear();
    knownCloudSeats.clear();
    setState(seed());
    save();
    setMine([]);
    UI.deal = { restId: '', branchId: '', persons: 4, pick: null, tokenId: null };
    AD.discRest = S.restaurants[0]?.id || '';
    AD.seatRest = S.restaurants[0]?.id || '';
    AD.seatZone = 'all';
    AD.seatQ = '';
    renderAdmin();
    toast('Demo data restored.');
  }
};

function branchRowHTML(b: Branch): string {
  return `<div class="branch-row" data-bid="${esc(b.id)}">
    <div class="c6" style="display:flex;justify-content:space-between;align-items:center"><b>Branch</b><button type="button" class="icon-btn" style="width:34px;height:34px" data-act="brRemove" aria-label="Remove branch">${icon('close', 16)}</button></div>
    <div class="field c3"><label>Branch / area name</label><input class="input" data-f="name" value="${esc(b.name)}" maxlength="60" placeholder="e.g. DHA Phase 7"></div>
    <div class="field c3"><label>Branch phone (optional)</label><input class="input" data-f="phone" value="${esc(b.phone || '')}" placeholder="+92 21 ..."></div>
    <div class="field c6"><label>Full address</label><input class="input" data-f="address" value="${esc(b.address || '')}"></div>
    <div class="field c2"><label>Opens</label><input class="input" type="time" data-f="open" value="${esc(b.open || '12:00')}"></div>
    <div class="field c2"><label>Closes</label><input class="input" type="time" data-f="close" value="${esc(b.close || '23:00')}"></div>
    <div class="field c2"><label>&nbsp;</label><span class="help">Overnight hours are supported (e.g. 12 PM to 1 AM).</span></div>
    <div class="field c6"><label>Google Maps URL</label><input class="input" data-f="maps" value="${esc(b.maps || '')}" placeholder="https://www.google.com/maps/..."></div>
  </div>`;
}

function openRestForm(id: string): void {
  const existing = id ? RS(id) : null;
  const r: Omit<Restaurant, 'restDiscounts' | 'sponsorDiscounts'> = existing || {
    id: '',
    name: '',
    category: 'Cafe',
    cuisines: [] as string[],
    cover: '',
    about: '',
    website: '',
    foodpanda: '',
    phone: '',
    avgBill: 0,
    branches: [{ id: uid(), name: '', address: '', open: '12:00', close: '23:00', phone: '', maps: '' }],
    popular: [],
    submittedBy: '',
  };
  openModal({
    title: id ? `Edit ${r.name}` : 'Add restaurant',
    eyebrow: 'Listing details',
    wide: true,
    body: `
  <form data-form="restaurant" data-id="${esc(id || '')}" novalidate>
    <div class="form-grid">
      <div class="field"><label for="rf-name">Restaurant name</label><input id="rf-name" name="name" class="input" value="${esc(r.name)}" maxlength="80"></div>
      <div class="field"><label for="rf-sub">Your name (Submitter)</label><input id="rf-sub" name="submittedBy" class="input" value="${esc(r.submittedBy || '')}" placeholder="e.g. Danish Khan"></div>
      <div class="field"><label for="rf-cat">Category</label><select id="rf-cat" name="category" class="select">${CATS.map((c) => `<option ${r.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="field"><label for="rf-cu">Cuisine tags (comma separated)</label><input id="rf-cu" name="cuisines" class="input" value="${esc(r.cuisines.join(', '))}" placeholder="BBQ, Seafood"></div>
      <div class="field"><label for="rf-bill">Average bill per person (PKR)</label><input id="rf-bill" name="avgBill" type="number" min="1" inputmode="numeric" class="input" value="${r.avgBill || ''}"></div>
      <div class="field full"><span class="lbl">Cover image</span>
        <div class="img-up"><img class="pv" id="coverPv" alt="Cover preview" src="${esc(r.cover)}" onerror="this.style.visibility='hidden'" onload="this.style.visibility='visible'">
          <div style="display:grid;gap:.6rem"><input type="hidden" name="cover" value="${esc(r.cover)}"><input class="input" data-bind="coverUrl" placeholder="Paste an image URL" value="${r.cover && !r.cover.startsWith('data:') ? esc(r.cover) : ''}" aria-label="Cover image URL"><input class="file-in" type="file" accept="image/*" data-change="coverFile" aria-label="Upload cover image"><span class="help">Uploads are compressed and saved to the live database.</span></div></div></div>
      <div class="field full"><label for="rf-about">Short description</label><textarea id="rf-about" name="about" class="textarea" style="min-height:80px" maxlength="400">${esc(r.about || '')}</textarea></div>
      <div class="field"><label for="rf-web">Official website URL</label><input id="rf-web" name="website" class="input" value="${esc(r.website || '')}" placeholder="https://"></div>
      <div class="field"><label for="rf-fp">Foodpanda URL</label><input id="rf-fp" name="foodpanda" class="input" value="${esc(r.foodpanda || '')}" placeholder="https://www.foodpanda.pk/..."></div>
      <div class="field"><label for="rf-ph">Contact number</label><input id="rf-ph" name="phone" class="input" value="${esc(r.phone || '')}" placeholder="+92 21 ..."></div>
      <div class="field full"><label for="rf-pop">Most popular menu items (one per line: Dish | price)</label><textarea id="rf-pop" name="popular" class="textarea" placeholder="Smoked Ribeye Steak | 4950">${esc(r.popular.map((p) => p.name + (p.price ? ' | ' + p.price : '')).join('\n'))}</textarea></div>
    </div>
    <div style="margin-top:1.4rem"><div class="adm-sub"><span>Branches &amp; timings</span><button type="button" class="btn btn-sm btn-sage" data-act="brAdd">${icon('plus', 16)} Add branch</button></div><div id="brList">${r.branches.map(branchRowHTML).join('')}</div></div>
    <div class="modal-foot"><button type="button" class="btn" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">${icon('check', 18)} Save restaurant</button></div>
  </form>`,
  });
}

ACTIONS.adResAdd = () => openRestForm('');
ACTIONS.adResEdit = (_t, [id]) => openRestForm(id);
ACTIONS.adResDel = async (_t, [id]) => {
  const r = RS(id);
  if (!r) return;
  if (await confirmDialog(`Delete ${r.name}? Its deals and reviews will be removed too.`)) {
    const rmDeals = S.deals.filter((d) => d.restId === id).map((d) => d.id);
    const rmRevs = S.reviews.filter((v) => v.restId === id).map((v) => v.id);
    const rmToks = S.tokens.filter((t) => t.restId === id).map((t) => t.id);
    S.restaurants = S.restaurants.filter((x) => x.id !== id);
    S.deals = S.deals.filter((d) => d.restId !== id);
    S.reviews = S.reviews.filter((v) => v.restId !== id);
    S.tokens = S.tokens.filter((t) => t.restId !== id);
    if (S.seatConfig) delete S.seatConfig[id];
    if (AD.discRest === id) AD.discRest = S.restaurants[0]?.id || '';
    if (AD.seatRest === id) AD.seatRest = S.restaurants[0]?.id || '';
    deleteRestaurantFromCloud(id).catch((err) => console.warn('Cloud delete rest:', err));
    deleteSeatConfigFromCloud(id).catch((err) => console.warn('Cloud delete seatConfig:', err));
    rmDeals.forEach((did) => deleteDealFromCloud(did).catch((err) => console.warn('Cloud delete deal:', err)));
    rmRevs.forEach((rid) => deleteReviewFromCloud(rid).catch((err) => console.warn('Cloud delete rev:', err)));
    rmToks.forEach((tid) => deleteTokenFromCloud(tid).catch((err) => console.warn('Cloud delete tok:', err)));
    save();
    renderAdmin();
    toast('Restaurant deleted.');
  }
};

ACTIONS.brAdd = (t) => {
  const form = t.closest('form');
  const l = form ? $('#brList', form) : null;
  if (!l) return;
  l.insertAdjacentHTML('beforeend', branchRowHTML({ id: uid(), name: '', address: '', open: '12:00', close: '23:00', phone: '', maps: '' }));
  l.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

ACTIONS.brRemove = (t) => {
  const l = t.closest('#brList');
  if (!l) return;
  if ($$('.branch-row', l).length <= 1) {
    toast('A restaurant needs at least one branch.', 'err');
    return;
  }
  t.closest('.branch-row')?.remove();
};

BIND.coverUrl = (el) => {
  const inp = el as HTMLInputElement;
  if (!inp.form) return;
  field(inp.form, 'cover').value = inp.value.trim();
  const pv = $<HTMLImageElement>('#coverPv');
  if (pv) pv.src = inp.value.trim();
};

CHANGE.coverFile = async (el) => {
  const inp = el as HTMLInputElement;
  const file = inp.files?.[0];
  if (!file || !inp.form) return;
  try {
    const d = await readImage(file, 1000, 'image/jpeg', 0.72);
    field(inp.form, 'cover').value = d;
    const pv = $<HTMLImageElement>('#coverPv');
    if (pv) pv.src = d;
    const urlIn = $<HTMLInputElement>('[data-bind=coverUrl]', inp.form);
    if (urlIn) urlIn.value = '';
    toast('Image ready. Save to apply.');
  } catch {
    toast('That file could not be read as an image.', 'err');
  }
};

FORMS.restaurant = (form) => {
  clearErrs(form);
  let ok = true;
  const bad = (el: Element | null, m: string) => {
    fieldErr(el, m);
    ok = false;
  };
  const fName = field(form, 'name');
  const fAvg = field(form, 'avgBill');
  const name = fName.value.trim();
  const avg = parseFloat(fAvg.value);
  if (name.length < 2) bad(fName, 'Enter the restaurant name.');
  if (!(avg > 0)) bad(fAvg, 'Enter the average bill per person.');

  const rows = $$<HTMLElement>('.branch-row', form);
  const branches: Branch[] = [];
  rows.forEach((row) => {
    const g = (k: string) => $<HTMLInputElement>(`[data-f=${k}]`, row)!;
    const n = g('name');
    if (!n.value.trim()) {
      bad(n, 'Name this branch.');
      return;
    }
    branches.push({
      id: row.dataset.bid || uid(),
      name: n.value.trim(),
      address: g('address').value.trim(),
      open: g('open').value || '12:00',
      close: g('close').value || '23:00',
      phone: g('phone').value.trim(),
      maps: g('maps').value.trim(),
    });
  });

  if (!ok) {
    const e = $<HTMLElement>('.err', form);
    e?.focus();
    return;
  }

  const popular = textareaField(form, 'popular')
    .value.split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [n, p] = l.split('|');
      return { name: n.trim(), price: parseInt((p || '').replace(/[^\d]/g, ''), 10) || 0 };
    })
    .filter((p) => p.name);

  const data = {
    name,
    category: selectField(form, 'category').value,
    cuisines: field(form, 'cuisines')
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    cover: field(form, 'cover').value.trim(),
    about: textareaField(form, 'about').value.trim(),
    website: field(form, 'website').value.trim(),
    foodpanda: field(form, 'foodpanda').value.trim(),
    phone: field(form, 'phone').value.trim(),
    avgBill: Math.round(avg),
    branches,
    popular,
  };

  const subName = field(form, 'submittedBy')?.value.trim();
  const id = form.dataset.id;
  let savedRestId = id || '';
  if (id) {
    const r = RS(id);
    if (r) {
      const keep = new Set(branches.map((b) => b.id));
      S.deals.forEach((d) => {
        if (d.restId === id && d.branchId !== 'all' && !keep.has(d.branchId)) d.branchId = 'all';
      });
      Object.assign(r, {
        ...data,
        ...(subName ? { submittedBy: subName } : r.submittedBy ? { submittedBy: r.submittedBy } : {}),
      });
    }
  } else {
    savedRestId = 'r_' + uid();
    S.restaurants.push({
      id: savedRestId,
      ...data,
      restDiscounts: [],
      sponsorDiscounts: [],
      createdAt: Date.now(),
      submittedBy: subName || 'Guest Diner',
    });
    if (!AD.discRest) AD.discRest = savedRestId;
  }
  const targetRest = S.restaurants.find((x) => x.id === savedRestId);
  if (targetRest) {
    syncRestaurantToCloud(targetRest).catch((err) => console.warn('Cloud restaurant sync:', err));
  }
  if (!save()) return;
  closeModal();
  if (AD.open) {
    renderAdmin();
  } else if (!id && savedRestId) {
    location.hash = '#/r/' + savedRestId;
  } else if (!location.hash || location.hash === '#/' || location.hash.startsWith('#/r/')) {
    route(true);
  }
  toast(id ? 'Restaurant updated.' : 'Restaurant added! Visible in directory & Admin activity.');
};

BIND.adDiscRest = (el) => {
  AD.discRest = (el as HTMLSelectElement).value;
  renderAdmin();
};

function updLogoPv(form: HTMLFormElement): void {
  const fBank = selectField(form, 'bank');
  const fCustom = field(form, 'custom');
  const fLogo = field(form, 'logo');
  const fStyle = selectField(form, 'style');
  const other = fBank.value === '__other';
  const bank = other ? fCustom.value.trim() || 'Bank' : fBank.value;
  const pv = $('#logoPv', form);
  if (pv) pv.innerHTML = bankLogo({ bank, logo: fLogo.value || null, logoStyle: fStyle.value }, 70);
  const fld = fCustom.closest<HTMLElement>('.field');
  if (fld) fld.style.display = other ? '' : 'none';
}

BIND.dfBank = (el) => {
  const f = (el as HTMLInputElement).form;
  if (f) updLogoPv(f);
};

CHANGE.dfLogo = async (el) => {
  const inp = el as HTMLInputElement;
  const file = inp.files?.[0];
  if (!file || !inp.form) return;
  try {
    const d = await readImage(file, 220, 'image/png');
    field(inp.form, 'logo').value = d;
    updLogoPv(inp.form);
  } catch {
    toast('That file could not be read as an image.', 'err');
  }
};

ACTIONS.dfClear = (t) => {
  const f = t.closest('form');
  if (!f) return;
  field(f, 'logo').value = '';
  const fileIn = $<HTMLInputElement>('input[type=file]', f);
  if (fileIn) fileIn.value = '';
  updLogoPv(f);
};

function openDiscForm(kind: 'rest' | 'sponsor', restId: string, id: string): void {
  const r = RS(restId);
  if (!r) return;
  const list = kind === 'rest' ? r.restDiscounts : r.sponsorDiscounts;
  const existing = id ? list.find((x) => x.id === id) : null;
  const d = existing || { bank: BANKS[0], pct: 0, note: '', logo: null, logoStyle: 'shield' };
  const known = (BANKS as readonly string[]).includes(d.bank);
  const m = openModal({
    title: `${id ? 'Edit' : 'Add'} ${kind === 'rest' ? 'restaurant' : 'sponsor'} discount`,
    eyebrow: r.name,
    body: `
  <form data-form="discount" data-kind="${kind}" data-rest="${restId}" data-id="${esc(id || '')}" novalidate>
    <input type="hidden" name="logo" value="${esc(d.logo || '')}">
    <div class="form-grid">
      <div class="field"><label for="df-bank">Bank</label><select id="df-bank" name="bank" class="select" data-bind="dfBank">${BANKS.map((b) => `<option ${known && d.bank === b ? 'selected' : ''}>${b}</option>`).join('')}<option value="__other" ${known ? '' : 'selected'}>Other bank…</option></select></div>
      <div class="field"><label for="df-cu">Bank name</label><input id="df-cu" name="custom" class="input" value="${known ? '' : esc(d.bank)}" data-bind="dfBank" maxlength="40" placeholder="Type the bank name"></div>
      <div class="field"><label for="df-pct">Discount percentage</label><input id="df-pct" name="pct" type="number" min="1" max="90" inputmode="numeric" class="input" value="${d.pct || ''}"></div>
      <div class="field"><label for="df-note">Note (optional)</label><input id="df-note" name="note" class="input" value="${esc(d.note || '')}" maxlength="80" placeholder="e.g. Credit cards, Mon–Thu"></div>
      <div class="field"><label for="df-style">Logo style (SVG badge)</label><select id="df-style" name="style" class="select" data-bind="dfBank">${LOGO_STYLES.map(([v, l]) => `<option value="${v}" ${(d.logoStyle || 'shield') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><span class="lbl">Or upload a logo</span><input class="file-in" type="file" accept="image/*" data-change="dfLogo" aria-label="Upload bank logo"><button type="button" class="btn btn-sm" style="align-self:flex-start" data-act="dfClear">Use SVG badge instead</button></div>
      <div class="field full"><span class="lbl">Logo preview</span><div class="logo-pv" id="logoPv"></div></div>
    </div>
    <div class="modal-foot"><button type="button" class="btn" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">${icon('check', 18)} Save discount</button></div>
  </form>`,
  });
  const form = $<HTMLFormElement>('form', m);
  if (form) updLogoPv(form);
}

ACTIONS.adDiscAdd = (_t, [k]) => openDiscForm(k as 'rest' | 'sponsor', AD.discRest, '');
ACTIONS.adDiscEdit = (_t, [k, id]) => openDiscForm(k as 'rest' | 'sponsor', AD.discRest, id);
ACTIONS.adDiscDel = async (_t, [k, id]) => {
  const r = RS(AD.discRest);
  if (!r || !(await confirmDialog('Delete this discount?'))) return;
  if (k === 'rest') r.restDiscounts = r.restDiscounts.filter((x) => x.id !== id);
  else r.sponsorDiscounts = r.sponsorDiscounts.filter((x) => x.id !== id);
  syncRestaurantToCloud(r).catch((err) => console.warn('Cloud discount sync:', err));
  save();
  renderAdmin();
  toast('Discount removed.');
};

FORMS.discount = (form) => {
  clearErrs(form);
  let ok = true;
  const bad = (el: Element | null, m: string) => {
    fieldErr(el, m);
    ok = false;
  };
  const fBank = selectField(form, 'bank');
  const fCustom = field(form, 'custom');
  const fPct = field(form, 'pct');
  const fNote = field(form, 'note');
  const fLogo = field(form, 'logo');
  const fStyle = selectField(form, 'style');

  const bank = fBank.value === '__other' ? fCustom.value.trim() : fBank.value;
  const pct = parseInt(fPct.value, 10);
  if (!bank) bad(fCustom, 'Enter the bank name.');
  if (!(pct >= 1 && pct <= 90)) bad(fPct, 'Enter a percentage from 1 to 90.');
  if (!ok) return;

  const r = RS(form.dataset.rest || '');
  if (!r) return;
  const kind = form.dataset.kind;
  const id = form.dataset.id;
  const list = kind === 'rest' ? r.restDiscounts : r.sponsorDiscounts;
  const rec = { bank, pct, note: fNote.value.trim(), logo: fLogo.value || null, logoStyle: fStyle.value };
  if (id) {
    const item = list.find((x) => x.id === id);
    if (item) Object.assign(item, rec);
  } else {
    list.push({ id: uid(), ...rec });
  }
  syncRestaurantToCloud(r).catch((err) => console.warn('Cloud discount sync:', err));
  if (!save()) return;
  closeModal();
  renderAdmin();
  toast('Discount saved.');
};

const dealBranchOpts = (r: Restaurant | undefined, sel: string): string =>
  `<option value="all">All branches</option>` +
  (r ? r.branches.map((b) => `<option value="${b.id}" ${b.id === sel ? 'selected' : ''}>${esc(b.name)}</option>`).join('') : '');

function openDealForm(id: string): void {
  const existing = id ? S.deals.find((x) => x.id === id) : null;
  const d = existing || {
    restId: AD.discRest || S.restaurants[0]?.id || '',
    branchId: 'all',
    mode: 'min' as const,
    persons: 4,
    title: '',
    pct: 0,
    banks: [] as string[],
    active: true,
  };
  const pool = [...new Set([...BANKS, ...allBankNames(), ...d.banks])];
  const r = RS(d.restId) || S.restaurants[0];
  openModal({
    title: id ? 'Edit group deal' : 'Create group deal',
    eyebrow: 'Feeds the token generator',
    wide: true,
    body: `
  <form data-form="deal" data-id="${esc(id || '')}" novalidate>
    <div class="form-grid">
      <div class="field"><label for="dl-r">Restaurant</label><select id="dl-r" name="rest" class="select" data-bind="dfRest">${S.restaurants.map((x) => `<option value="${x.id}" ${x.id === d.restId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="dl-b">Branch</label><select id="dl-b" name="branch" class="select">${dealBranchOpts(r, d.branchId)}</select></div>
      <div class="field"><label for="dl-m">Group rule</label><select id="dl-m" name="mode" class="select"><option value="min" ${d.mode === 'min' ? 'selected' : ''}>At least this many persons</option><option value="exact" ${d.mode === 'exact' ? 'selected' : ''}>Exactly this many persons</option></select></div>
      <div class="field"><label for="dl-p">Number of persons</label><input id="dl-p" name="persons" type="number" min="1" max="100" inputmode="numeric" class="input" value="${esc(d.persons)}"></div>
      <div class="field"><label for="dl-t">Deal title</label><input id="dl-t" name="title" class="input" maxlength="60" value="${esc(d.title)}" placeholder="e.g. Family Table Deal"></div>
      <div class="field"><label for="dl-pc">Discount percentage</label><input id="dl-pc" name="pct" type="number" min="1" max="90" inputmode="numeric" class="input" value="${d.pct || ''}"></div>
      <div class="field full"><span class="lbl">Eligible bank cards</span><div class="checks" id="dlBanks">${pool.map((b) => `<label><input type="checkbox" name="bank" value="${esc(b)}" ${d.banks.includes(b) ? 'checked' : ''}><span>${esc(b)}</span></label>`).join('')}</div></div>
      <div class="field full"><label for="dl-o">Other banks (comma separated)</label><input id="dl-o" name="other" class="input" placeholder="e.g. Soneri Bank, JS Bank"></div>
      <div class="field full"><div class="checks"><label><input type="checkbox" name="active" ${d.active ? 'checked' : ''}><span>Deal is active</span></label></div></div>
    </div>
    <div class="modal-foot"><button type="button" class="btn" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">${icon('check', 18)} Save deal</button></div>
  </form>`,
  });
}

BIND.dfRest = (el) => {
  const sel = el as HTMLSelectElement;
  if (!sel.form) return;
  const br = $('#dl-b', sel.form);
  if (br) br.innerHTML = dealBranchOpts(RS(sel.value), 'all');
};
ACTIONS.adDealAdd = () => openDealForm('');
ACTIONS.adDealEdit = (_t, [id]) => openDealForm(id);
ACTIONS.adDealDel = async (_t, [id]) => {
  if (await confirmDialog('Delete this group deal?')) {
    S.deals = S.deals.filter((d) => d.id !== id);
    deleteDealFromCloud(id).catch((err) => console.warn('Cloud delete deal:', err));
    save();
    renderAdmin();
    toast('Deal deleted.');
  }
};
ACTIONS.adDealToggle = (_t, [id]) => {
  const d = S.deals.find((x) => x.id === id);
  if (d) {
    d.active = !d.active;
    syncDealToCloud(d).catch((err) => console.warn('Cloud toggle deal:', err));
    save();
    renderAdmin();
  }
};

FORMS.deal = (form) => {
  clearErrs(form);
  let ok = true;
  const bad = (el: Element | null, m: string) => {
    fieldErr(el, m);
    ok = false;
  };
  const fRest = selectField(form, 'rest');
  const fBranch = selectField(form, 'branch');
  const fMode = selectField(form, 'mode');
  const fPersons = field(form, 'persons');
  const fTitle = field(form, 'title');
  const fPct = field(form, 'pct');
  const fOther = field(form, 'other');
  const fActive = field(form, 'active');

  const persons = parseInt(fPersons.value, 10);
  const pct = parseInt(fPct.value, 10);
  const banks = [
    ...$$<HTMLInputElement>('input[name=bank]:checked', form).map((i) => i.value),
    ...fOther.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ];
  const uniq = [...new Set(banks)];
  if (!(persons >= 1)) bad(fPersons, 'Enter the number of persons.');
  if (!(pct >= 1 && pct <= 90)) bad(fPct, 'Enter a percentage from 1 to 90.');
  if (!uniq.length) bad(fOther, 'Choose at least one eligible bank card.');
  if (!ok) return;

  const rec = {
    restId: fRest.value,
    branchId: fBranch.value,
    mode: fMode.value as 'min' | 'exact',
    persons,
    title: fTitle.value.trim() || 'Group Deal',
    pct,
    banks: uniq,
    active: fActive.checked,
  };
  const id = form.dataset.id;
  let savedDealId = id || '';
  if (id) {
    const existing = S.deals.find((x) => x.id === id);
    if (existing) Object.assign(existing, rec);
  } else {
    savedDealId = uid();
    S.deals.push({ id: savedDealId, ...rec });
  }
  const targetDeal = S.deals.find((x) => x.id === savedDealId);
  if (targetDeal) {
    syncDealToCloud(targetDeal).catch((err) => console.warn('Cloud deal sync:', err));
  }
  if (!save()) return;
  closeModal();
  renderAdmin();
  toast('Group deal saved.');
};

BIND.adRevRest = (el) => {
  AD.revRest = (el as HTMLSelectElement).value;
  const tb = $('#revTbl');
  if (tb) tb.innerHTML = revRows();
};
BIND.adRevQ = (el) => {
  AD.revQ = (el as HTMLInputElement).value;
  const tb = $('#revTbl');
  if (tb) tb.innerHTML = revRows();
};
ACTIONS.adRevDel = async (_t, [id]) => {
  if (await confirmDialog('Delete this review permanently?')) {
    S.reviews = S.reviews.filter((v) => v.id !== id);
    deleteReviewFromCloud(id).catch((err) => console.warn('Cloud delete review:', err));
    save();
    renderAdmin();
    toast('Review deleted.');
  }
};
ACTIONS.adTokToggle = (_t, [id]) => {
  const k = S.tokens.find((x) => x.id === id);
  if (k) {
    k.status = k.status === 'redeemed' ? 'active' : 'redeemed';
    syncTokenToCloud(k).catch((err) => console.warn('Cloud toggle token:', err));
    save();
    renderAdmin();
  }
};

/* ---------- Admin 3D Seating, Bar Seats & Voucher Controls ---------- */
function openSeatModal(restId: string, tableId: number, defaultBook = false): void {
  const r = RS(restId);
  if (!r) return;
  const bp = getWalkTableBlueprint(r).find((x) => x.id === tableId);
  if (!bp) return;
  const eff = getEffectiveWalkTable(r, bp);
  const b = eff.activeBooking;
  const isBar = bp.z === 'bar';
  const maxCap = isBar ? 4 : 8;
  const statusVal: WalkSeatStatus = eff.override?.status || 'default';
  const bankPool = [...new Set([...BANKS, ...allBankNames(), 'Website Exclusive', 'Walk-in Guest', b?.bank || ''].filter(Boolean))];
  const assignChecked = Boolean(b || defaultBook);
  const todayStr = new Date().toISOString().slice(0, 10);

  const m = openModal({
    title: `${isBar ? 'Bar Spot' : 'Table'} ${bp.id} · ${walkZoneLabel(r, bp.z)}`,
    eyebrow: `${r.name} · 3D Seat & Voucher Control`,
    wide: true,
    body: `
    <form data-form="seatBooking" data-rest="${esc(r.id)}" data-tid="${bp.id}" novalidate>
      <div class="form-grid">
        <div class="field"><label for="sb-st">3D Floor Availability</label>
          <select id="sb-st" name="status" class="select">
            <option value="default" ${statusVal === 'default' ? 'selected' : ''}>Auto (${bp.defaultFree ? 'Free unless booked' : 'Default hold unless freed'})</option>
            <option value="available" ${statusVal === 'available' ? 'selected' : ''}>Available in 3D (allow user booking)</option>
            <option value="reserved" ${statusVal === 'reserved' ? 'selected' : ''}>Reserved / Blocked by Admin</option>
            <option value="removed" ${statusVal === 'removed' ? 'selected' : ''}>Removed / Hidden from 3D</option>
          </select>
        </div>
        <div class="field"><label for="sb-cap">Seat Count (1–${maxCap})</label><input id="sb-cap" name="seats" type="number" min="1" max="${maxCap}" class="input" value="${eff.seats}"></div>
        <div class="field full"><label for="sb-note">Admin Note (optional)</label><input id="sb-note" name="note" class="input" maxlength="80" value="${esc(eff.override?.note || '')}" placeholder="e.g. VIP corner, reserved for walk-ins"></div>
        <div class="field full"><div class="checks"><label><input type="checkbox" name="assignBooking" id="sb-assign" ${assignChecked ? 'checked' : ''}><span>${b ? 'Edit Customer Reservation & Issued Voucher' : 'Book this Seat for a Customer & Issue Voucher'}</span></label></div></div>
      </div>
      <div id="sb-book-fields" style="margin-top:1rem;${assignChecked ? '' : 'display:none'}">
        <div class="form-grid">
          <div class="field"><label for="sb-br">Branch</label><select id="sb-br" name="branchId" class="select">${r.branches.map((br) => `<option value="${br.id}" ${(b?.branchId || r.branches[0]?.id) === br.id ? 'selected' : ''}>${esc(br.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="sb-gn">Customer Name</label><input id="sb-gn" name="guestName" class="input" maxlength="60" value="${esc(b?.name || '')}" placeholder="Guest full name"></div>
          <div class="field"><label for="sb-ph">Phone Number</label><input id="sb-ph" name="phone" class="input" maxlength="30" value="${esc(b?.phone || '')}" placeholder="+92 300 ..."></div>
          <div class="field"><label for="sb-ps">Guests / Persons</label><input id="sb-ps" name="persons" type="number" min="1" max="${maxCap}" class="input" value="${b?.persons || Math.min(isBar ? 2 : eff.seats, eff.seats)}"></div>
          <div class="field"><label for="sb-sn">Seat Numbers (comma separated)</label><input id="sb-sn" name="seatNums" class="input" value="${esc(b?.seatNumbers?.join(', ') || '1')}" placeholder="1, 2"></div>
          <div class="field"><label for="sb-dt">Visit Date</label><input id="sb-dt" name="visitDate" type="date" class="input" value="${esc(b?.visitDate || todayStr)}"></div>
          <div class="field"><label for="sb-tm">Visit Time</label><input id="sb-tm" name="visitTime" class="input" maxlength="20" value="${esc(b?.visitTime || '08:00 PM')}"></div>
          <div class="field"><label for="sb-bk">Bank / Voucher Source</label><select id="sb-bk" name="bank" class="select">${bankPool.map((bk) => `<option value="${esc(bk)}" ${(b?.bank || bankPool[0]) === bk ? 'selected' : ''}>${esc(bk)}</option>`).join('')}</select></div>
          <div class="field"><label for="sb-pc">Discount %</label><input id="sb-pc" name="pct" type="number" min="0" max="90" class="input" value="${b ? b.pct : 20}"></div>
          <div class="field"><label for="sb-dl">Deal / Voucher Label</label><input id="sb-dl" name="dealTitle" class="input" maxlength="60" value="${esc(b?.dealTitle || 'Admin Confirmed Table Voucher')}"></div>
          <div class="field"><label for="sb-cd">Voucher Code</label><input id="sb-cd" name="code" class="input" maxlength="24" value="${esc(b?.code || makeCode())}"></div>
          <div class="field"><label for="sb-ts">Voucher Status</label><select id="sb-ts" name="tokStatus" class="select"><option value="active" ${(b?.status || 'active') === 'active' ? 'selected' : ''}>Active (Valid)</option><option value="redeemed" ${b?.status === 'redeemed' ? 'selected' : ''}>Redeemed</option></select></div>
        </div>
      </div>
      <div class="modal-foot"><button type="button" class="btn" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">${icon('check', 18)} Save 3D Seat &amp; Voucher</button></div>
    </form>`,
  });

  const chk = $<HTMLInputElement>('#sb-assign', m);
  const box = $<HTMLElement>('#sb-book-fields', m);
  if (chk && box) {
    chk.onchange = () => {
      box.style.display = chk.checked ? '' : 'none';
    };
  }
}

function openTokenModal(tokId: string): void {
  const t = S.tokens.find((x) => x.id === tokId);
  const r = t ? RS(t.restId) : undefined;
  if (!t || !r) return;
  const bps = getWalkTableBlueprint(r);
  const bankPool = [...new Set([...BANKS, ...allBankNames(), 'Website Exclusive', 'Walk-in Guest', t.bank].filter(Boolean))];
  openModal({
    title: `Edit Voucher ${t.code}`,
    eyebrow: `${r.name} · Guest & Seat Assignment`,
    wide: true,
    body: `
    <form data-form="tokenEdit" data-id="${esc(t.id)}" novalidate>
      <div class="form-grid">
        <div class="field"><label for="tk-gn">Customer Name</label><input id="tk-gn" name="name" class="input" value="${esc(t.name)}" maxlength="60"></div>
        <div class="field"><label for="tk-ph">Phone Number</label><input id="tk-ph" name="phone" class="input" value="${esc(t.phone || '')}" maxlength="30"></div>
        <div class="field"><label for="tk-br">Branch</label><select id="tk-br" name="branchId" class="select">${r.branches.map((br) => `<option value="${br.id}" ${t.branchId === br.id ? 'selected' : ''}>${esc(br.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="tk-tb">Assigned 3D Table / Bar Spot</label><select id="tk-tb" name="tableId" class="select"><option value="">No table assigned</option>${bps.map((bp) => `<option value="${bp.id}" ${t.tableId === bp.id ? 'selected' : ''}>${bp.z === 'bar' ? `Bar Spot ${bp.id}` : `Table ${bp.id}`} · ${esc(walkZoneLabel(r, bp.z))} (${bp.s} seats)</option>`).join('')}</select></div>
        <div class="field"><label for="tk-ps">Guests / Persons</label><input id="tk-ps" name="persons" type="number" min="1" max="50" class="input" value="${t.persons}"></div>
        <div class="field"><label for="tk-sn">Seat Numbers</label><input id="tk-sn" name="seatNums" class="input" value="${esc(t.seatNumbers?.join(', ') || '')}" placeholder="1, 2"></div>
        <div class="field"><label for="tk-dt">Visit Date</label><input id="tk-dt" name="visitDate" type="date" class="input" value="${esc(t.visitDate || '')}"></div>
        <div class="field"><label for="tk-tm">Visit Time</label><input id="tk-tm" name="visitTime" class="input" value="${esc(t.visitTime || '')}" placeholder="08:00 PM"></div>
        <div class="field"><label for="tk-bk">Bank / Discount Source</label><select id="tk-bk" name="bank" class="select">${bankPool.map((bk) => `<option value="${esc(bk)}" ${t.bank === bk ? 'selected' : ''}>${esc(bk)}</option>`).join('')}</select></div>
        <div class="field"><label for="tk-pc">Discount %</label><input id="tk-pc" name="pct" type="number" min="0" max="90" class="input" value="${t.pct}"></div>
        <div class="field"><label for="tk-dl">Deal / Voucher Title</label><input id="tk-dl" name="dealTitle" class="input" value="${esc(t.dealTitle)}" maxlength="60"></div>
        <div class="field"><label for="tk-cd">Voucher Code</label><input id="tk-cd" name="code" class="input" value="${esc(t.code)}" maxlength="24"></div>
        <div class="field"><label for="tk-st">Status</label><select id="tk-st" name="status" class="select"><option value="active" ${t.status === 'active' ? 'selected' : ''}>Active (Valid)</option><option value="redeemed" ${t.status === 'redeemed' ? 'selected' : ''}>Redeemed</option></select></div>
      </div>
      <div class="modal-foot"><button type="button" class="btn" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">${icon('check', 18)} Save Voucher</button></div>
    </form>`,
  });
}

BIND.adSeatRest = (el) => {
  AD.seatRest = (el as HTMLSelectElement).value;
  AD.seatZone = 'all';
  renderAdmin();
};
BIND.adSeatZone = (el) => {
  AD.seatZone = (el as HTMLSelectElement).value as 'all' | WalkZoneKey;
  const r = RS(AD.seatRest) || S.restaurants[0];
  const tb = $('#seatTbl');
  if (r && tb) tb.innerHTML = seatRows(r);
};
BIND.adSeatQ = (el) => {
  AD.seatQ = (el as HTMLInputElement).value;
  const r = RS(AD.seatRest) || S.restaurants[0];
  const tb = $('#seatTbl');
  const vt = $('#voucherTbl');
  if (r && tb) tb.innerHTML = seatRows(r);
  if (r && vt) vt.innerHTML = voucherLedgerRows(r);
};

ACTIONS.adSeatCap = (_t, [idStr, deltaStr]) => {
  const r = RS(AD.seatRest) || S.restaurants[0];
  if (!r) return;
  const tableId = Number(idStr);
  const bp = getWalkTableBlueprint(r).find((x) => x.id === tableId);
  if (!bp) return;
  const eff = getEffectiveWalkTable(r, bp);
  const maxCap = bp.z === 'bar' ? 4 : 8;
  const nextSeats = clamp(eff.seats + Number(deltaStr), 1, maxCap);
  setSeatOverride(r.id, tableId, { seats: nextSeats });
  if (S.seatConfig?.[r.id]) {
    syncSeatConfigToCloud(r.id, S.seatConfig[r.id]).catch((err) => console.warn('Cloud seat config:', err));
  }
  save();
  renderAdmin();
};

ACTIONS.adSeatToggleSeat = (_t, [idStr, seatStr]) => {
  const r = RS(AD.seatRest) || S.restaurants[0];
  if (!r) return;
  const tableId = Number(idStr);
  const seatNum = Number(seatStr);
  const bp = getWalkTableBlueprint(r).find((x) => x.id === tableId);
  if (!bp) return;

  const res = toggleAdminSeatHold(r, bp, seatNum);
  res.modifiedTokens.forEach((tok) => syncTokenToCloud(tok).catch((err) => console.warn('Cloud toggle seat tok:', err)));
  if (S.seatConfig?.[r.id]) {
    syncSeatConfigToCloud(r.id, S.seatConfig[r.id]).catch((err) => console.warn('Cloud seat config:', err));
  }
  save();
  renderAdmin();
  toast(
    res.action === 'released_user'
      ? `Seat ${seatNum} removed from user booking & freed in Walk-3D.`
      : res.action === 'freed_admin'
        ? `Seat ${seatNum} released & open in Walk-3D.`
        : `Seat ${seatNum} marked as Booked / Held.`
  );
};

ACTIONS.adTokUnseat = (_t, [id]) => {
  const tok = releaseBookingSeats(id);
  if (!tok) return;
  syncTokenToCloud(tok).catch((err) => console.warn('Cloud unseat tok:', err));
  if (S.seatConfig?.[tok.restId]) {
    syncSeatConfigToCloud(tok.restId, S.seatConfig[tok.restId]).catch((err) => console.warn('Cloud seat config:', err));
  }
  save();
  renderAdmin();
  toast('Booking removed from 3D floor — seats are remaining/free again.');
};

ACTIONS.adSeatStatus = (_t, [idStr, nextStatus]) => {
  const r = RS(AD.seatRest) || S.restaurants[0];
  if (!r) return;
  const tableId = Number(idStr);
  const bp = getWalkTableBlueprint(r).find((x) => x.id === tableId);
  const seats = bp ? getEffectiveWalkTable(r, bp).seats : 4;
  setSeatOverride(r.id, tableId, {
    status: nextStatus as WalkSeatStatus,
    ...(nextStatus === 'reserved'
      ? { heldSeats: Array.from({ length: seats }, (_, i) => i + 1) }
      : nextStatus === 'default'
        ? { heldSeats: [] }
        : {}),
  });
  if (S.seatConfig?.[r.id]) {
    syncSeatConfigToCloud(r.id, S.seatConfig[r.id]).catch((err) => console.warn('Cloud seat config:', err));
  }
  save();
  renderAdmin();
  toast(
    nextStatus === 'removed'
      ? `Removed ${tableId} from 3D floor.`
      : nextStatus === 'reserved'
        ? `All seats on ${tableId} held as Booked in 3D.`
        : `Restored ${tableId} to 3D floor.`
  );
};

ACTIONS.adSeatFree = (_t, [idStr]) => {
  const r = RS(AD.seatRest) || S.restaurants[0];
  if (!r) return;
  const tableId = Number(idStr);
  const affectedToks = S.tokens.filter((t) => t.restId === r.id && t.tableId === tableId);
  releaseTableBooking(r.id, tableId, false);
  affectedToks.forEach((t) => syncTokenToCloud(t).catch((err) => console.warn('Cloud release tok:', err)));
  if (S.seatConfig?.[r.id]) {
    syncSeatConfigToCloud(r.id, S.seatConfig[r.id]).catch((err) => console.warn('Cloud seat config:', err));
  }
  save();
  renderAdmin();
  toast('All seats freed & available in Walk-3D.');
};

ACTIONS.adSeatModal = (_t, [idStr, mode]) => {
  const r = RS(AD.seatRest) || S.restaurants[0];
  if (!r) return;
  openSeatModal(r.id, Number(idStr), mode === 'book');
};

ACTIONS.adSeatRestoreAll = () => {
  const r = RS(AD.seatRest) || S.restaurants[0];
  if (!r) return;
  getWalkTableBlueprint(r).forEach((bp) => {
    const eff = getEffectiveWalkTable(r, bp);
    if (eff.removed) setSeatOverride(r.id, bp.id, { status: 'default' });
  });
  if (S.seatConfig?.[r.id]) {
    syncSeatConfigToCloud(r.id, S.seatConfig[r.id]).catch((err) => console.warn('Cloud seat config:', err));
  }
  save();
  renderAdmin();
  toast('All removed 3D tables and bar spots restored.');
};

ACTIONS.adSeatOpenWalk = (t, [restId]) => {
  closeAdmin();
  ACTIONS.walk3d(t, [restId], new Event('click'));
};

ACTIONS.adTokEdit = (_t, [id]) => openTokenModal(id);

ACTIONS.adTokDel = async (_t, [id]) => {
  const tok = S.tokens.find((x) => x.id === id);
  if (!tok) return;
  if (await confirmDialog(`Revoke voucher ${tok.code} for ${tok.name}? Any linked 3D seats will become free.`)) {
    const restId = tok.restId;
    if (tok.tableId) {
      releaseBookingSeats(id);
      if (S.seatConfig?.[restId]) {
        syncSeatConfigToCloud(restId, S.seatConfig[restId]).catch((err) => console.warn('Cloud seat config:', err));
      }
    }
    S.tokens = S.tokens.filter((x) => x.id !== id);
    deleteTokenFromCloud(id).catch((err) => console.warn('Cloud revoke token:', err));
    save();
    renderAdmin();
    toast('Voucher revoked.');
  }
};

FORMS.seatBooking = (form) => {
  clearErrs(form);
  const r = RS(form.dataset.rest || '');
  const tableId = Number(form.dataset.tid || '0');
  const bp = r ? getWalkTableBlueprint(r).find((x) => x.id === tableId) : undefined;
  if (!r || !bp) return;

  const isBar = bp.z === 'bar';
  const maxCap = isBar ? 4 : 8;
  const fStatus = selectField(form, 'status');
  const fSeats = field(form, 'seats');
  const fNote = field(form, 'note');
  const fAssign = field(form, 'assignBooking');
  const seats = parseInt(fSeats.value, 10);
  if (!(seats >= 1 && seats <= maxCap)) {
    fieldErr(fSeats, `Enter between 1 and ${maxCap} seats.`);
    return;
  }

  let status = fStatus.value as WalkSeatStatus;
  const note = fNote.value.trim();

  if (fAssign.checked) {
    let ok = true;
    const fName = field(form, 'guestName');
    const fPersons = field(form, 'persons');
    const fPct = field(form, 'pct');
    const fCode = field(form, 'code');
    const guestName = fName.value.trim();
    const persons = parseInt(fPersons.value, 10);
    const pct = parseInt(fPct.value, 10);
    const code = fCode.value.trim().toUpperCase();

    if (guestName.length < 2) {
      fieldErr(fName, 'Enter customer name.');
      ok = false;
    }
    if (!(persons >= 1 && persons <= maxCap)) {
      fieldErr(fPersons, `Enter 1–${maxCap} guests.`);
      ok = false;
    }
    if (!(pct >= 0 && pct <= 90)) {
      fieldErr(fPct, 'Enter discount 0–90%.');
      ok = false;
    }
    if (!code) {
      fieldErr(fCode, 'Enter voucher code.');
      ok = false;
    }
    if (!ok) return;

    const branchId = selectField(form, 'branchId').value;
    const br = r.branches.find((b) => b.id === branchId) || r.branches[0];
    const seatNums = field(form, 'seatNums')
      .value.split(',')
      .map((x) => parseInt(x.trim(), 10))
      .filter((n) => n >= 1 && n <= seats);
    const finalSeats = seatNums.length ? [...new Set(seatNums)].sort((a, b) => a - b) : Array.from({ length: Math.min(persons, seats) }, (_, i) => i + 1);
    const spotTitle = `${walkZoneLabel(r, bp.z)} · ${isBar ? `Bar Spot ${bp.id}` : `Table ${bp.id}`} · ${finalSeats.map((n) => `Seat ${pad(n)}`).join(', ')}`;
    const existing = getEffectiveWalkTable(r, bp).activeBooking;
    const now = Date.now();

    const patch: Partial<TokenRecord> = {
      code,
      restId: r.id,
      restName: r.name,
      branchId: br?.id || branchId,
      branchName: br?.name || '',
      persons,
      pct,
      bank: selectField(form, 'bank').value,
      name: guestName,
      phone: field(form, 'phone').value.trim(),
      visitDate: field(form, 'visitDate').value,
      visitTime: field(form, 'visitTime').value.trim(),
      dealTitle: field(form, 'dealTitle').value.trim() || 'Admin Confirmed Table Voucher',
      status: selectField(form, 'tokStatus').value as 'active' | 'redeemed',
      tableId: bp.id,
      zone: bp.z,
      seatNumbers: finalSeats,
      seating: spotTitle,
      source: 'walk3d',
      cardMask: existing?.cardMask || `ADMIN · ${code.slice(-4)}`,
    };

    if (existing) {
      Object.assign(existing, patch);
      syncTokenToCloud(existing).catch((err) => console.warn('Cloud seat token:', err));
    } else {
      const createdTok: TokenRecord = {
        id: uid(),
        dealId: 'admin_seat',
        issuedAt: now,
        expiresAt: now + TOKEN_DAYS * 86400000,
        ...(patch as Omit<TokenRecord, 'id' | 'dealId' | 'issuedAt' | 'expiresAt'>),
      };
      S.tokens.unshift(createdTok);
      syncTokenToCloud(createdTok).catch((err) => console.warn('Cloud seat token:', err));
    }
    if (status === 'available') status = 'default';
    setSeatOverride(r.id, tableId, { status, seats, note, heldSeats: [] });
  } else {
    S.tokens.forEach((t) => {
      if (t.restId === r.id && t.tableId === bp.id) {
        delete t.tableId;
        delete t.zone;
        delete t.seatNumbers;
        syncTokenToCloud(t).catch((err) => console.warn('Cloud clear seat tok:', err));
      }
    });
    setSeatOverride(r.id, tableId, {
      status,
      seats,
      note,
      ...(status === 'available' ? { heldSeats: [] } : status === 'reserved' ? { heldSeats: Array.from({ length: seats }, (_, i) => i + 1) } : {}),
    });
  }

  if (S.seatConfig?.[r.id]) {
    syncSeatConfigToCloud(r.id, S.seatConfig[r.id]).catch((err) => console.warn('Cloud seat config:', err));
  }
  if (!save()) return;
  closeModal();
  renderAdmin();
  toast(`${isBar ? 'Bar Spot' : 'Table'} ${bp.id} updated.`);
};

FORMS.tokenEdit = (form) => {
  clearErrs(form);
  const tok = S.tokens.find((x) => x.id === form.dataset.id);
  const r = tok ? RS(tok.restId) : undefined;
  if (!tok || !r) return;

  let ok = true;
  const fName = field(form, 'name');
  const fPersons = field(form, 'persons');
  const fPct = field(form, 'pct');
  const fCode = field(form, 'code');
  const name = fName.value.trim();
  const persons = parseInt(fPersons.value, 10);
  const pct = parseInt(fPct.value, 10);
  const code = fCode.value.trim().toUpperCase();

  if (name.length < 2) {
    fieldErr(fName, 'Enter customer name.');
    ok = false;
  }
  if (!(persons >= 1 && persons <= 50)) {
    fieldErr(fPersons, 'Enter valid guest count.');
    ok = false;
  }
  if (!(pct >= 0 && pct <= 90)) {
    fieldErr(fPct, 'Enter discount 0–90%.');
    ok = false;
  }
  if (!code) {
    fieldErr(fCode, 'Enter voucher code.');
    ok = false;
  }
  if (!ok) return;

  const branchId = selectField(form, 'branchId').value;
  const br = r.branches.find((b) => b.id === branchId) || r.branches[0];
  const rawTid = selectField(form, 'tableId').value;
  const newTid = rawTid ? Number(rawTid) : undefined;
  const prevTid = tok.tableId;

  tok.name = name;
  tok.phone = field(form, 'phone').value.trim();
  tok.branchId = br?.id || branchId;
  tok.branchName = br?.name || tok.branchName;
  tok.persons = persons;
  tok.pct = pct;
  tok.bank = selectField(form, 'bank').value;
  tok.dealTitle = field(form, 'dealTitle').value.trim() || tok.dealTitle;
  tok.code = code;
  tok.status = selectField(form, 'status').value as 'active' | 'redeemed';
  tok.visitDate = field(form, 'visitDate').value;
  tok.visitTime = field(form, 'visitTime').value.trim();

  const parsedSeats = field(form, 'seatNums')
    .value.split(',')
    .map((x) => parseInt(x.trim(), 10))
    .filter((n) => n >= 1 && n <= 8);
  tok.seatNumbers = parsedSeats.length ? parsedSeats : tok.seatNumbers;

  if (newTid) {
    const bp = getWalkTableBlueprint(r).find((x) => x.id === newTid);
    tok.tableId = newTid;
    if (bp) {
      tok.zone = bp.z;
      const seatLabel = (tok.seatNumbers?.length ? tok.seatNumbers : [1]).map((n) => `Seat ${pad(n)}`).join(', ');
      tok.seating = `${walkZoneLabel(r, bp.z)} · ${bp.z === 'bar' ? `Bar Spot ${bp.id}` : `Table ${bp.id}`} · ${seatLabel}`;
      setSeatOverride(r.id, bp.id, { status: 'default' });
    }
  } else {
    delete tok.tableId;
    delete tok.zone;
  }
  if (prevTid && prevTid !== newTid) {
    setSeatOverride(r.id, prevTid, { status: 'available' });
  }

  syncTokenToCloud(tok).catch((err) => console.warn('Cloud edit token:', err));
  if (S.seatConfig?.[r.id]) {
    syncSeatConfigToCloud(r.id, S.seatConfig[r.id]).catch((err) => console.warn('Cloud seat config:', err));
  }
  if (!save()) return;
  closeModal();
  renderAdmin();
  toast(`Voucher ${tok.code} updated.`);
};

/* =====================================================================
   GLOBAL KEYS & BOOT
   ===================================================================== */
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && (String(e.key).toLowerCase() === 's' || e.code === 'KeyS')) {
    e.preventDefault();
    adminOpen();
    return;
  }
  if (e.key === 'Escape') {
    if (modals.length) closeModal();
    else if (document.querySelector('.walk-ov')) walkClose();
    else if (AD.open) closeAdmin();
  }
});

window.addEventListener('storage', (e) => {
  if (e.key === LS_KEY && e.newValue) {
    reloadState();
    if (!modals.length) {
      route(true);
      if (AD.open) renderAdmin();
    }
  }
});

const knownCloudRests = new Set<string>();
const knownCloudDeals = new Set<string>();
const knownCloudRevs = new Set<string>();
const knownCloudTokens = new Set<string>();
const knownCloudSeats = new Set<string>();
let cloudRefreshTimer: number | null = null;

function scheduleCloudRefresh(): void {
  saveState();
  if (cloudRefreshTimer) window.clearTimeout(cloudRefreshTimer);
  cloudRefreshTimer = window.setTimeout(() => {
    cloudRefreshTimer = null;
    if (modals.length) return;
    const active = document.activeElement as HTMLElement | null;
    if (active && active.id === 'f-q') {
      refreshGrid();
    } else if (!active || !active.closest('#app input, #app select, #app textarea')) {
      route(true);
    }
    if (AD.open) renderAdmin();
  }, 140);
}

listenToCloudData({
  onRestaurants: (cloudRests) => {
    const incomingIds = new Set(cloudRests.map((r) => r.id));
    const hadKnown = knownCloudRests.size > 0;
    if (!cloudRests.length && !hadKnown) return;
    S.restaurants = S.restaurants.filter((r) => !knownCloudRests.has(r.id) || incomingIds.has(r.id));
    knownCloudRests.clear();
    for (const r of cloudRests) {
      knownCloudRests.add(r.id);
      const idx = S.restaurants.findIndex((x) => x.id === r.id);
      if (idx >= 0) S.restaurants[idx] = r;
      else S.restaurants.push(r);
    }
    scheduleCloudRefresh();
  },
  onDeals: (cloudDeals) => {
    const incomingIds = new Set(cloudDeals.map((d) => d.id));
    const hadKnown = knownCloudDeals.size > 0;
    if (!cloudDeals.length && !hadKnown) return;
    S.deals = S.deals.filter((d) => !knownCloudDeals.has(d.id) || incomingIds.has(d.id));
    knownCloudDeals.clear();
    for (const d of cloudDeals) {
      knownCloudDeals.add(d.id);
      const idx = S.deals.findIndex((x) => x.id === d.id);
      if (idx >= 0) S.deals[idx] = d;
      else S.deals.push(d);
    }
    scheduleCloudRefresh();
  },
  onReviews: (cloudRevs) => {
    const incomingIds = new Set(cloudRevs.map((r) => r.id));
    const hadKnown = knownCloudRevs.size > 0;
    if (!cloudRevs.length && !hadKnown) return;
    S.reviews = S.reviews.filter((r) => !knownCloudRevs.has(r.id) || incomingIds.has(r.id));
    knownCloudRevs.clear();
    for (const rv of cloudRevs) {
      knownCloudRevs.add(rv.id);
      const idx = S.reviews.findIndex((x) => x.id === rv.id);
      if (idx >= 0) S.reviews[idx] = rv;
      else S.reviews.push(rv);
    }
    scheduleCloudRefresh();
  },
  onTokens: (cloudTokens) => {
    const incomingIds = new Set(cloudTokens.map((t) => t.id));
    const hadKnown = knownCloudTokens.size > 0;
    if (!cloudTokens.length && !hadKnown) return;
    S.tokens = S.tokens.filter((t) => !knownCloudTokens.has(t.id) || incomingIds.has(t.id));
    knownCloudTokens.clear();
    for (const tok of cloudTokens) {
      knownCloudTokens.add(tok.id);
      const idx = S.tokens.findIndex((x) => x.id === tok.id);
      if (idx >= 0) S.tokens[idx] = tok;
      else S.tokens.push(tok);
    }
    scheduleCloudRefresh();
  },
  onSeatConfigs: (cloudConfigs) => {
    const incomingIds = new Set(cloudConfigs.map((c) => c.restId));
    const hadKnown = knownCloudSeats.size > 0;
    if (!cloudConfigs.length && !hadKnown) return;
    if (!S.seatConfig) S.seatConfig = {};
    for (const k of [...knownCloudSeats]) {
      if (!incomingIds.has(k)) delete S.seatConfig[k];
    }
    knownCloudSeats.clear();
    for (const cfg of cloudConfigs) {
      knownCloudSeats.add(cfg.restId);
      S.seatConfig[cfg.restId] = cfg.tables;
    }
    scheduleCloudRefresh();
  },
});

const yrEl = $('#yr');
if (yrEl) yrEl.textContent = String(new Date().getFullYear());
route(true);
