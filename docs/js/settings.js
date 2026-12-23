// Install help, first run, settings and about.
import { S, APP, save, setWeight, replaceAll, newPlan, newExtras, planOff, planBack, units, suggested } from './store.js';
import { GOALS, LEVELS } from './planner.js';
import { move } from './moves.js';
import { ACTIVITY, suggest, maxCut, fastCut, floorFor, kgToLb, lbToKg, fmtKg } from './body.js';
import { dayStr, addDays, weekday, dayName } from './dates.js';
import { screens, go, back, refresh, replace, bar, tab } from './nav.js';
import { $, html, icon, glass, sheet, toast, num, int, clamp, plural, confirmSheet, share } from './ui.js';
import { picks, daysAndTime, focusAndLimits, prefHandlers } from './workouts.js';
import { backup, restore } from './progress.js';
import { clearPhotos } from './photos.js';
import { sendLog, clearFriends, MAKER } from './friends.js';

const ua = navigator.userAgent;
export const IOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(ua), MAC = /Macintosh/.test(ua) && !IOS;
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const inApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly/i.test(ua);

// install
export function installSteps() {
  if (inApp) return html`<ol class="steps"><li>This page is open inside another app. Tap its menu and choose <b>Open in Safari</b> (or your browser).</li><li>Then follow the steps you’ll see there.</li></ol>`;
  if (IOS) return html`<ol class="steps"><li>Tap <b>Share</b> ${icon('share')} in Safari. If you don’t see it, tap <b>···</b> first.</li><li>Scroll down and tap <b>Add to Home Screen</b> ${icon('addhome')}. It may be under <b>More</b>.</li><li>Leave <b>Open as Web App</b> on, then tap <b>Add</b>.</li><li>Open <b>Hourglass</b> from your Home Screen and set it up there.</li></ol>`;
  if (MAC) return html`<ol class="steps"><li>In Safari, open the <b>File</b> menu and choose <b>Add to Dock</b>. In Chrome, use the install icon in the address bar.</li><li>Open <b>Hourglass</b> from the Dock and set it up there.</li></ol>`;
  return html`<ol class="steps"><li>Open the browser menu ${ANDROID ? '⋮' : ''} and choose <b>Install app</b> or <b>Add to Home screen</b>.</li><li>Open <b>Hourglass</b> from your ${ANDROID ? 'home screen' : 'apps'} and set it up there.</li></ol>`;
}
screens.install = {
  view: () => html`<div class="scroll"><div class="hero">${glass(.62)}<h1 class="word">Hourglass<span>Fitness</span></h1><p>Workouts and food in one place. I made it for me and my friends. Free, no account, no ads.</p></div><div class="col"><h2>Put it on your ${IOS ? (/iPhone|iPod/.test(ua) ? 'iPhone' : 'iPad') : MAC ? 'Mac' : 'device'}</h2>${installSteps()}<p class="small muted">Set it up in the installed app, not here. The two keep separate logs, and the installed one is safer from being cleared.</p><button class="btn text wide" data-do="web">Use it in the browser instead</button></div></div>`,
  do: { web: () => replace('hello') },
};

// first run
let F = null, step = 0;
const form = () => F ??= { mode: '', you: structuredClone(S.you), goal: '', cut: null, prefs: structuredClone(S.prefs), exp: false, week: 3, favs: [] };
const MODES = {
  plan: { name: 'Yes, plan it for me', hint: 'A guided workout for each day you choose, with animated exercises. It adjusts to how you feel.' },
  log: { name: 'No, I’ll log my own', hint: 'Track anything you do: gym, runs, classes, sports. Sets, reps, time, extra weight and calories burned.' },
};
const HABITS = ['walk', 'run', 'weights', 'bike', 'yoga', 'pilates', 'hiit', 'swim', 'gymbike', 'hike', 'dance', 'stretching', 'soccer', 'basketball', 'tennis', 'climb', 'boxbag', 'rope'];
function about(y) {
  const u = y.units === 'us', inch = y.cm ? y.cm / 2.54 : 0, ft = inch ? Math.floor(Math.round(inch) / 12) : '', rest = inch ? Math.round(inch) % 12 : '';
  return html`<div class="seg">${[['metric', 'kg, cm'], ['us', 'lb, ft']].map(([k, l]) => html`<button type="button" data-do="units" data-v="${k}" aria-pressed="${k === y.units}">${l}</button>`)}</div>
    <label class="f">First name (optional)<input class="in" name="name" value="${y.name}" maxlength="24" autocomplete="given-name"></label>
    <div class="row"><label class="f">Age<input class="in" name="age" inputmode="numeric" value="${y.age || ''}"></label><label class="f">Weight (${u ? 'lb' : 'kg'})<input class="in" name="w" inputmode="decimal" value="${y.kg ? +(u ? kgToLb(y.kg) : y.kg).toFixed(1) : ''}"></label></div>
    ${u ? html`<div class="row"><label class="f">Height (ft)<input class="in" name="ft" inputmode="numeric" value="${ft}"></label><label class="f">(in)<input class="in" name="inch" inputmode="decimal" value="${rest}"></label></div>` : html`<label class="f">Height (cm)<input class="in" name="cm" inputmode="decimal" value="${y.cm ? Math.round(y.cm) : ''}"></label>`}
    <div class="f">Calorie formula for<div class="seg">${[['f', 'Female'], ['m', 'Male']].map(([k, l]) => html`<button type="button" data-do="sex" data-v="${k}" aria-pressed="${k === y.sex}">${l}</button>`)}</div></div>
    ${y.sex !== 'm' ? html`<button type="button" class="toggle" role="switch" aria-checked="${y.pregnant}" data-do="preg"><span class="grow">Pregnant or breastfeeding</span><i></i></button>` : ''}
    <h2>Your day, apart from workouts</h2><div class="stack gap8">${picks(ACTIVITY, y.activity, 'activity')}</div><p class="small hot" id="err" role="alert"></p>`;
}
const goalDays = n => html`<div class="chips">${[1, 2, 3, 4, 5, 6, 7, 0].map(d => html`<button type="button" class="chip" data-do="week" data-v="${d}" aria-pressed="${d === n}">${d ? plural(d, 'day') : 'No goal'}</button>`)}</div>`;
const FAST = 'That’s a fast pace. It’s harder to keep up and can cost you muscle. Check with your doctor first.';
const mostText = max => `${int(max)} kcal is the most the app sets for you. Going further should only happen with a doctor.`;
function result() {
  const { you, goal } = F, s = suggest(you, goal, F.cut), cut = s.burn - s.kcal, max = maxCut(you);
  return html`<h1>${you.name ? `${you.name}, here’s` : 'Here’s'} your start</h1>
    <section class="card center"><p class="muted">Food target for the day</p><div class="num huge accent">${int(s.kcal)}</div><p>kcal, with about <b>${s.protein} g</b> protein</p>${s.weekly > .05 ? html`<p class="small muted">At that pace, roughly ${fmtKg(s.weekly, you.units)} a week.</p>` : ''}</section>
    ${goal === 'fat' && max && !F.off ? html`<section class="card stack gap8"><div class="row between"><span><span class="strong">Daily deficit</span><br><span class="small muted">How far under what you burn</span></span><span class="step cut"><button type="button" class="icon" data-do="cut" data-v="-1" aria-label="Smaller deficit" ${cut <= 0 ? 'disabled' : ''}>${icon('minus')}</button><output>${int(cut)}</output><button type="button" class="icon" data-do="cut" data-v="1" aria-label="Bigger deficit" ${cut >= max ? 'disabled' : ''}>${icon('plus')}</button></span></div>${cut >= max ? html`<p class="small muted">${mostText(max)}</p>` : ''}${fastCut(cut, s.burn) ? html`<p class="small hot">${FAST}</p>` : ''}${F.cut != null ? html`<button type="button" class="btn text sm start" data-do="uncut">Use the suggestion</button>` : ''}</section>` : ''}
    ${s.notes.map(n => html`<p class="note">${n}</p>`)}<p class="muted">You burn about ${int(s.burn)} kcal a day before workouts. That’s an estimate from your age, height, weight and day, so treat the target as a starting point. If a doctor or dietitian gave you a number, use theirs: Settings › Food target.</p>
    <button type="button" class="toggle card" role="switch" aria-checked="${!!F.off}" data-do="off"><span class="grow"><span class="strong">I don’t want a calorie target</span><br><span class="small muted">You can still log food whenever you like.</span></span><i></i></button>
    <p class="small muted">${APP} gives general fitness information, not medical advice. Check with your doctor before starting if you have a heart condition, are pregnant, have been unwell, or haven’t exercised in a long time. Stop if you feel pain, dizziness or chest discomfort.</p>`;
}
const P = {
  mode: () => html`<div class="mark">${glass(.5)}<span>Welcome to ${APP}</span></div><h1>Do you want a daily workout plan?</h1><div class="stack gap8">${picks(MODES, F.mode, 'mode')}</div><p class="muted small">You can switch any time in Settings, and log extra workouts either way.</p>`,
  goal: () => html`<h1>What do you want most?</h1><div class="stack gap8">${picks(GOALS, F.goal, 'goal')}</div>`,
  about: () => html`<h1>About you</h1><p class="muted">Used to work out calories eaten and burned. It stays on this device.</p>${about(F.you)}`,
  level: () => html`<h1>How fit do you feel?</h1><p class="muted">Pick the easier one if you’re not sure. The plan adjusts after every workout.</p><div class="stack gap8">${picks(LEVELS, F.exp ? F.prefs.exp : '', 'exp')}</div>`,
  week: () => html`<h1>Your week</h1>${daysAndTime(F.prefs)}`, focus: () => html`<h1>Make it yours</h1>${focusAndLimits(F.prefs)}`,
  habits: () => html`<h1>Your week</h1><h2>How many days do you want to be active?</h2>${goalDays(F.week)}<h2>What do you usually do?</h2><p class="muted small">These go first when you log a workout. There are many more to search, and you can add your own.</p><div class="chips">${HABITS.map(move).map(m => html`<button type="button" class="chip" data-do="habit" data-v="${m.id}" aria-pressed="${F.favs.includes(m.id)}">${m.icon} ${m.name}</button>`)}</div>`,
  result,
};
const pages = () => F.mode === 'log' ? ['mode', 'goal', 'about', 'habits', 'result'] : ['mode', 'goal', 'about', 'level', 'week', 'focus', 'result'];
/** Reads the About fields into y. Returns [field, message] for the first wrong one, or nothing. */
function readAbout(y, el) {
  const v = n => num($(`[name=${n}]`, el)?.value); y.name = $('[name=name]', el).value.trim();
  const age = v('age'), kg = y.units === 'us' ? lbToKg(v('w')) : v('w'), cm = y.units === 'us' ? (v('ft') * 12 + (v('inch') || 0)) * 2.54 : v('cm');
  if (age > 0) y.age = Math.floor(age); if (kg > 0) y.kg = Math.round(kg * 100) / 100; if (cm > 0) y.cm = Math.round(cm * 10) / 10;
  if (!(age >= 13 && age <= 100)) return ['age', age > 0 && age < 13 ? `${APP} is for ages 13 and up.` : 'Enter your age in years.'];
  if (!(kg >= 25 && kg <= 350)) return ['w', 'Enter your weight.']; if (!(cm >= 120 && cm <= 230)) return [y.units === 'us' ? 'ft' : 'cm', 'Enter your height.'];
}
const showErr = ([n, t]) => { const f = $(`[name=${n}]`) ?? $(`[data-do=${n}]`), p = $('#err'); f.setAttribute('aria-invalid', 'true'); f.oninput = () => { f.removeAttribute('aria-invalid'); p.textContent = ''; }; (f.closest('.row') ?? f.closest('.f')).after(p); p.textContent = t; f.focus(); f.scrollIntoView({ block: 'center' }); };
/** Buttons on the About page, for a draft y. */
const aboutDo = (y, again) => ({
  units(b) { y.units = b.dataset.v; again(); }, sex(b) { y.sex = b.dataset.v; if (y.sex === 'm') y.pregnant = false; again(); }, preg() { y.pregnant = !y.pregnant; again(); },
});
const keep = () => { const el = $('#screen'); if ($('[name=age]', el)) readAbout(F.you, el); };
const again = () => { keep(); refresh(); };
const flow = f => b => { keep(); f(b); };
screens.hello = {
  view: () => { form(); const l = pages(), n = l.length; return html`<header class="bar"><button class="icon" data-do="prev" aria-label="Back" ${step ? '' : html`style="visibility:hidden"`}>${icon('back')}</button><div class="prog" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${step + 1}" aria-label="Step ${step + 1} of ${n}">${l.map((_, i) => html`<i class="${i <= step ? 'on' : ''}"></i>`)}</div><span style="width:44px"></span></header><div class="scroll"><form class="col" style="gap:16px">${P[l[step]]()}<button class="sr" tabindex="-1" aria-hidden="true">Next</button></form></div><div class="foot"><button class="btn fill wide" data-do="next">${step === n - 1 ? 'Start' : 'Next'}</button></div>`; },
  do: {
    set(b) {
      const k = b.dataset.k, v = b.dataset.v; keep();
      if (k === 'activity') { F.you.activity = v; return refresh(); }
      if (k === 'mode') F.mode = v; else if (k === 'goal') { if (v !== F.goal) F.cut = null; F.goal = v; } else { F.prefs.exp = Number(v); F.exp = true; }
      refresh(); const at = step; setTimeout(() => { if (F && step === at) screens.hello.do.next(); }, 220); // one answer per page, so go on
    },
    units: flow(b => aboutDo(F.you, refresh).units(b)), sex: flow(b => aboutDo(F.you, refresh).sex(b)), preg: flow(() => aboutDo(F.you, refresh).preg()), off() { F.off = !F.off; refresh(); },
    cut(b) { const s = suggest(F.you, F.goal, F.cut), now = s.burn - s.kcal, up = Number(b.dataset.v) > 0; F.cut = clamp(up ? Math.floor(now / 50) * 50 + 50 : Math.ceil(now / 50) * 50 - 50, 0, maxCut(F.you)); refresh(); }, uncut() { F.cut = null; refresh(); },
    week(b) { F.week = Number(b.dataset.v); refresh(); }, habit(b) { const v = b.dataset.v; F.favs = F.favs.includes(v) ? F.favs.filter(x => x !== v) : [...F.favs, v]; refresh(); },
    flip: b => prefHandlers(F.prefs, again).flip(b), day: b => prefHandlers(F.prefs, again).day(b), mins: b => prefHandlers(F.prefs, again).mins(b), db: () => prefHandlers(F.prefs, again).db(),
    prev() { keep(); if (step) { step--; refresh(); $('#screen .scroll').scrollTop = 0; } },
    submit: () => screens.hello.do.next(),
    next() {
      const l = pages(), now = l[step];
      if (now === 'mode' && !F.mode || now === 'goal' && !F.goal || now === 'level' && !F.exp) return toast('Pick one to go on.');
      if (now === 'about') { const e = readAbout(F.you, $('#screen')); if (e) return showErr(e); if (!F.you.sex) return showErr(['sex', 'Pick Female or Male. The calorie formula needs it.']); }
      if (step < l.length - 1) { step++; refresh(); $('#screen .scroll').scrollTop = 0; return; }
      const s = suggest(F.you, F.goal, F.cut), day = dayStr(), plan = F.mode === 'plan';
      Object.assign(S, { you: F.you, goal: F.goal, prefs: F.prefs, ready: true }); S.target = F.off ? { ...S.target, kcal: 0, protein: 0, by: 'off', kg: F.you.kg } : { kcal: s.kcal, protein: s.protein, by: 'app', kg: F.you.kg, cut: F.cut };
      setWeight(day, F.you.kg);
      if (plan) newPlan(); else { S.plan = null; S.weekGoal = F.week; S.favs = F.favs; newExtras(); }
      F = null; step = 0; navigator.storage?.persist?.().catch(() => {}); tab('home'); if (plan) go('planready');
    },
  },
};

// about me, once the app is set up
let Y = null;
const keepMe = () => readAbout(Y.you, $('#screen')), againMe = () => { keepMe(); refresh(); };
screens.me = {
  view: () => { Y ??= { you: structuredClone(S.you), goal: S.goal }; return html`${bar('About me')}<div class="scroll"><form class="col" style="gap:16px">${about(Y.you)}${S.plan ? '' : html`<h2>Goal</h2><div class="stack gap8">${picks(GOALS, Y.goal, 'goal')}</div>`}<button class="sr" tabindex="-1" aria-hidden="true">Save</button></form></div><div class="foot"><button class="btn fill wide" data-do="ok">Save</button></div>`; },
  leave() { Y = null; },
  do: {
    set(b) { keepMe(); if (b.dataset.k === 'goal') Y.goal = b.dataset.v; else Y.you.activity = b.dataset.v; refresh(); },
    units(b) { keepMe(); aboutDo(Y.you, refresh).units(b); }, sex(b) { keepMe(); aboutDo(Y.you, refresh).sex(b); }, preg() { keepMe(); aboutDo(Y.you, refresh).preg(); },
    submit: () => screens.me.do.ok(),
    ok() {
      const e = keepMe(); if (e) return showErr(e);
      const kg = Y.you.kg, was = S.you.kg; S.you = Y.you; if (S.goal !== Y.goal) S.target.cut = null; S.goal = Y.goal;
      if (kg !== was) setWeight(dayStr(), kg);
      let msg = 'Saved';
      if (S.target.by === 'app') { const s = suggested(), old = S.target.kcal; S.target = { ...S.target, kcal: s.kcal, protein: s.protein, kg }; if (s.kcal !== old) msg = `Saved. Your food target is now ${int(s.kcal)} kcal`; }
      save(); back(); toast(msg);
    },
  },
};

// settings
const sw = (k, t, sub) => html`<button class="toggle" role="switch" aria-checked="${S.settings[k]}" data-do="flag" data-k="${k}"><span class="grow">${t}<br><span class="small muted">${sub}</span></span><i></i></button>`;
const link = (d, t, sub = '') => html`<button class="li" data-do="${d}"><span class="grow">${t}${sub ? html`<br><span class="small muted">${sub}</span>` : ''}</span>${icon('next')}</button>`;
screens.settings = {
  view: () => html`${bar('Settings')}<div class="scroll"><div class="col">
    <div class="card list">${link('me', 'About me', `${fmtKg(S.you.kg, S.you.units)}${S.plan ? '' : `, goal: ${GOALS[S.goal].name.toLowerCase()}`}`)}${link('target', 'Food target', S.target.by === 'off' ? 'Off' : `${int(S.target.kcal)} kcal, ${S.target.protein} g protein${S.target.by === 'me' ? ', set by you' : S.target.cut ? `, ${int(Math.min(S.target.cut, maxCut(S.you)))} kcal deficit` : ''}`)}</div>
    <h2>Workouts</h2><div class="card list"><button class="toggle" role="switch" aria-checked="${!!S.plan}" data-do="planning"><span class="grow">Daily workout plan<br><span class="small muted">${S.plan ? 'On. You can log extra workouts too.' : 'Off. You log what you do.'}</span></span><i></i></button>
      ${S.plan ? link('plan', 'My plan', `${GOALS[S.goal].name}, ${plural(S.plan.workouts.length, 'day')} a week, ${S.prefs.mins} min`) : link('weekly', 'Weekly goal', S.weekGoal ? `${plural(S.weekGoal, 'active day')} a week` : 'None')}
      <div class="set">Weights and gear in<div class="seg">${[['kg', 'Kilograms'], ['lb', 'Pounds']].map(([k, l]) => html`<button data-do="load" data-v="${k}" aria-pressed="${units().load === k}">${l}</button>`)}</div></div>${link('remind', 'Workout reminders', 'Adds your workout days to your calendar')}</div>
    <h2>During guided workouts</h2><div class="card list">${sw('voice', 'Voice', 'Says each exercise and what’s next')}${sw('countReps', 'Count reps out loud', 'For slower exercises')}${sw('beeps', 'Beeps', 'Countdown and rep sounds')}<div class="set">Get-ready time<div class="seg">${[5, 10, 15, 20].map(n => html`<button data-do="prep" data-v="${n}" aria-pressed="${S.settings.prepSecs === n}">${n} s</button>`)}</div></div></div>
    <h2>Friends</h2><div class="card list">${link('send', 'Send my log', `Show ${MAKER} how you’re doing, if you want to`)}${link('friends', 'Friends’ logs', 'Open logs that people sent you')}</div>
    <h2>Your data</h2><div class="card list">${link('backup', 'Save a backup', S.backupAt ? `Last one ${S.backupAt}` : 'Your log lives only on this device')}<label class="li" style="cursor:pointer"><span class="grow">Restore a backup</span>${icon('next')}<input class="sr" type="file" name="file" accept="application/json,.json"></label>${link('erase', html`<span class="bad">Erase everything</span>`)}</div>
    <h2>The app</h2><div class="card list">${installed() ? '' : link('install', 'Put it on the Home Screen')}${link('tell', 'Share the app with a friend')}${link('about', 'About, privacy and credits')}</div></div></div>`,
  on: { 'change:file': el => { const f = el.files[0]; el.value = ''; if (f) restore(f); } },
  do: {
    flag(b) { S.settings[b.dataset.k] = !S.settings[b.dataset.k]; save(); refresh(); }, prep(b) { S.settings.prepSecs = Number(b.dataset.v); save(); refresh(); },
    load(b) { S.settings.load = b.dataset.v; save(); refresh(); }, planning: switchPlan, weekly: weeklySheet,
    plan: () => go('plan'), me: () => go('me'), backup, send: sendLog, friends: () => go('friends'), about: () => go('about'), remind, target: targetSheet,
    install: () => sheet('Put it on the Home Screen', html`${installSteps()}<p class="small muted">Make a backup first and restore it there: the installed app starts with an empty log.</p>`),
    tell: () => share({ title: APP, text: 'A free app for workouts and food that a friend made. No account, no ads.', url: location.href.split(/[?#]/)[0] }),
    async erase() { if (await confirmSheet('Erase everything?', 'Your workouts, plan, meals, photos and weights are deleted from this device. This can’t be undone.', 'Erase everything')) { await clearPhotos().catch(() => {}); clearFriends(); replaceAll({}); step = 0; F = null; tab('hello'); } },
  },
};
async function switchPlan() {
  if (S.plan) {
    if (!await confirmSheet('Switch the plan off?', 'You’ll log your own workouts instead. Everything you’ve logged stays, and your plan is kept in case you want it back.', 'Switch it off', false)) return;
    planOff(); refresh(); return toast('Plan switched off', 'Undo', () => { const p = S.oldPlan; if (p) { S.plan = p; S.oldPlan = null; save(); refresh(); } });
  }
  if (!S.oldPlan) return go('plan');
  const a = await sheet('Switch the plan on', html`<button class="btn fill wide" data-do="a" data-v="old">Bring back my last plan</button><button class="btn line wide" data-do="a" data-v="new">Make a new one</button><p class="small muted">Your log stays either way.</p>`, { a: (b, c) => c(b.dataset.v) });
  if (a === 'new') go('plan'); if (a === 'old') { planBack(); refresh(); toast('Your plan is back'); }
}
async function weeklySheet() {
  const n = await sheet('Weekly goal', html`<p class="muted">How many days a week do you want to be active?</p>${goalDays(S.weekGoal)}`, { week: (b, c) => c(Number(b.dataset.v)) });
  if (n != null) { S.weekGoal = n; save(); refresh(); }
}
/** Edits the food target. Calories and deficit follow each other. */
export async function targetSheet() {
  const auto = suggest(S.you, S.goal), T = S.target, fl = floorFor(S.you.sex), max = auto ? maxCut(S.you) : 0, on = T.by !== 'off'; let typed = '';
  const pace = k => {
    if (!auto || !(k > 0)) return ''; const cut = auto.burn - k;
    return Math.abs(cut) < 25 ? 'That’s about what you burn, so your weight should stay steady.' : cut < 0 ? `That’s ${int(-cut)} kcal over what you burn.` : `${int(cut)} kcal under what you burn, roughly ${fmtKg(cut * 7 / 7700, S.you.units)} a week.${fastCut(cut, auto.burn) ? ` ${FAST}` : ''}`;
  };
  const show = (d, k, c) => { d.querySelectorAll('[data-do=cut]').forEach(b => b.setAttribute('aria-pressed', String(c !== '' && Number(b.dataset.v) === c))); $('#pace', d).textContent = pace(k); $('#err', d).textContent = ''; delete d.dataset.ok; };
  const now = on && auto && T.kcal ? auto.burn - T.kcal : '', start = now >= 0 ? now : '';
  const byCut = (d, c, own) => { // own: they typed it, so leave the box alone
    const f = $('form', d).elements, s = suggest(S.you, S.goal, c); typed = 'c'; if (!own) f.c.value = c;
    f.k.value = s.kcal; if (T.by !== 'me' && f.p.dataset.own !== '1') f.p.value = s.protein; show(d, s.kcal, c);
  };
  const r = await sheet('Food target', html`<form class="stack">${auto ? html`<p class="muted">You burn about ${int(auto.burn)} kcal a day before workouts.</p>` : ''}
    <div class="row top"><label class="f">Calories a day<input class="in" name="k" inputmode="numeric" maxlength="5" autocomplete="off" value="${T.kcal || ''}"></label>${max ? html`<label class="f">Deficit<input class="in" name="c" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="0" value="${start}"></label>` : ''}</div>
    ${max ? html`<div class="chips">${[0, 250, 500, 750].filter(v => v <= max).map(v => html`<button type="button" class="chip" data-do="cut" data-v="${v}" aria-pressed="${v === start}">${v ? `${v} under` : 'No deficit'}</button>`)}</div>` : auto && !auto.notes.length ? html`<p class="small muted">The app doesn’t set a deficit here, because it would take you under ${int(fl)} kcal.</p>` : ''}
    <p class="small muted" id="pace" aria-live="polite">${on ? pace(T.kcal) : ''}</p>
    <label class="f">Protein (g)<input class="in" name="p" inputmode="numeric" maxlength="3" autocomplete="off" value="${T.protein || ''}"></label><p class="small hot" id="err" role="alert"></p><button class="btn fill wide">Save</button>${auto ? html`<button type="button" class="btn soft wide" data-do="app">Use the suggestion: ${int(auto.kcal)} kcal, ${auto.protein} g</button>${auto.notes.map(n => html`<p class="small muted">${n}</p>`)}` : ''}<button type="button" class="btn text wide" data-do="off">No target, just log</button></form>`, {
    app: (_, c) => c({ kcal: auto.kcal, protein: auto.protein, by: 'app', cut: null }), off: (_, c) => c({ kcal: 0, protein: 0, by: 'off', cut: null }),
    cut: (b, _, d) => byCut(d, Number(b.dataset.v)),
    'input:c': (el, _, d) => { const v = el.value.trim() ? num(el.value) : 0; if (v >= 0 && v <= max) byCut(d, Math.round(v), true); else { typed = 'c'; $('#pace', d).textContent = ''; $('#err', d).textContent = v > max ? mostText(max) : 'Enter the deficit as a number.'; } },
    'input:k': (el, _, d) => { const k = num(el.value), c = auto && k > 0 && k <= auto.burn ? auto.burn - Math.round(k) : ''; typed = 'k'; const f = el.form.elements.c; if (f) f.value = c; show(d, k, c); },
    'input:p': el => { typed ||= 'p'; el.dataset.own = '1'; },
    submit(f, c, d) {
      const k = num(f.elements.k.value), p = f.elements.p.value.trim() ? num(f.elements.p.value) : 0, bad = t => { $('#err', d).textContent = t; };
      if (!typed && on) return c();
      if (!(p >= 0 && p <= 400)) return bad('Enter protein in grams.');
      if (typed === 'c') {
        const v = f.elements.c.value.trim() ? num(f.elements.c.value) : 0; if (!(v >= 0)) return bad('Enter the deficit as a number.'); if (v > max) return bad(mostText(max));
        const cut = Math.round(v), s = suggest(S.you, S.goal, cut); if (!p || Math.round(p) === s.protein) return c({ kcal: s.kcal, protein: s.protein, by: 'app', cut });
      }
      if (!(k >= 800 && k <= 6000)) return bad('Enter a number between 800 and 6,000.');
      if (k < fl && !d.dataset.ok) { d.dataset.ok = 1; return bad(`Under ${int(fl)} kcal should only be on a doctor’s advice. If yours set this number, tap Save again.`); }
      c({ kcal: Math.round(k), protein: Math.round(p), by: 'me', cut: null });
    },
  });
  if (r) { S.target = { ...r, kg: S.you.kg }; save(); refresh(); toast(r.by === 'off' ? 'Target switched off' : `Target set to ${int(r.kcal)} kcal`); }
}
async function remind() {
  let days = S.plan ? Object.keys(S.plan.week).map(Number).sort() : [1, 3, 5];
  const strip = () => html`${[1, 2, 3, 4, 5, 6, 7].map(d => html`<button type="button" class="${days.includes(d) ? 'done' : ''}" data-do="day" data-v="${d}" aria-pressed="${days.includes(d)}" aria-label="${dayName(d)}"><span>${dayName(d, 'narrow')}</span><b>${days.includes(d) ? icon('check') : ''}</b></button>`)}`;
  const t = await sheet('Workout reminders', html`<form class="stack"><p>Adds a repeating event with an alert to your calendar.</p><div class="week">${strip()}</div><label class="f">Time<input class="in" type="time" name="t" value="07:00" required></label><button class="btn fill wide">Make the calendar file</button><p class="small muted">Open the file and choose “Add All”. If you change your days later, delete the old event first.</p></form>`, {
    day(b, _, d) { const v = Number(b.dataset.v); if (days.includes(v)) { if (days.length > 1) days = days.filter(x => x !== v); } else days = [...days, v].sort(); $('.week', d).innerHTML = strip(); }, submit: (f, c) => c(f.elements.t.value),
  });
  if (!t) return;
  let d = dayStr(); while (!days.includes(weekday(d))) d = addDays(d, 1);
  const p = n => String(n).padStart(2, '0'), [h, m] = t.split(':').map(Number), stamp = `${d.replaceAll('-', '')}T`, on = days.map(x => ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][x - 1]).join(','), len = (S.plan ? S.prefs.mins : 30) + 5;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP}//EN`, 'BEGIN:VEVENT', `UID:hourglass-${Date.now()}@hourglass`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${stamp}${p(h)}${p(m)}00`, `DURATION:PT${len}M`, `RRULE:FREQ=WEEKLY;BYDAY=${on}`, 'SUMMARY:Workout', `DESCRIPTION:Open ${APP} and ${S.plan ? 'press Start' : 'log what you did'}.`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Workout', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  await sheet('Calendar file ready', html`<button class="btn fill wide" data-do="go">${icon('share')}Add to my calendar</button>`, { go: async (_, c) => { await share({ files: [new File([ics], 'hourglass-reminders.ics', { type: 'text/calendar' })] }); c(); } });
}
screens.about = {
  view: () => html`${bar('About')}<div class="scroll"><div class="col"><div class="mark">${glass(.62)}<span>${APP}</span></div><h2>What this is</h2><p>A hobby project by ${MAKER}, made for me and my friends. It isn’t a company or a product. I used AI extensively to write the code, so if something looks wrong, tell me.</p><p>It used to be called MyWorkout. The web address still says that, so logs on people’s phones keep working.</p>
    <h2>Your data</h2><p>There’s no account and no server. Your workouts, plan, meals, photos and weights are stored on this device, and food photos are recognized on the device too. I can’t see any of it unless you use Send my log in Settings and send me the file yourself.</p><p>When you share a workout, its code or link holds only that workout: its name, activities, sets, times, effort and gear, and the weights unless you switch them off. Nothing about you is in it, and your scores stay out too. The link carries the workout after the #, and browsers never send that part to the site.</p><p>Two other things use the internet, only when you ask: looking up a barcode or searching packaged products sends that number or those words to Open Food Facts. The site that hosts the app can see that your device loaded it, as with any website.</p>
    <h2>How sure are the numbers?</h2><p>Calories come from typical values and the portion you pick. Photo recognition only suggests a name; it can be wrong, it doesn’t see oil or sauce, and it must not be used to check for allergens.</p><p>Calories burned come from how hard an activity usually is, how long it took and your weight. A weighted vest, backpack or ankle weights are added to your weight. Weights you hold or lift aren’t, because they work differently: use Effort for those. Real numbers vary a lot from person to person, and they’re never added to your food target.</p>
    <h2>Not medical advice</h2><p>This is general fitness information. Talk to a doctor about a medical diet, pain, illness, pregnancy, or an eating disorder now or in the past.</p>
    <h2>Credits</h2><p class="small muted">Packaged products: <a class="accent" href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, Open Database Licence. Food recognition: Google AIY food classifier V1, Apache 2.0, converted to a smaller format. Effort values: <a class="accent" href="https://pacompendium.com" target="_blank" rel="noopener">2024 Compendium of Physical Activities</a>. Typeface: Barlow Condensed, SIL Open Font Licence. Well-known timed workouts: <a class="accent" href="https://www.crossfit.com" target="_blank" rel="noopener">crossfit.com</a>. CrossFit is a trademark of CrossFit, LLC, which has nothing to do with this app. Exercise figures and everything else: made for this app.</p></div></div>`,
};
