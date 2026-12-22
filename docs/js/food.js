// Food tab, meal editor, search and barcode screens.
import { S, save, MEALS, mealNow, mealsOn, dayTotal, dayBurn, sum } from './store.js';
import { food, search, searchOnline, byBarcode, portion, recent, remember } from './foods.js';
import { recognise } from './vision.js';
import { readPhoto, putPhoto, delPhoto, forget, getPhoto } from './photos.js';
import { scan, checksumOk, cleanCode } from './barcode.js';
import { dayStr, addDays, relDay, hhmm, clock } from './dates.js';
import { screens, go, back, refresh, replace, bar, tab, top } from './nav.js';
import { targetSheet } from './settings.js';
import { $, html, icon, sheet, toast, int, num, clamp, plural, confirmSheet, share } from './ui.js';

let day = dayStr(), seenToday = day;
const draft = (o = {}) => ({ id: 0, day, time: hhmm(), meal: mealNow(), items: [], note: '', photo: 0, fresh: true, ...o });
const g1 = v => Math.round(v);
const iconOf = m => ({ Breakfast: '🍳', Lunch: '🍱', Dinner: '🍽️', Snack: '🍎', Drink: '🥤' })[m.meal] ?? '🍽️';
const pic = (m, cls = 'pic') => m.photo ? html`<img class="${cls}" data-photo="${m.photo}" alt="">` : html`<span class="${cls}">${(m.items[0] && food(m.items[0].id)?.icon) || iconOf(m)}</span>`;

// the day
function ring(kcal, target) {
  const r = 58, c = 2 * Math.PI * r, k = target ? clamp(kcal / target, 0, 1) : 0, over = target && kcal > target * 1.05;
  return html`<div class="ring" role="img" aria-label="${int(kcal)} kcal eaten${target ? ` of ${int(target)}` : ''}"><svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--fill)" stroke-width="12"/>${k ? html`<circle cx="66" cy="66" r="${r}" fill="none" stroke="${over ? 'var(--hot)' : 'var(--main)'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c * k} ${c}"/>` : ''}</svg><div><span class="num">${int(kcal)}</span><span class="small muted">kcal</span></div></div>`;
}
const macro = (name, v, t) => html`<div><div class="row between small"><span>${name}</span><span class="strong">${g1(v)}${t ? ` / ${t}` : ''} g</span></div>${t ? html`<div class="meter"><i style="width:${clamp(v / t, 0, 1) * 100}%"></i></div>` : ''}</div>`;
screens.food = {
  view() {
    const now = dayStr(); if (now !== seenToday) { if (day === seenToday) day = now; seenToday = now; }
    const t = dayTotal(day), T = S.target, on = T.by !== 'off' && T.kcal, left = on ? T.kcal - t.kcal : 0, meals = mealsOn(day), w = S.water[day] ?? 0, y = addDays(day, -1);
    return html`<div class="scroll"><div class="col"><header class="row"><button class="icon" data-do="day" data-v="-1" aria-label="Day before">${icon('back')}</button><h1 class="grow center">${relDay(day)}</h1><button class="icon" data-do="day" data-v="1" aria-label="Day after" ${day >= now ? html`disabled style="opacity:.25"` : ''}>${icon('next')}</button></header>
      <section class="card row" style="gap:18px">${ring(t.kcal, on ? T.kcal : 0)}<div class="grow stack gap8"><p class="strong">${!on ? 'Just logging, no target' : left >= 0 ? `${int(left)} kcal left of ${int(T.kcal)}` : `${int(-left)} kcal over ${int(T.kcal)}`}</p>${macro('Protein', t.p, on ? T.protein : 0)}${on ? html`<div class="row wrap small muted" style="gap:2px 14px"><span style="white-space:nowrap">Carbs ${g1(t.c)} g</span><span style="white-space:nowrap">Fat ${g1(t.f)} g</span></div>` : html`${macro('Carbs', t.c)}${macro('Fat', t.f)}`}<button class="btn text sm start" data-do="target">${on ? 'Change target' : 'Set a target'}</button></div></section>
      ${dayBurn(day) ? html`<p class="small muted ico">${icon('flame')}About ${int(dayBurn(day))} kcal burned in workouts. That isn’t added to your target.</p>` : ''}
      <div class="row gap8"><label class="btn fill grow" style="cursor:pointer">${icon('camera')}Take photo<input class="sr" type="file" accept="image/*" capture="environment" name="photo"></label><label class="btn soft" style="cursor:pointer">Library<input class="sr" type="file" accept="image/*" name="photo"></label></div>
      <div class="row gap8"><button class="btn line sm grow" data-do="search">${icon('search')}Search</button><button class="btn line sm grow" data-do="scan">${icon('barcode')}Barcode</button><button class="btn line sm grow" data-do="quick">${icon('edit')}Type it</button></div>
      ${meals.length ? html`<div class="card list">${meals.map(m => { const k = sum(m.items); return html`<button class="li" data-do="open" data-id="${m.id}">${pic(m)}<span class="grow"><span class="strong">${m.meal}</span> <span class="small muted">${clock(m.time)}</span><br><span class="small ${m.items.length ? '' : 'hot'}">${m.items.length ? m.items.map(i => i.name).join(', ') : 'Tap to say what it was'}</span></span><span class="strong">${m.items.length ? int(k.kcal) : ''}</span></button>`; })}</div>` : html`<div class="center muted" style="padding:14px 0"><p>${day === now ? 'Nothing logged yet today.' : 'Nothing logged this day.'}</p>${mealsOn(y).length ? html`<button class="btn text" data-do="copy">Copy everything from ${relDay(y).toLowerCase()}</button>` : ''}</div>`}
      <section class="card row"><div class="grow stack gap8"><span class="strong">Water <span class="muted small">${plural(w, 'glass', 'glasses')}</span></span><div class="drops" aria-hidden="true">${Array.from({ length: Math.max(8, w) }, (_, i) => html`<i class="${i < w ? 'on' : ''}"></i>`)}</div></div><button class="icon" data-do="water" data-v="-1" aria-label="One glass less">${icon('minus')}</button><button class="icon" data-do="water" data-v="1" aria-label="One glass more">${icon('plus')}</button></section>
      <p class="small muted">Calorie numbers are estimates. Portions guessed from a photo are often 20% off or more, so look at the week, not one meal.</p></div></div>`;
  },
  do: {
    day(b) { const d = addDays(day, Number(b.dataset.v)); if (d <= dayStr()) { day = d; refresh(); } },
    water(b) { S.water[day] = clamp((S.water[day] ?? 0) + Number(b.dataset.v), 0, 30); save(); refresh(); },
    target: targetSheet, search: () => go('add', { d: draft(), first: true }), scan: () => go('scan', { d: draft(), first: true }),
    async quick() { const i = await typeIt(); if (i) { const d = draft({ items: [i] }); store(d); refresh(); toast(`${i.name} added`, 'Undo', () => { S.meals = S.meals.filter(m => m.id !== d.id); save(); refresh(); }); } },
    open(b) { const m = S.meals.find(x => x.id === Number(b.dataset.id)); if (m) go('meal', { d: { ...structuredClone(m), fresh: false } }); },
    copy() { const y = addDays(day, -1), t = Date.now(), added = mealsOn(y).filter(m => m.items.length).map((m, i) => ({ ...structuredClone(m), id: t + i, day, photo: 0 })); S.meals.push(...added); save(); refresh(); toast(`${plural(added.length, 'meal')} copied`, 'Undo', () => { const ids = new Set(added.map(m => m.id)); S.meals = S.meals.filter(m => !ids.has(m.id)); save(); refresh(); }); },
  },
  on: { 'change:photo': el => takePhoto(el, draft()) },
};
/** Starts a meal for today from the + menu. */
export async function foodFrom(what, file) {
  day = seenToday = dayStr(); const d = draft();
  if (what === 'photo') return readShot(file, d);
  if (what === 'search') return go('add', { d, first: true });
  if (what === 'scan') return go('scan', { d, first: true });
  const i = await typeIt(); if (i) { d.items.push(i); store(d); tab('food'); toast(`${i.name} added`, 'Undo', () => { S.meals = S.meals.filter(m => m.id !== d.id); save(); refresh(); }); }
}
const takePhoto = (el, d) => { const f = el.files?.[0]; el.value = ''; if (f) return readShot(f, d); };
async function readShot(f, d) {
  toast('Reading the photo…');
  let p; try { p = await readPhoto(f); } catch { return toast('That photo couldn’t be read. Try another one.'); }
  toast('');
  d.shot = p; d.shotUrl && URL.revokeObjectURL(d.shotUrl); d.shotUrl = URL.createObjectURL(new Blob([p.full], { type: 'image/jpeg' })); d.ideas = 'busy';
  if (top().name === 'meal') refresh(); else go('meal', { d });
  try { d.ideas = await recognise(p.views); } catch { d.ideas = []; }
  const box = $('#ideas'); if (box && top().p.d === d) box.innerHTML = ideas(d);
}
/** Saves a draft as a meal. */
async function store(d) {
  const isNew = !d.id; if (isNew) d.id = Date.now();
  const m = { id: d.id, day: d.day, time: d.time, meal: d.meal, items: d.items, note: d.note.trim(), photo: d.photo };
  const put = () => { S.meals = [...S.meals.filter(x => x.id !== m.id), m]; return save(); };
  if (d.shot) { const { full, thumb } = d.shot; d.shot = null; try { forget(m.id); await putPhoto(m.id, { full, thumb }); m.photo = d.photo = m.id; } catch { toast('Saved, but there was no room for the photo.'); } }
  if (!put()) toast('This device is out of space for the app. Delete some old photos or make a backup.');
}

// meal editor
function ideas(d) {
  if (d.ideas === 'busy') return html`<p class="muted small">Looking at the photo on your device…</p>`;
  if (!d.ideas) return '';
  if (!d.ideas.length) return html`<p class="muted small">Not sure what this is. Search for it, or type it in.</p>`;
  return html`<p class="small muted" style="margin-bottom:8px">${d.ideas[0].p > .3 ? 'Could it be one of these? Tap everything that’s right.' : 'Not sure about this one; mixed plates are hard. If none of these fit, add each food yourself.'}</p><div class="chips">${d.ideas.slice(0, d.ideas[0].p > .3 ? 6 : 4).map(i => html`<button class="chip" data-do="idea" data-id="${i.food}" data-n="${i.dish}">${food(i.food).icon} ${i.dish}</button>`)}</div>`;
}
screens.meal = {
  view({ d }) {
    const t = sum(d.items), src = d.shotUrl;
    return html`${bar(d.fresh ? 'New meal' : d.meal, d.fresh ? '' : html`<button class="icon" data-do="more" aria-label="More">${icon('dots')}</button>`)}<div class="scroll"><div class="col" style="padding-top:4px">
      ${src ? html`<img class="photo" src="${src}" alt="Your meal">` : d.photo ? html`<img class="photo" data-photo="${d.photo}" data-size="full" alt="Your meal">` : ''}<div id="ideas">${ideas(d)}</div>
      ${d.items.length ? html`<div class="card list">${d.items.map((i, k) => html`<div class="li"><button class="row grow" data-do="item" data-k="${k}" style="text-align:left"><span class="pic s">${food(i.id)?.icon ?? '🍽️'}</span><span class="grow"><span class="strong">${i.name}</span><br><span class="small muted">${i.u ?? `${i.g} g`} · ${g1(i.p)} g protein</span></span><span class="strong">${int(i.kcal)}</span></button><button class="icon" data-do="drop" data-k="${k}" aria-label="Remove ${i.name}" style="margin-right:-10px">${icon('close')}</button></div>`)}<div class="li strong"><span class="grow">Total</span><span>${int(t.kcal)} kcal</span></div></div><p class="small muted">${g1(t.p)} g protein · ${g1(t.c)} g carbs · ${g1(t.f)} g fat</p>` : ''}
      <div class="row gap8"><button class="btn soft sm grow" data-do="add">${icon('plus')}Add food</button><button class="btn line sm" data-do="scan" aria-label="Scan a barcode">${icon('barcode')}</button>${src || d.photo ? '' : html`<label class="btn line sm" style="cursor:pointer" aria-label="Add a photo">${icon('camera')}<input class="sr" type="file" accept="image/*" name="photo"></label>`}</div>
      <div class="chips slide">${MEALS.map(m => html`<button class="chip" data-do="meal" data-v="${m}" aria-pressed="${m === d.meal}">${m}</button>`)}</div>
      <div class="row"><label class="f">Day<input class="in" type="date" name="day" value="${d.day}" max="${dayStr()}"></label><label class="f">Time<input class="in" type="time" name="time" value="${d.time}"></label></div>
      <label class="f">Note (optional)<textarea class="in" name="note" maxlength="500" placeholder="e.g. fried in butter, shared the fries">${d.note}</textarea></label></div></div>
      <div class="foot"><button class="btn fill wide" data-do="save">Save${d.items.length ? ` · ${int(t.kcal)} kcal` : ''}</button></div>`;
  },
  on: { 'input:note': (el, { d }) => { d.note = el.value; }, 'change:day': (el, { d }) => { if (el.value && el.value <= dayStr()) d.day = el.value; else el.value = d.day; }, 'change:time': (el, { d }) => { if (el.value) d.time = el.value; }, 'change:photo': (el, { d }) => takePhoto(el, d) },
  do: {
    async idea(b, { d }) { const f = food(b.dataset.id), i = await portionSheet({ ...f, name: b.dataset.n === f.name ? f.name : b.dataset.n }, null, b.dataset.n !== f.name ? `Using typical numbers for: ${f.name.toLowerCase()}.` : ''); if (i) { d.items.push(i); refresh(); } },
    add: (_, { d }) => go('add', { d }), scan: (_, { d }) => go('scan', { d }),
    async item(b, { d }) { const k = Number(b.dataset.k), old = d.items[k], f = food(old.id), n = f ? await portionSheet({ ...f, name: old.name }, old) : await typeIt(old); if (n) { d.items[k] = n; refresh(); } },
    drop(b, { d }) { const [i] = d.items.splice(Number(b.dataset.k), 1); refresh(); toast(`${i.name} removed`, 'Undo', () => { d.items.splice(Number(b.dataset.k), 0, i); if (top().p.d === d) refresh(); }); },
    meal(b, { d }) { d.meal = b.dataset.v; refresh(); },
    async save(_, { d }) { if (!d.items.length && !d.shot && !d.photo && !d.note.trim()) return toast('Add a food first.'); await store(d); day = d.day; tab('food'); if (!d.items.length) toast('Saved. Add what it was to count the calories.'); },
    async more(_, { d }) {
      const a = await sheet(d.meal, html`${d.items.length ? html`<button class="btn soft wide" data-do="a" data-v="again">Log this again today</button>` : ''}<button class="btn line wide" data-do="a" data-v="ask">${icon('share')}Ask an AI app you already have</button><p class="small muted">Shares the photo and a ready-made question, for a second opinion on the calories.</p><button class="btn danger wide" data-do="a" data-v="del">${icon('trash')}Delete this meal</button>`, { a: (b, c) => c(b.dataset.v) });
      if (a === 'again') { store(draft({ day: dayStr(), items: structuredClone(d.items), meal: d.meal })); day = dayStr(); tab('food'); toast('Logged for today'); }
      if (a === 'ask') askAI(d);
      if (a === 'del' && await confirmSheet('Delete this meal?', 'The meal and its photo are removed. This can’t be undone.', 'Delete')) { S.meals = S.meals.filter(m => m.id !== d.id); save(); if (d.photo) { delPhoto(d.photo).catch(() => {}); forget(d.photo); } tab('food'); }
    },
  },
  leave({ d }) { if (d.shotUrl && !d.shot && d.photo) { URL.revokeObjectURL(d.shotUrl); d.shotUrl = ''; } },
};
async function askAI(d) {
  const text = `Estimate the calories, protein, carbs and fat in this meal (${d.meal.toLowerCase()}).${d.items.length ? ` I think it's: ${d.items.map(i => `${i.name} (${i.u ?? i.g + ' g'})`).join(', ')}.` : ''}${d.note ? ` Note: ${d.note}` : ''} Give one best number for each and say what you're unsure about.`;
  const p = d.photo ? await getPhoto(d.photo).catch(() => null) : null;
  share({ text, ...(p ? { files: [new File([p.full], 'meal.jpg', { type: 'image/jpeg' })] } : {}) });
}

// how much?
function portionSheet(f, old, hint = '') {
  const S0 = f.servings?.length ? f.servings : [['100 g', 100]], last = old ? { g: old.g, s: old.s, q: old.q } : S.lastPortion[f.id];
  let s = last?.s != null && last.s < S0.length ? last.s : 0, q = last?.q ?? 1, g = last?.g ?? S0[s][1], own = last ? last.s == null : false;
  const now = () => portion(f, own ? g : S0[s][1] * q);
  const body = () => { const n = now(); return html`${f.brand ? html`<p class="muted">${f.brand}</p>` : ''}<div class="chips">${S0.map(([l, w], k) => html`<button class="chip" data-do="s" data-k="${k}" aria-pressed="${!own && k === s}">${l}${/\d ?g\b/.test(l) ? '' : html` <span class="small">${w} g</span>`}</button>`)}</div>
    <div class="row between"><div class="step food"><button class="icon" data-do="q" data-v="-1" aria-label="Less">${icon('minus')}</button><output>${own ? `${Math.round(g)} g` : `× ${q}`}</output><button class="icon" data-do="q" data-v="1" aria-label="More">${icon('plus')}</button></div><label class="f" style="max-width:130px">or grams<input class="in" name="g" inputmode="decimal" value="${own ? Math.round(g) : ''}" placeholder="${Math.round(S0[s][1] * q)}"></label></div>
    <div class="center"><span class="num accent" style="font-size:46px" id="k">${int(n.kcal)}</span> kcal<br><span class="small muted" id="m">${g1(n.p)} g protein · ${g1(n.c)} g carbs · ${g1(n.f)} g fat</span></div>${hint ? html`<p class="small muted">${hint}</p>` : ''}${f.off ? html`<p class="small muted">From Open Food Facts, added by its users. Check it against the label.</p>` : ''}<button class="btn fill wide" data-do="ok">${old ? 'Update' : 'Add'}</button>`; };
  const again = d => { $('.body', d).innerHTML = body(); };
  return sheet(f.name, body(), {
    s: (b, _, d) => { s = Number(b.dataset.k); own = false; q = 1; again(d); },
    q: (b, _, d) => { const v = Number(b.dataset.v); if (own) g = clamp(g + v * 10, 5, 3000); else q = clamp(q + v * (q < 1 || q === 1 && v < 0 ? .25 : .5), .25, 20); again(d); },
    'input:g': (el, _, d) => { const v = num(el.value); if (!(v > 0 && v <= 5000)) return; own = true; g = v; const n = now(); $('#k', d).textContent = int(n.kcal); $('#m', d).textContent = `${g1(n.p)} g protein · ${g1(n.c)} g carbs · ${g1(n.f)} g fat`; $('output', d).textContent = `${Math.round(g)} g`; d.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', 'false')); },
    ok: (_, c) => { const i = { ...now(), ...(own ? { s: null, q: 1 } : { s, q, u: f.unit ? (q === 1 ? '1 portion' : `${q} portions`) : q === 1 ? S0[s][0] : `${q} × ${S0[s][0]}` }) }; S.lastPortion[f.id] = { s: i.s, q: i.q, g: i.g }; if (f.off || f.mine) remember({ ...food(f.id), ...f }); save(); c(i); },
  });
}
/** Typed-in food, also used for unknown barcodes. */
async function typeIt(old, code = '') {
  let per = code ? 100 : 0, keep = !!code;
  const v = old ?? {}, field = (l, n, x = '', o = '') => html`<label class="f">${l}<input class="in" name="${n}" inputmode="decimal" value="${x}" ${o}></label>`;
  const r = await sheet(code ? 'Add this product' : 'Type it in', html`<form class="stack">${code ? html`<p class="muted">Not in the database yet. Copy the numbers from the label once and the app will know it next time.</p>` : ''}
    <label class="f">What is it?<input class="in" name="name" value="${v.name ?? ''}" maxlength="80" autocomplete="off" required ${old ? '' : 'autofocus'}></label>
    ${old ? '' : html`<div class="seg" id="per"><button type="button" data-do="per" data-v="0" aria-pressed="${!per}">For what I ate</button><button type="button" data-do="per" data-v="100" aria-pressed="${!!per}">Per 100 g</button></div>`}
    <div class="row">${field('Calories (kcal)', 'kcal', v.kcal, 'required')}${field('Protein (g)', 'p', v.p)}</div><div class="row">${field('Carbs (g)', 'c', v.c)}${field('Fat (g)', 'f', v.f)}</div><p class="small hot" id="err" role="alert"></p>
    ${old ? '' : html`<button type="button" class="toggle" role="switch" aria-checked="${keep}" data-do="keep"><span class="grow">Keep it in my foods</span><i></i></button>`}<button class="btn fill wide">${old ? 'Update' : 'Add'}</button></form>`, {
    per: (b, _, d) => { per = Number(b.dataset.v); d.querySelectorAll('#per button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); },
    keep: b => { keep = !keep; b.setAttribute('aria-checked', String(keep)); },
    submit: (f, close, d) => {
      const get = n => f.elements[n].value.trim() ? num(f.elements[n].value) : 0, name = f.elements.name.value.trim(), kcal = num(f.elements.kcal.value), [p, c, ft] = ['p', 'c', 'f'].map(get), bad = m => { $('#err', d).textContent = m; };
      if (!name) return bad('Give it a name.'); if (!(kcal >= 0)) return bad('Enter the calories as a number.'); if ([p, c, ft].some(Number.isNaN)) return bad('Protein, carbs and fat need to be numbers.');
      if (kcal > (per ? 950 : 6000)) return bad(per ? 'Nothing has more than about 900 kcal per 100 g. Is that the kJ number?' : 'That’s a lot for one meal. Check the number.');
      close({ name, kcal: Math.round(kcal), p, c, f: ft });
    },
  });
  if (!r) return null;
  if (old) return { ...old, ...r };
  const f = { id: code ? 'off-' + code : 'my-' + Date.now(), code, ...r, brand: '', servings: per ? [['100 g', 100]] : [['1 portion', 100]], unit: !per, icon: '🍽️', mine: true };
  if (keep) { remember(f); save(); }
  if (per) return portionSheet(f);
  return { id: keep ? f.id : '', name: r.name, g: 100, u: '1 portion', kcal: r.kcal, p: r.p, c: r.c, f: r.f, s: 0, q: 1 };
}
function put({ d, first }, i) { d.items.push(i); if (first) replace('meal', { d }); else back(); }

// search
let q = '', online = null;
const rowOf = f => html`<button class="li" data-do="food" data-id="${f.id}"><span class="pic s">${f.icon}</span><span class="grow"><span class="strong">${f.name}</span><br><span class="small muted">${f.brand ? f.brand + ' · ' : ''}${f.unit ? '1 portion' : f.servings[0][0]}</span></span><span>${int(f.kcal * f.servings[0][1] / 100)} <span class="small muted">kcal</span></span></button>`;
function results() {
  if (!q.trim()) { const r = recent(); return r.length ? html`<h2>Eaten lately</h2><div class="card list">${r.map((i, k) => html`<button class="li" data-do="again" data-k="${k}"><span class="pic s">${food(i.id)?.icon ?? '🍽️'}</span><span class="grow"><span class="strong">${i.name}</span><br><span class="small muted">${i.u ?? `${i.g} g`}</span></span><span>${int(i.kcal)} <span class="small muted">kcal</span></span></button>`)}</div>` : html`<p class="muted">Try “rice”, “fried egg” or “latte”. For anything with a label, the barcode is quickest.</p>`; }
  const r = search(q);
  return html`${r.length ? html`<div class="card list">${r.map(rowOf)}</div>` : html`<p class="muted">Nothing in the built-in list for “${q.trim()}”.</p>`}
    ${online === 'busy' ? html`<p class="muted center">Searching Open Food Facts…</p>` : online?.error ? html`<p class="hot">${online.error}</p>` : online ? html`<h2>Packaged products</h2>${online.length ? html`<div class="card list">${online.map(rowOf)}</div><p class="small muted">Product data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener" class="accent">Open Food Facts</a>, open database licence.</p>` : html`<p class="muted">No products found.</p>`}` : html`<button class="btn line wide" data-do="online">Look for packaged products online</button>`}
    <button class="btn text wide" data-do="type">Type the numbers in myself</button>`;
}
const show = () => { const b = $('#res'); if (b) b.innerHTML = results(); };
screens.add = {
  view: () => { q = ''; online = null; return html`${bar('Add food')}<div class="scroll"><div class="col" style="padding-top:4px"><form><input class="in" type="search" name="q" placeholder="Search foods" aria-label="Search foods" autocomplete="off" autocorrect="off" enterkeyhint="search"></form><div id="res" class="stack">${results()}</div></div></div>`; },
  ready: el => $('[name=q]', el).focus(),
  on: { 'input:q': el => { q = el.value.slice(0, 80); online = null; show(); } },
  do: {
    submit: () => document.activeElement?.blur(),
    async online() { const mine = q; online = 'busy'; show(); let r; try { r = await searchOnline(mine.trim()); } catch (e) { r = { error: !navigator.onLine ? 'You’re offline. The built-in list still works.' : e.message === 'busy' ? 'Open Food Facts is busy. Try again in a minute.' : 'Open Food Facts didn’t answer. Try again, or type the numbers in.' }; } if (mine === q) { online = r; show(); } },
    async food(b, p) { const id = b.dataset.id, f = (Array.isArray(online) && online.find(x => x.id === id)) || food(id), i = f && await portionSheet(f); if (i) put(p, i); },
    async again(b, p) { const i = recent()[Number(b.dataset.k)], f = food(i.id), n = f ? await portionSheet({ ...f, name: i.name }, i) : structuredClone(i); if (n) put(p, n); },
    async type(_, p) { const i = await typeIt(); if (i) put(p, i); },
  },
};

// barcode
let stop = null, turn = 0;
const halt = () => { turn++; stop?.(); stop = null; };
async function lookUp(code, p) {
  const say = t => { const e = $('#say'); if (e) e.textContent = t; }, here = () => top().name === 'scan';
  say(`Looking up ${code}…`);
  let f; try { f = await byBarcode(code); } catch { if (here()) { say(navigator.onLine ? 'The product database didn’t answer. Try again, or type the numbers in.' : 'You’re offline, so this product can’t be looked up. You can type the numbers in.'); const a = $('#after'); if (a) a.hidden = false; a.dataset.code = code; } return; }
  if (!here()) return;
  const i = f ? await portionSheet(f) : await typeIt(null, code);
  if (i) put(p, i); else if (here()) refresh();
}
screens.scan = {
  view: () => html`${bar('Scan a barcode')}<div class="scroll"><div class="col"><div class="cam"><video playsinline muted></video></div><p class="center" id="say" role="status">Hold the barcode across the red line.</p><div id="after" hidden><button class="btn soft wide" data-do="type">Type the numbers in</button></div>
    <form class="row"><input class="in" name="code" inputmode="numeric" placeholder="Or type the number" aria-label="Barcode number" autocomplete="off" maxlength="14"><button class="btn line sm">Look up</button></form><p class="small muted">The picture stays on your device. Only the barcode number is sent, to Open Food Facts, a free public database.</p></div></div>`,
  async ready(el, p) {
    halt(); const me = turn;
    try { const s = await scan($('video', el), code => { stop = null; navigator.vibrate?.(40); lookUp(code, p); }); if (me !== turn || top().name !== 'scan') s(); else stop = s; }
    catch (e) { const t = $('#say'); if (t && me === turn) t.textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this app in Settings, or type the number below.' : 'No camera here. Type the number under the bars instead.'; const c = $('.cam'); if (c && me === turn) c.hidden = true; }
  },
  leave: halt,
  do: {
    submit(f, p) { const c = f.elements.code.value.replace(/\D/g, ''); if (![8, 12, 13, 14].includes(c.length) || !checksumOk(c)) return toast('That number doesn’t look right. Check the digits.'); halt(); lookUp(cleanCode(c), p); },
    async type(_, p) { const i = await typeIt(null, $('#after').dataset.code); if (i) put(p, i); },
  },
};
