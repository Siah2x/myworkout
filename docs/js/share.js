// Sharing a workout as a QR code or link, scanning one, and the workouts people got from friends.
import { S, APP, save, workout, usual, units, kgOn } from './store.js';
import { pack, readCode, linkFor, idFor } from './share-code.js';
import { makeQR } from './qr.js';
import { readQR, scanQR } from './qr-read.js';
import { EX } from './exercises.js';
import { planSteps, targetText, has, LIMITS } from './planner.js';
import { EFFORT, move, totals, entryText, timeText, loadText, autoName } from './moves.js';
import { isTimed, headline, amountText } from './timed.js';
import { addWod } from './wod.js';
import { dayStr } from './dates.js';
import { screens, go, back, refresh, replace, bar, tab, top } from './nav.js';
import { $, html, raw, icon, fig, glass, sheet, toast, int, plural, share } from './ui.js';
import { mins, count, mainEx, expect, guideRow, restText } from './workouts.js';
import { logAgain, tile } from './log.js';
import { installSteps, installed, IOS, MAC } from './settings.js';
import { playing } from './player.js';

const WHY = {
  other: 'That code isn’t a workout. Ask your friend to open a workout and tap Share your workout.',
  part: 'Part of that link is missing. Copy the whole message and try again.',
  newer: 'This workout uses something your version doesn’t have yet. Close Hourglass and open it again to update, then try once more.',
};
const saved = id => S.shared.find(w => w.id === id);
const dots = l => l.filter(Boolean).map(t => t.replaceAll(' ', '\u00a0')).join('\u00a0· '); // wraps after a dot, never inside a part

/** The same workout with a friend's own activities swapped for this person's, where they have one like it. */
const asMine = w => ({ ...w, items: w.items.map(i => { const m = i.mine && mineLike(i.mine); return m ? { ...i, id: m.id, name: m.name, mine: undefined } : i; }) });
/** The copy of a friend's workout that's already here. */
const have = w => { if (!isTimed(w)) return saved(idFor(w)); const id = idFor(asMine(w)); return S.wods.find(x => idFor(x) === id); };

// what's in a workout
/** Minutes, size and calories, using this person's own weight and pace. */
function facts(w) {
  if (isTimed(w)) return `${headline(w)}\u00a0· ${plural(w.items.length, 'movement').replace(' ', '\u00a0')}`;
  if (w.kind === 'guided') { const k = expect(w, 1); return dots([`${mins(w, 1)} min`, plural(count(w), 'exercise'), k ? `~${int(k)} kcal` : '']); }
  const t = totals(w, kgOn(dayStr())); return dots([plural(w.items.length, 'activity', 'activities'), t.secs ? `${t.guess ? 'about ' : ''}${timeText(Math.max(60, Math.round(t.secs / 60) * 60))}` : '', t.kcal ? `~${int(t.kcal)} kcal` : '']);
}
const names = ids => { const l = ids.map(id => EX[id].name.toLowerCase()); return l.length > 4 ? `${l.slice(0, 3).join(', ')} and ${l.length - 3} more` : [l.slice(0, -1).join(', '), l.at(-1)].filter(Boolean).join(' and '); };
const NEED = { db: 'dumbbells, or filled water bottles,', kb: 'a kettlebell', band: 'a resistance band', pull: 'a pull-up bar', box: 'a bench or sturdy box', rope: 'a jump rope', bb: 'a barbell and rack', bench: 'a bench', machine: 'gym machines', cable: 'a cable machine' };
/** Things to know first: moves they go easy on, gear they don't have, activities that are new to them. */
function heads(w) {
  const ids = [...new Set(w.kind === 'guided' ? w.blocks.flatMap(b => b.items.map(i => i.ex)) : w.items.map(e => e.id).filter(id => Object.hasOwn(EX, id)))], out = [], own = w.kind !== 'guided' ? w.items.filter(e => e.mine && !mineLike(e.mine)).map(e => `“${e.name}”`) : [];
  for (const k in NEED) { const l = ids.filter(id => EX[id].meta.gear.includes(k)); if (l.length && !has(k, S.prefs)) out.push(`You need ${NEED[k]} for ${names(l)}.`); }
  for (const k of S.prefs.avoid) { const l = ids.filter(id => EX[id].meta.no.includes(k)); if (l.length) out.push(`You chose “${LIMITS[k]}”, and this has ${names(l)}.`); }
  return html`${out.length ? html`<section class="note stack gap8"><h3>Before you start</h3>${out.map(t => html`<p>${t}</p>`)}${w.kind === 'log' ? '' : html`<p class="small">You can ${isTimed(w) ? 'change the movements' : 'swap an exercise'} once the workout is added.</p>`}</section>` : ''}${isTimed(w) && heavy(w) ? html`<p class="small muted">The weights are what your friend set. You can change them after you add it, so pick what you can move well.</p>` : ''}${own.length ? html`<p class="small muted">${[...new Set(own)].join(', ')} ${own.length > 1 ? 'are your friend’s own activities. They’re' : 'is your friend’s own activity. It’s'} added to yours when you ${isTimed(w) ? 'add' : 'log'} this.</p>` : ''}`;
}
const hero = w => { const ex = w.kind === 'guided' ? mainEx(w) : w.items.map(e => move(e.id)?.ex).find(Boolean); return html`<section class="today"><div class="row top"><div class="grow stack tight"><p class="kick">From a friend</p><h2>${w.name}</h2>${w.focus ? html`<p class="small">${w.focus}</p>` : ''}<p class="strong">${facts(w)}</p></div>${ex ? html`<div class="fig-box">${fig(ex)}</div>` : ''}</div></section>`; };
function rows(w) {
  if (w.kind === 'guided') { const steps = planSteps(w, 1, 0).filter(s => s.ex && s.round === 1); let at = 0; return html`${w.blocks.map(b => html`<div class="row between base"><h2>${b.name}</h2><span class="small muted">${restText(b)}</span></div><div class="card list">${steps.slice(at, at += b.items.length).map(s => html`<div class="li"><span class="tile" aria-hidden="true">${fig(s.ex, true)}</span><span class="grow strong">${EX[s.ex].name}</span><span>${targetText(s)}</span></div>`)}</div>`)}`; }
  const u = units();
  if (isTimed(w)) return html`<div class="card list">${w.items.map(i => html`<div class="li">${tile(move(i.id) ?? i.mine)}<span class="grow"><span class="strong">${amountText(w, i)}</span> ${i.name}</span>${i.kg ? html`<span class="right">${loadText(i.kg, u)}</span>` : ''}</div>`)}${w.vest ? html`<div class="li">${tile({ icon: '🦺' })}<span class="grow">Weighted vest</span><span class="right">${loadText(w.vest, u)}</span></div>` : ''}</div>`;
  return html`<div class="card list">${w.items.map(e => { const m = move(e.id); return html`<div class="li">${tile(m ?? e.mine)}<span class="grow"><span class="strong">${e.name}</span><br><span class="small muted">${[entryText(e, u, m), `${EFFORT[e.eff ?? 1].toLowerCase()} effort`].filter(Boolean).join(' · ')}</span></span></div>`; })}</div>`;
}

// sharing
export function shareWorkout(w) { if (w) go('code', { w }); }
export const shareRow = w => html`<div class="row gap8"><button class="btn line sm grow" data-do="share">${icon('qr')}Share your workout</button>${saved(w.id) ? html`<button class="icon" data-do="more" aria-label="Rename or remove">${icon('dots')}</button>` : ''}</div>`;
const heavy = w => w.vest || w.items.some(i => i.kg);
const loaded = w => isTimed(w) ? heavy(w) : w.kind === 'log' && w.items.some(e => e.sets?.some(s => s.kg) || e.gear?.some(g => g.kg));
/** One line about what's being shared, under the code and on the picture. */
const brief = w => isTimed(w) ? facts(w) : w.kind === 'log' ? plural(w.items.length, 'activity', 'activities') : `${mins(w, 1)} min · ${plural(count(w), 'exercise')}`;
const titleOf = w => w.name || autoName(w.items);
/** Everything the code screen shows. The squares get smaller as a workout gets longer, so past a point it's only a link. */
function codeFor(w) {
  const text = pack({ ...w, kind: w.kind ?? 'guided' }, { loads: S.settings.shareLoads !== false }), url = text && linkFor(text);
  return { url, qr: url && (makeQR(url, { max: 13 }) ?? makeQR(url, { level: 'L', max: 16 })) };
}
function drawQR({ n, dark }) {
  let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (dark(x, y)) { let e = x; while (e < n && dark(e, y)) e++; d += `M${x + 4} ${y + 4}h${e - x}v1h${x - e}z`; x = e; }
  return raw(`<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`);
}
/** The code as a picture to send, made ahead because iPhones only open the share sheet straight after a tap. */
function picture({ n, dark }, title, sub) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.floor(1000 / (n + 8)), off = Math.round((1080 - k * n) / 2), line = (t, y, font, color) => { x.font = font; x.fillStyle = color; while (x.measureText(t).width > 960) t = `${[...t].slice(0, -2).join('')}…`; x.fillText(t, 540, y); };
  c.width = 1080; c.height = 1340; x.fillStyle = '#fff'; x.fillRect(0, 0, 1080, 1340); x.fillStyle = '#000'; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (dark(i, j)) x.fillRect(off + i * k, off + j * k, k, k);
  x.textAlign = 'center'; line(title, 1115, '700 72px "Barlow Condensed", sans-serif', '#0f2220'); line(sub, 1180, '34px -apple-system, "Segoe UI", Roboto, sans-serif', '#4c605b'); line(`Open ${APP}, tap + and Scan a workout`, 1270, '600 34px -apple-system, "Segoe UI", Roboto, sans-serif', '#0b5f58');
  return new File([Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), b => b.charCodeAt(0))], 'workout-code.png', { type: 'image/png' });
}
let lock = null, shot = null;
const awake = async on => { try { if (on) lock ??= await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { lock = null; } };
screens.code = {
  view({ w }) {
    const { url, qr } = codeFor(w), timed = isTimed(w), log = w.kind === 'log', on = S.settings.shareLoads !== false, lv = log || timed ? 1 : usual(w.id), has = timed ? `movements, amounts and ${w.kind === 'amrap' ? 'time limit' : 'rounds'}${loaded(w) ? on ? ', with weights' : ', without weights' : ''}` : log ? `activities, sets, reps, times, effort${loaded(w) ? on ? ', gear and weights' : ' and gear, without weights' : ' and gear'}` : 'exercises, reps, times and rests';
    return html`${bar('Share your workout')}<div class="scroll"><div class="col"><section class="qr">${qr ? html`<div role="img" aria-label="QR code for ${titleOf(w)}">${drawQR(qr)}</div>` : ''}<h2>${titleOf(w)}</h2><p class="small">${brief(w)}</p></section>
      ${qr ? html`<p class="center">On your friend’s phone, open Hourglass, tap <b>+</b> and choose <b>Scan a workout</b>.</p>` : html`<p class="note">This workout is too long for a code. ${url ? 'Send it as a link instead.' : 'Try sharing it in two parts.'}</p>`}
      ${loaded(w) ? html`<button class="toggle card" role="switch" aria-checked="${on}" data-do="loads"><span class="grow"><span class="strong">Include weights</span><br><span class="small muted">${timed ? `How heavy the movements${w.vest ? ' and the vest' : ''} are` : 'How heavy the sets and gear were'}</span></span><i></i></button>` : ''}
      ${url ? html`<div class="row gap8 two"><button class="btn ${qr ? 'line' : 'fill'} sm grow" data-do="link">${icon('share')}Send a link</button>${qr ? html`<button class="btn line sm grow" data-do="pic">${icon('qr')}Send a picture</button>` : ''}</div>` : ''}
      <p class="small muted">Only the workout is in it: its name, ${has}. Nothing about you, so no name, body weight, ${timed ? 'scores' : 'calories'}, dates or notes.${lv !== 1 ? ` Your friend starts at 100% difficulty, not at your ${Math.round(lv * 100)}%.` : ''}</p></div></div>`;
  },
  ready(_, { w }) { awake(true); shot = null; const { qr } = codeFor(w); if (qr) setTimeout(() => { if (top().p.w === w) try { shot = picture(qr, titleOf(w), brief(w)); } catch { /* no canvas */ } }, 300); },
  leave() { awake(false); shot = null; },
  do: {
    loads() { S.settings.shareLoads = S.settings.shareLoads === false; save(); refresh(); },
    link(_, { w }) { share({ text: `“${titleOf(w)}”, a workout for ${APP}. To add it, copy this whole message, open the app, tap + and choose Scan a workout.\n${codeFor(w).url}` }); },
    pic() { if (shot) share({ files: [shot] }); else toast('The picture isn’t ready yet. Try again.'); },
  },
};

// scanning
let stop = null, turn = 0;
const halt = () => { turn++; stop?.(); stop = null; };
const say = t => { const e = $('#say'); if (e && e.textContent !== t) e.textContent = t; };
/** Opens the preview for a code, or returns why it can't. Links in codes that aren't workouts are never opened. */
function take(text) { const { w, why } = readCode(text); if (!w) return why; halt(); navigator.vibrate?.(40); replace('getwork', { w, id: idFor(w) }); return ''; }
screens.scancode = {
  view: () => html`${bar('Scan a workout')}<div class="scroll"><div class="col"><div class="cam square"><video playsinline muted></video></div><p class="center" id="say" role="status">Point the camera at the code on your friend’s phone.</p>
    <div class="row gap8 two"><label class="btn line sm grow" style="cursor:pointer">${icon('camera')}Use a photo<input class="sr" type="file" accept="image/*" name="shot"></label><button class="btn line sm grow" data-do="paste">${icon('edit')}Paste a link</button></div>
    <p class="small muted">Your friend opens a workout and taps Share your workout. You’ll see what’s in it before anything is added. The picture stays on your device.</p></div></div>`,
  async ready(el) {
    halt(); const me = turn;
    try {
      const s = await scanQR($('video', el), ({ text, product }) => { if (me !== turn) return true; const why = product ? 'food' : take(text); if (why) say(why === 'food' ? 'That’s a product barcode. Scan those from the Food tab.' : WHY[why]); return !why; });
      if (me !== turn || top().name !== 'scancode') s(); else stop = s;
    } catch (e) { if (me !== turn) return; $('.cam', el).hidden = true; say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this app in Settings, or use a photo or link instead.' : 'No camera here. Use a photo of the code, or paste the link.'); }
  },
  leave: halt,
  on: {
    async 'change:shot'(el) {
      const f = el.files?.[0]; el.value = ''; if (!f) return; say('Reading the photo…'); let t; await new Promise(r => setTimeout(r, 30)); try { t = await readPhoto(f); } catch { return say('That photo couldn’t be read. Try another one.'); }
      if (top().name !== 'scancode') return; const why = t == null ? 'none' : take(t); if (why) say(why === 'none' ? 'No code found in that photo. Try a sharper one, with the whole code in it.' : WHY[why]);
    },
  },
  do: { async paste() { const on = !!stop; halt(); const t = await pasteSheet(); if (t) take(t); else if (on && top().name === 'scancode') refresh(); } },
};
/** Looks for a code in a photo: the whole picture first, then closer in. */
async function readPhoto(file) {
  const url = URL.createObjectURL(file), img = new Image(), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  try {
    img.src = url; await img.decode(); const w = img.naturalWidth, h = img.naturalHeight, big = Math.max(w, h);
    const look = (l, t, cw, ch, more) => { const k = Math.min(1, 1500 / Math.max(cw, ch)); c.width = Math.max(1, Math.round(cw * k)); c.height = Math.max(1, Math.round(ch * k)); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, l, t, cw, ch, 0, 0, c.width, c.height); return readQR(x.getImageData(0, 0, c.width, c.height), more); };
    let t = look(0, 0, w, h, true); if (t != null || big < 1500) return t;
    for (const a of [0, .25, .5]) for (const b of [0, .25, .5]) { t = look(w * a, h * b, w / 2, h / 2, false); if (t != null) return t; }
    return null;
  } finally { URL.revokeObjectURL(url); }
}
const pasteSheet = () => {
  const attempt = (t, c, d, quiet) => { const { w, why } = readCode(t); if (w) c(t); else if (!quiet) $('#err', d).textContent = !t.trim() ? 'Paste the link first.' : why === 'other' ? 'That isn’t a workout link. It should start with siah2x.github.io/myworkout.' : WHY[why]; };
  return sheet('Paste a link', html`<form class="stack"><p class="muted">Copy the message your friend sent, all of it, then paste it here.</p><label class="f">Link or message<textarea class="in" name="t" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" autofocus></textarea></label><p class="small hot" id="err" role="alert"></p>${navigator.clipboard?.readText ? html`<button type="button" class="btn fill wide" data-do="clip">Paste</button><button class="btn line wide">Open it</button>` : html`<button class="btn fill wide">Open it</button>`}</form>`, {
    async clip(_, c, d) { const f = $('[name=t]', d); try { f.value = await navigator.clipboard.readText(); attempt(f.value, c, d); } catch { f.focus(); $('#err', d).textContent = 'Hold your finger in the box and choose Paste.'; } },
    'input:t': (el, c, d) => { $('#err', d).textContent = ''; attempt(el.value, c, d, true); }, submit: (f, c, d) => attempt(f.elements.t.value, c, d),
  });
};

// adding
const show = w => [isTimed(w) ? 'wod' : w.kind === 'guided' ? 'preview' : 'saved', { id: w.id }];
/** Puts a friend's workout with this person's own. Returns it, or nothing if there's no space. */
function add(w, id) {
  const was = [S.shared, S.wods, S.myMoves]; let got;
  if (isTimed(w)) got = addWod({ ...w, items: adopt(w.items).map(({ id, name, n, u, kg }) => ({ id, name, n, u, kg })) }); else { got = { id, ...w }; S.shared = [got, ...S.shared]; }
  if (save()) return got;
  [S.shared, S.wods, S.myMoves] = was; save(); toast('This device is out of space for the app. Delete some old photos or make a backup.');
}
function addAndOpen(w, id) {
  const got = add(w, id); if (!got) return;
  if (!S.ready) { replace('hello'); return toast('Added. Set up the app and it’ll be under Workouts.'); }
  replace(...show(got)); toast('Added to your workouts');
}
const addFoot = w => have(w) ? html`<div class="foot"><button class="btn fill wide" data-do="open">Open it</button></div>` : html`<div class="foot"><button class="btn line" data-do="cancel">Cancel</button><button class="btn fill grow" data-do="add">Add to my workouts</button></div>`;
const hadNote = w => { const had = have(w); return had ? html`<p class="note">You already have this workout${had.name ? `, as “${had.name}”` : ''}.</p>` : ''; };
screens.getwork = {
  view: ({ w }) => html`${bar('Add this workout?')}<div class="scroll"><div class="col">${hadNote(w)}${hero(w)}${heads(w)}${rows(w)}</div></div>${addFoot(w)}`,
  do: { cancel: () => back(), add: (_, { w, id }) => addAndOpen(w, id), open: (_, { w }) => replace(...show(have(w))) },
};

// a link opened in a browser
// On iPhones a link opens in the browser, which can't reach the app on the Home Screen or its data. So this page never adds anything by itself.
export const isLink = hash => /^#w=/i.test(hash);
let got = { why: 'other' };
const header = t => S.ready ? bar(t) : html`<header class="bar"><span style="width:8px"></span><div class="mark">${glass(.62)}<span>${APP}</span></div></header>`;
const goApp = () => S.ready ? tab('home') : replace(installed() ? 'hello' : 'install');
screens.opened = {
  view({ hash }) {
    if (hash ?? isLink(location.hash)) got = readCode(hash ?? location.hash);
    const { w, why } = got, apart = IOS || MAC, direct = installed() || S.ready && !IOS;
    if (!w) return html`${header('Shared workout')}<div class="scroll"><div class="col"><h1>${why === 'newer' ? 'Update needed' : 'That link didn’t work'}</h1><p>${why === 'newer' ? 'This workout uses something this version doesn’t have yet. Reload the page to update, then open the link again.' : why === 'part' ? 'Part of it is missing. Ask your friend to send it again, or copy the whole link.' : WHY.other}</p><button class="btn fill wide" data-do="app">Go to ${APP}</button></div></div>`;
    const how = direct ? S.ready && !installed() && apart ? html`<p class="small muted">Do you use the app from your Dock? It keeps its own list. <button class="btn text sm start" data-do="copy">Copy the workout for it</button></p>` : ''
      : S.ready ? html`<section class="card stack"><h2>Where do you use Hourglass?</h2><p class="small muted">The app on your Home Screen and this browser keep separate lists.</p><button class="btn fill wide" data-do="copy">Copy it for the Home Screen app</button><button class="btn line wide" data-do="${have(w) ? 'open' : 'add'}">${have(w) ? 'You have it in this browser. Open it' : 'Add it in this browser'}</button></section>`
        : html`<section class="card stack"><h2>I have Hourglass</h2><p class="muted">It isn’t added yet, because this page can’t reach the installed app.</p><button class="btn fill wide" data-do="copy">Copy this workout</button></section><section class="card stack"><h2>I don’t have it yet</h2><p class="muted">It’s a free app a friend made. No account, no ads.</p><button class="btn line wide" data-do="get">Get the app</button><button class="btn text wide" data-do="add">Use it in this browser instead</button></section>`;
    return html`${header('A workout for you')}<div class="scroll"><div class="col">${direct ? hadNote(w) : ''}${hero(w)}${how}${S.ready ? heads(w) : ''}${rows(w)}</div></div>${direct ? addFoot(w) : ''}`;
  },
  leave() { if (isLink(location.hash)) history.replaceState(history.state, '', location.pathname + location.search); },
  do: {
    app: goApp, cancel: goApp, add: () => addAndOpen(got.w, idFor(got.w)), open: () => replace(...show(have(got.w))),
    async copy() {
      const url = linkFor(pack(got.w)); let ok = true; try { await navigator.clipboard.writeText(url); } catch { ok = false; }
      sheet(ok ? 'Copied. Now open the app' : 'Copy this link', html`${ok ? '' : html`<textarea class="in" readonly rows="4" aria-label="Link">${url}</textarea>`}<ol class="steps"><li>Open <b>Hourglass</b> from your ${IOS ? 'Home Screen' : MAC ? 'Dock' : 'apps'}.</li><li>Tap <b>+</b>, then <b>Scan a workout</b>.</li><li>Tap <b>Paste a link</b>.</li></ol><p class="small muted">If the code is still in front of you, scanning it from inside the app is quicker.</p>`);
    },
    get: () => sheet('Get the app', html`${installSteps()}<p class="small muted">Then tap <b>+</b> and <b>Scan a workout</b> in the app, and scan your friend’s code again or paste the link.</p>`),
  },
};
/** A link opened while the app is already running. */
addEventListener('hashchange', () => {
  const { hash } = location; if (!isLink(hash)) return; history.replaceState({ n: 0 }, '', location.pathname + location.search); if (playing()) return toast('Finish this workout first, then open the link again.');
  document.querySelector('dialog[open]')?.close(); (top().name === 'opened' ? replace : go)('opened', { hash });
});

// workouts from friends
const logRow = w => html`<button class="li" data-do="go" data-to="saved" data-p="${JSON.stringify({ id: w.id })}">${tile(move(w.items[0].id) ?? w.items[0].mine)}<span class="grow"><span class="strong">${w.name}</span><br><span class="small muted clip">${w.items.map(e => e.name).join(', ')}</span></span>${icon('next')}</button>`;
export const fromFriends = () => S.shared.length ? html`<h2>From friends</h2><div class="card list">${S.shared.map(w => w.kind === 'guided' ? guideRow(w) : logRow(w))}</div>` : '';
screens.saved = {
  view({ id }) {
    const w = saved(id); if (!w) return html`${bar('Workout')}<div class="col"><p>This workout was removed.</p></div>`;
    return html`${bar(w.name)}<div class="scroll"><div class="col"><p class="muted">${facts(w)}</p>${shareRow(w)}${heads(w)}${rows(w)}</div></div><div class="foot"><button class="btn fill wide" data-do="log">${icon('repeat')}Log this workout</button></div>`;
  },
  do: { share: (_, { id }) => shareWorkout(saved(id)), more: (_, { id }) => savedMenu(id), log: (_, { id }) => logSaved(saved(id)) },
};
const mineLike = o => S.myMoves.find(m => m.t === o.t && m.name.toLowerCase() === o.name.toLowerCase());
/** Entries this person can use: a friend's own activity is made here too, unless they have one like it. made collects the new ones. */
const adopt = (items, made = new Set()) => items.map(({ mine: o, ...e }, i) => {
  if (!o) return e; let m = mineLike(o);
  if (!m) { m = { id: `my-${Date.now()}-${i}`, name: o.name, icon: o.icon, t: o.t, met: [o.met * .8, o.met, o.met * 1.25].map(v => Math.round(v * 10) / 10), cat: 'mine', mine: true }; S.myMoves = [m, ...S.myMoves]; made.add(m.id); }
  return { ...e, id: m.id, name: m.name, met: m.met };
});
/** Opens the log with everything filled in. */
async function logSaved(w) {
  const before = S.myMoves, made = new Set(), items = adopt(w.items, made);
  await logAgain({ items, named: true, name: w.name });
  if (made.size && !S.draft?.items.some(e => made.has(e.id))) { S.myMoves = before; save(); }
}
export async function savedMenu(id) {
  const w = saved(id), a = await sheet(w.name, html`<button class="btn line wide" data-do="a" data-v="name">${icon('edit')}Rename</button><button class="btn danger wide" data-do="a" data-v="del">${icon('trash')}Remove</button><p class="small muted">Workouts you already did stay in your log.</p>`, { a: (b, c) => c(b.dataset.v) });
  if (a === 'name') {
    const n = await sheet('Rename', html`<form class="stack"><label class="f">Name<input class="in" name="n" maxlength="50" value="${w.name}" autocomplete="off" required autofocus></label><button class="btn fill wide">Save</button></form>`, { submit: (f, c) => { const v = f.elements.n.value.trim(); if (v) c(v); } });
    if (n) { w.name = n; save(); refresh(); }
  }
  if (a === 'del') {
    const at = S.shared.indexOf(w), lv = S.settings.level[id]; S.shared = S.shared.filter(x => x !== w); delete S.settings.level[id]; save(); back();
    toast(`${w.name} removed`, 'Undo', () => { S.shared = [...S.shared.slice(0, at), w, ...S.shared.slice(at)]; if (lv) S.settings.level[id] = lv; save(); refresh(); });
  }
}
