// Screen stack and event routing. A screen is { view, ready, leave, hold, do, on }.
import { $, html, icon, animate } from './ui.js';
import { fillPhotos } from './photos.js';

export const screens = {};
const TABS = [['home', 'today', 'Today'], ['train', 'move', 'Workouts'], null, ['food', 'food', 'Food'], ['progress', 'chart', 'Progress']];
let stack = [{ name: 'home', p: {} }], onAdd = () => {};
export const top = () => stack.at(-1);
/** What the + button in the tab bar does. */
export const useAdd = f => { onAdd = f; };

function paint(keep) {
  const cur = top(), s = screens[cur.name], el = $('#screen'), old = $('.scroll', el)?.scrollTop ?? 0, tab = TABS.some(t => t?.[0] === cur.name);
  el.className = `${tab ? 'tab' : ''} ${keep ? '' : 'enter'}`; el.innerHTML = s.view(cur.p);
  const bar = $('nav.tabs'); bar.hidden = !tab;
  bar.innerHTML = html`${TABS.map(t => t ? html`<button data-tab="${t[0]}" ${t[0] === cur.name ? html`aria-current="page"` : ''}>${icon(t[1])}${t[2]}</button>` : html`<button class="add" data-add aria-label="Add to your log">${icon('plus')}</button>`)}`;
  const sc = $('.scroll', el); if (sc) sc.scrollTop = keep ? old : cur.y ?? 0;
  animate(el); fillPhotos(el); s.ready?.(el, cur.p, !!keep);
}
const leave = () => { const c = top(); c.y = $('#screen .scroll')?.scrollTop ?? 0; screens[c.name].leave?.(c.p); };
export const refresh = () => paint(true);
export function go(name, p = {}) { leave(); stack.push({ name, p }); history.pushState({ n: stack.length }, ''); paint(); focusTitle(); }
export function replace(name, p = {}) { leave(); stack[stack.length - 1] = { name, p }; paint(); focusTitle(); }
export function back() { if (stack.length > 1) history.back(); else tab('home'); }
export function tab(name, p = {}) { leave(); const extra = stack.length - 1; stack = [{ name, p }]; if (extra) { skipPops++; history.go(-extra); } paint(); }
const focusTitle = () => { const h = $('#screen h1'); if (h) { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } };

let skipPops = 0;
addEventListener('popstate', e => {
  if (!e.state) return; // a link to this page was opened, nobody went back
  if (skipPops) { skipPops--; return; }
  const open = document.querySelector('dialog[open]');
  const c = top(), hold = open || screens[c.name].hold?.(c.p);
  if (hold) { open?.close(); history.pushState({ n: stack.length }, ''); return; }
  if (stack.length > 1) { leave(); stack.pop(); paint(); }
});

export function start(name) {
  stack = [{ name, p: {} }]; history.replaceState({ n: 1 }, '');
  document.addEventListener('click', e => {
    if (e.target.closest('[data-add]')) return onAdd();
    const t = e.target.closest('[data-tab]'); if (t) return tab(t.dataset.tab);
    const b = e.target.closest('#screen [data-do]'); if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.do === 'back') return back();
    if (d.do === 'go') return go(d.to, d.p ? JSON.parse(d.p) : {});
    screens[top().name].do?.[d.do]?.(b, top().p);
  });
  for (const type of ['input', 'change']) $('#screen').addEventListener(type, e => screens[top().name].on?.[`${type}:${e.target.name}`]?.(e.target, top().p));
  $('#screen').addEventListener('submit', e => { e.preventDefault(); screens[top().name].do?.submit?.(e.target, top().p); });
  let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; if (!document.querySelector('dialog[open]')) screens[top().name].resize?.($('#screen'), top().p); } });
  paint();
}
export const bar = (title, right = '') => html`<header class="bar"><button class="icon" data-do="back" aria-label="Back">${icon('back')}</button><h1>${title}</h1>${right}</header>`;
