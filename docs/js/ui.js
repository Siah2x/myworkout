// Templates, icons, sheets, toasts and looping figures.
import { EX } from './exercises.js';
import { draw, poseAt, stillPose, LIGHT, DARK } from './rig.js';
import { glassSvg } from './glass.js';

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const raw = s => new Raw(s);
const val = v => v == null || v === false || v === true ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : String(v).replace(/[&<>"']/g, c => ESC[c]);
/** Template that escapes every ${} value. Booleans are printed inside attributes and dropped in text. */
export const html = (st, ...v) => new Raw(st.reduce((o, s, i) => o + s + (i < v.length ? (typeof v[i] === 'boolean' && s.endsWith('="') ? v[i] : val(v[i])) : ''), ''));
export const $ = (s, r = document) => r.querySelector(s);
export const int = n => Math.round(n).toLocaleString();
export const plural = (n, one, many = one + 's') => `${int(n)} ${n === 1 ? one : many}`;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Parses typed numbers, with a comma or a point. NaN if it isn't one. */
export const num = s => { const t = String(s ?? '').trim().replace(',', '.'); return /^\d*\.?\d+$|^\d+\.$/.test(t) ? parseFloat(t) : NaN; };

const P = {
  back: '<path d="M15 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', next: '<path d="M9 5l7 7-7 7"/>', check: '<path d="M5 13l4.5 4.5L19 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  gear: '<path d="M3 7h9M18 7h3M3 17h3M12 17h9"/><circle cx="15" cy="7" r="2.800"/><circle cx="9" cy="17" r="2.800"/>',
  move: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>', food: '<path d="M7 3v7a2.5 2.5 0 005 0V3M9.500 12.500V21M17 21v-7M17 14c-2 0-3-2-3-5.500S15.500 3 17 3v11z"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  today: '<path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>', star: '<path d="M12 4l2.500 5.200 5.700.800-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.800z"/>', flame: '<path d="M12 21c-4 0-6.500-2.700-6.500-6.200 0-3.300 2.300-5 3.800-7.300.300 1.700 1 2.500 1.900 3C11 7.500 12 5 14.500 3c0 3.500 4 5.700 4 11.200 0 4-2.700 6.800-6.500 6.800z"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', repeat: '<path d="M4 11a7 7 0 017-6h7M15.500 2L18.500 5l-3 3M20 13a7 7 0 01-7 6H6M8.500 22L5.500 19l3-3"/>', scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 10a5.500 5.500 0 018 0M12 10.500V8"/>', down: '<path d="M6 9l6 6 6-6"/>', drop: '<path d="M12 3.500s6 6.300 6 10.700a6 6 0 01-12 0C6 9.800 12 3.500 12 3.500z"/>',
  camera: '<path d="M4 8h3l1.500-2.500h7L17 8h3a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z"/><circle cx="12" cy="13" r="3.500"/>', barcode: '<path d="M4 6v12M7.500 6v12M11 6v12M13.500 6v12M17 6v12M20 6v12"/>', search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>', edit: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', skip: '<path d="M6 5l9 7-9 7zM18 5v14"/>', prev: '<path d="M18 5l-9 7 9 7zM6 5v14"/>', play: '<path d="M8 5l11 7-11 7z"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>', speed: '<path d="M4 17a8.500 8.500 0 1116 0M12 15l4-5"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', share: '<path d="M12 15V3M8 6.500L12 3l4 3.500M7 10H5v11h14V10h-2"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.500"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500M20 14v2.500M14 17.500V20h2.500M20 20h.01"/>', addhome: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>', spark: '<path d="M12 3l2 6.500L20.500 12 14 14l-2 7-2-7-6.500-2L10 9.500z"/>', heart: '<path d="M12 20S4 15 4 9.200C4 6.500 6 5 8 5c1.700 0 3.200 1 4 2.500C12.800 6 14.300 5 16 5c2 0 4 1.500 4 4.200C20 15 12 20 12 20z"/>',
};
export const icon = n => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`);
/** The hourglass with a share k of its sand at the bottom. */
export const glass = (k, o) => raw(glassSvg(k, o));
export const fig = (id, still = false) => html`<canvas class="fig" data-ex="${id}" ${still ? raw('data-still') : ''} role="img" aria-label="${EX[id].name}"></canvas>`;

const dark = matchMedia('(prefers-color-scheme: dark)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
export const figColors = el => el?.closest('.fig-box') ? LIGHT : dark.matches ? DARK : LIGHT;
/** Draws the figures under root and animates them until they're removed. */
let tempoFor = id => EX[id].tempo;
export const useTempo = f => { tempoFor = f; };
export function animate(root) {
  const all = [...root.querySelectorAll('canvas[data-ex]')], live = all.filter(c => !('still' in c.dataset) && !calm.matches);
  const paint = (c, t) => { const ex = EX[c.dataset.ex]; draw(c, ex, t == null ? stillPose(ex) : poseAt(ex, tempoFor(ex.id), t), figColors(c), !('still' in c.dataset)); };
  // still ones further down a long list are drawn when they come near
  const near = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { near.unobserve(e.target); paint(e.target); } }, { rootMargin: '500px' });
  for (const c of all) if ('still' in c.dataset) near.observe(c); else requestAnimationFrame(() => paint(c));
  if (!live.length) return;
  const t0 = performance.now();
  const loop = now => { const on = live.filter(c => c.isConnected); if (!on.length) return; if (!document.hidden) on.forEach(c => paint(c, Math.max(0, now - t0) / 1000)); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

/** Opens a bottom sheet. handlers: { name: (element, close, dialog) }. Resolves with close()'s argument. */
export function sheet(title, body, handlers = {}, ready) {
  return new Promise(done => {
    const d = document.createElement('dialog'), back = document.activeElement; let out;
    d.setAttribute('aria-label', title);
    d.innerHTML = html`<div class="head"><h2 tabindex="-1" ${String(body).includes('autofocus') ? '' : raw('autofocus')}>${title}</h2><button class="icon" data-do="x" aria-label="Close">${icon('close')}</button></div><div class="body">${body}</div>`;
    const close = v => { out = v; d.close(); };
    d.addEventListener('click', e => { if (e.target === d) return close(); const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; e.stopPropagation(); if (b.dataset.do === 'x') close(); else handlers[b.dataset.do]?.(b, close, d); });
    for (const type of ['input', 'change']) d.addEventListener(type, e => { e.stopPropagation(); handlers[`${type}:${e.target.name}`]?.(e.target, close, d); });
    d.addEventListener('submit', e => { e.preventDefault(); handlers.submit?.(e.target, close, d); });
    d.addEventListener('close', () => { d.remove(); if (back?.isConnected) back.focus({ preventScroll: true }); done(out); });
    document.body.append(d); d.showModal(); d.querySelector('[autofocus]')?.focus({ preventScroll: true }); animate(d); ready?.(d, close);
  });
}
export const confirmSheet = (title, text, yes, danger = true) => sheet(title, html`<p>${text}</p><button class="btn wide ${danger ? 'danger' : 'fill'}" data-do="yes">${yes}</button><button class="btn wide text" data-do="x">Cancel</button>`, { yes: (_, close) => close(true) });

let timer;
export function toast(text, action, run) {
  const t = $('#toast'); clearTimeout(timer); if (!text) { t.innerHTML = ''; return; }
  t.innerHTML = html`<span>${text}</span>${action ? html`<button>${action}</button>` : ''}`;
  if (action) $('button', t).onclick = () => { t.innerHTML = ''; run(); };
  timer = setTimeout(() => { t.innerHTML = ''; }, action ? 8000 : 3200);
}
/** Share sheet, or a download / the clipboard where there isn't one. */
export async function share({ files, text, title, url }) {
  const data = { ...(files ? { files } : {}), ...(text ? { text } : {}), ...(title ? { title } : {}), ...(url ? { url } : {}) };
  try {
    if (navigator.share && (!files || navigator.canShare?.({ files }))) { await navigator.share(data); return true; }
    if (files) { for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } return true; }
    await navigator.clipboard.writeText([text, url].filter(Boolean).join('\n')); toast('Copied'); return true;
  } catch (e) { if (e.name !== 'AbortError') toast('Sharing didn’t work here.'); return false; }
}
