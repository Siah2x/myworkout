// Install help, first run, settings and about.
import { S, save, setWeight, replaceAll } from './store.js';
import { GOALS, LEVELS, makePlan } from './planner.js';
import { ACTIVITY, suggest, floorFor, kgToLb, lbToKg, fmtKg } from './body.js';
import { dayStr, addDays, weekday, dayName } from './dates.js';
import { screens, go, refresh, replace, bar, tab } from './nav.js';
import { $, html, icon, fig, sheet, toast, num, int, confirmSheet, share } from './ui.js';
import { picks, daysAndTime, focusAndLimits, prefHandlers, newPlan } from './workouts.js';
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
  if (IOS) return html`<ol class="steps"><li>Tap <b>Share</b> ${icon('share')} in Safari. If you don’t see it, tap <b>···</b> first.</li><li>Scroll down and tap <b>Add to Home Screen</b> ${icon('addhome')}. It may be under <b>More</b>.</li><li>Leave <b>Open as Web App</b> on, then tap <b>Add</b>.</li><li>Open <b>MyWorkout</b> from your Home Screen and set it up there.</li></ol>`;
  if (MAC) return html`<ol class="steps"><li>In Safari, open the <b>File</b> menu and choose <b>Add to Dock</b>. In Chrome, use the install icon in the address bar.</li><li>Open <b>MyWorkout</b> from the Dock and set it up there.</li></ol>`;
  return html`<ol class="steps"><li>Open the browser menu ${ANDROID ? '⋮' : ''} and choose <b>Install app</b> or <b>Add to Home screen</b>.</li><li>Open <b>MyWorkout</b> from your ${ANDROID ? 'home screen' : 'apps'} and set it up there.</li></ol>`;
}
screens.install = {
  view: () => html`<div class="scroll"><div class="hero"><div class="fig-box">${fig('jacks')}</div><h1>MyWorkout</h1><p>A workout plan and food diary I made for me and my friends. Free, no account, no ads.</p></div><div class="col" style="padding-top:22px"><h2>Put it on your ${IOS ? (/iPhone|iPod/.test(ua) ? 'iPhone' : 'iPad') : MAC ? 'Mac' : 'device'}</h2>${installSteps()}<p class="small muted">Set it up in the installed app, not here. The two keep separate logs, and the installed one is safer from being cleared.</p><button class="btn text wide" data-do="web">Use it in the browser instead</button></div></div>`,
  do: { web: () => replace('hello') },
};

// first run
let F = null, step = 0;
const form = () => F ??= { you: structuredClone(S.you), goal: S.ready ? S.goal : '', prefs: structuredClone(S.prefs), seen: S.ready, exp: S.ready };
const W = 6, last = W - 1;
function about(y) {
  const u = y.units === 'us', inch = y.cm ? y.cm / 2.54 : 0, ft = inch ? Math.floor(Math.round(inch) / 12) : '', rest = inch ? Math.round(inch) % 12 : '';
  return html`<h1>About you</h1><p class="muted">Used to work out your calories. It stays on this device.</p><div class="seg">${[['metric', 'kg, cm'], ['us', 'lb, ft']].map(([k, l]) => html`<button type="button" data-do="units" data-v="${k}" aria-pressed="${k === y.units}">${l}</button>`)}</div>
    <label class="f">First name (optional)<input class="in" name="name" value="${y.name}" maxlength="24" autocomplete="given-name"></label>
    <div class="row"><label class="f">Age<input class="in" name="age" inputmode="numeric" value="${y.age || ''}"></label><label class="f">Weight (${u ? 'lb' : 'kg'})<input class="in" name="w" inputmode="decimal" value="${y.kg ? +(u ? kgToLb(y.kg) : y.kg).toFixed(1) : ''}"></label></div>
    ${u ? html`<div class="row"><label class="f">Height (ft)<input class="in" name="ft" inputmode="numeric" value="${ft}"></label><label class="f">(in)<input class="in" name="inch" inputmode="decimal" value="${rest}"></label></div>` : html`<label class="f">Height (cm)<input class="in" name="cm" inputmode="decimal" value="${y.cm ? Math.round(y.cm) : ''}"></label>`}
    <div class="f" style="color:var(--muted);font-size:14px">Calorie formula for<div class="seg" style="margin-top:5px">${[['f', 'Female'], ['m', 'Male'], ['', 'In between']].map(([k, l]) => html`<button type="button" data-do="sex" data-v="${k}" aria-pressed="${k === y.sex}">${l}</button>`)}</div></div>
    ${y.sex !== 'm' ? html`<button type="button" class="toggle" role="switch" aria-checked="${y.pregnant}" data-do="preg"><span class="grow">Pregnant or breastfeeding</span><i></i></button>` : ''}
    <h2>Your day, apart from workouts</h2><div class="stack gap8">${picks(ACTIVITY, y.activity, 'activity')}</div><p class="small hot" id="err" role="alert"></p>`;
}
function result() {
  const { you, goal } = F, s = suggest(you, goal);
  return html`<h1>${you.name ? `${you.name}, here’s` : 'Here’s'} your start</h1>
    <section class="card center"><p class="muted">Daily target</p><div class="num blue" style="font-size:58px">${int(s.kcal)}</div><p>kcal, with about <b>${s.protein} g</b> protein</p>${s.weekly > .05 ? html`<p class="small muted" style="margin-top:8px">At that pace, roughly ${fmtKg(s.weekly, you.units)} a week.</p>` : ''}</section>
    ${s.notes.map(n => html`<p class="note">${n}</p>`)}<p class="muted">You burn about ${int(s.burn)} kcal a day. That’s an estimate from your age, height, weight and day, so treat the target as a starting point. If a doctor or dietitian gave you a number, use theirs: Settings › Daily target.</p>
    <button type="button" class="toggle card" style="padding:12px 16px" role="switch" aria-checked="${!!F.off}" data-do="off"><span class="grow"><span class="strong">I don’t want a calorie target</span><br><span class="small muted">You can still log food whenever you like.</span></span><i></i></button>
    <p class="small muted">MyWorkout gives general fitness information, not medical advice. Check with your doctor before starting if you have a heart condition, are pregnant, have been unwell, or haven’t exercised in a long time. Stop if you feel pain, dizziness or chest discomfort.</p>`;
}
const pages = [
  () => html`<h1>What do you want most?</h1><div class="stack gap8">${picks(GOALS, F.goal, 'goal')}</div>`, () => about(F.you),
  () => html`<h1>How fit do you feel?</h1><p class="muted">Pick the easier one if you’re not sure. The plan adjusts after every workout.</p><div class="stack gap8">${picks(LEVELS, F.exp ? F.prefs.exp : '', 'exp')}</div>`,
  () => html`<h1>Your week</h1>${daysAndTime(F.prefs)}`, () => html`<h1>Make it yours</h1>${focusAndLimits(F.prefs)}`, result,
];
/** Reads the About page into the draft. Returns an error or ''. */
function readAbout(el) {
  const y = F.you, v = n => num($(`[name=${n}]`, el)?.value); y.name = $('[name=name]', el).value.trim();
  const age = v('age'), kg = y.units === 'us' ? lbToKg(v('w')) : v('w'), cm = y.units === 'us' ? (v('ft') * 12 + (v('inch') || 0)) * 2.54 : v('cm');
  if (age > 0) y.age = Math.floor(age); if (kg > 0) y.kg = Math.round(kg * 100) / 100; if (cm > 0) y.cm = Math.round(cm * 10) / 10;
  if (!(age >= 13 && age <= 100)) return age > 0 && age < 13 ? 'MyWorkout is for ages 13 and up.' : 'Enter your age in years.';
  if (!(kg >= 25 && kg <= 350)) return 'Enter your weight.'; if (!(cm >= 120 && cm <= 230)) return 'Enter your height.'; return '';
}
const keep = () => { const el = $('#screen'); if (step === 1 && $('[name=age]', el)) readAbout(el); };
const again = () => { keep(); refresh(); };
screens.hello = {
  view: () => { form(); return html`<header class="bar" style="padding-top:calc(var(--top) + 10px)"><button class="icon" data-do="prev" aria-label="Back" ${step || S.ready ? '' : html`style="visibility:hidden"`}>${icon('back')}</button><div class="prog" role="progressbar" aria-valuemin="1" aria-valuemax="${W}" aria-valuenow="${step + 1}" aria-label="Step ${step + 1} of ${W}">${pages.map((_, i) => html`<i class="${i <= step ? 'on' : ''}"></i>`)}</div><span style="width:44px"></span></header><div class="scroll"><form class="col" style="gap:16px">${pages[step]()}<button class="sr" tabindex="-1" aria-hidden="true">Next</button></form></div><div class="foot"><button class="btn fill wide" data-do="next">${step === last ? 'Start' : 'Next'}</button></div>`; },
  do: {
    set(b) { const k = b.dataset.k, v = b.dataset.v; keep(); if (k === 'goal') F.goal = v; else if (k === 'activity') F.you.activity = v; else { F.prefs.exp = Number(v); F.exp = true; } refresh(); },
    units(b) { keep(); F.you.units = b.dataset.v; refresh(); }, sex(b) { keep(); F.you.sex = b.dataset.v; if (F.you.sex === 'm') F.you.pregnant = false; refresh(); }, preg() { keep(); F.you.pregnant = !F.you.pregnant; refresh(); }, off() { F.off = !F.off; refresh(); },
    flip: b => prefHandlers(F.prefs, again).flip(b), day: b => prefHandlers(F.prefs, again).day(b), mins: b => prefHandlers(F.prefs, again).mins(b), db: () => prefHandlers(F.prefs, again).db(),
    prev() { keep(); if (step) { step--; refresh(); $('#screen .scroll').scrollTop = 0; } else if (S.ready) { F = null; tab('home'); } },
    submit: () => screens.hello.do.next(),
    next() {
      if (step === 0 && !F.goal) return toast('Pick one to go on.'); if (step === 2 && !F.exp) return toast('Pick one to go on.');
      if (step === 1) { const e = readAbout($('#screen')); if (e) { $('#err').textContent = e; $('#err').scrollIntoView({ block: 'center' }); return; } }
      if (step < last) { step++; refresh(); $('#screen .scroll').scrollTop = 0; return; }
      const s = suggest(F.you, F.goal), day = dayStr();
      Object.assign(S, { you: F.you, goal: F.goal, prefs: F.prefs, ready: true }); S.target = F.off ? { ...S.target, kcal: 0, protein: 0, by: 'off', kg: F.you.kg } : { kcal: s.kcal, protein: s.protein, by: 'app', kg: F.you.kg };
      setWeight(day, F.you.kg); newPlan(); F = null; step = 0; navigator.storage?.persist?.().catch(() => {}); tab('home'); go('planready');
    },
  },
};

// settings
const sw = (k, t, sub) => html`<button class="toggle" role="switch" aria-checked="${S.settings[k]}" data-do="flag" data-k="${k}"><span class="grow">${t}<br><span class="small muted">${sub}</span></span><i></i></button>`;
const link = (d, t, sub = '') => html`<button class="li" data-do="${d}"><span class="grow">${t}${sub ? html`<br><span class="small muted">${sub}</span>` : ''}</span>${icon('next')}</button>`;
screens.settings = {
  view: () => html`${bar('Settings')}<div class="scroll"><div class="col">
    <div class="card list">${link('target', 'Daily target', S.target.by === 'off' ? 'Off' : `${int(S.target.kcal)} kcal, ${S.target.protein} g protein${S.target.by === 'me' ? ', set by you' : ''}`)}${link('plan', 'My plan', `${GOALS[S.goal].name}, ${S.plan.workouts.length} days a week, ${S.prefs.mins} min`)}${link('redo', 'About me', `${fmtKg(S.you.kg, S.you.units)}, ${S.you.units === 'us' ? 'pounds and feet' : 'kilograms and centimeters'}`)}${link('remind', 'Workout reminders', 'Adds your workout days to your calendar')}</div>
    <h2>During workouts</h2><div class="card list" style="padding:4px 16px">${sw('voice', 'Voice', 'Says each exercise and what’s next')}${sw('countReps', 'Count reps out loud', 'For slower exercises')}${sw('beeps', 'Beeps', 'Countdown and rep sounds')}<div style="padding:12px 0"><div style="margin-bottom:8px">Get-ready time</div><div class="seg">${[5, 10, 15, 20].map(n => html`<button data-do="prep" data-v="${n}" aria-pressed="${S.settings.prepSecs === n}">${n} s</button>`)}</div></div></div>
    <h2>Friends</h2><div class="card list">${link('send', 'Send my log', `Show ${MAKER} how you’re doing, if you want to`)}${link('friends', 'Friends’ logs', 'Open logs that people sent you')}</div>
    <h2>Your data</h2><div class="card list">${link('backup', 'Save a backup', S.backupAt ? `Last one ${S.backupAt}` : 'Your log lives only on this device')}<label class="li" style="cursor:pointer"><span class="grow">Restore a backup</span>${icon('next')}<input class="sr" type="file" name="file" accept="application/json,.json"></label>${link('erase', html`<span style="color:var(--danger)">Erase everything</span>`)}</div>
    <div class="card list">${installed() ? '' : link('install', 'Put it on the Home Screen')}${link('tell', 'Share the app with a friend')}${link('about', 'About, privacy and credits')}</div></div></div>`,
  on: { 'change:file': el => { const f = el.files[0]; el.value = ''; if (f) restore(f); } },
  do: {
    flag(b) { S.settings[b.dataset.k] = !S.settings[b.dataset.k]; save(); refresh(); }, prep(b) { S.settings.prepSecs = Number(b.dataset.v); save(); refresh(); },
    plan: () => go('plan'), redo: () => { F = null; step = 0; go('hello'); }, backup, send: sendLog, friends: () => go('friends'), about: () => go('about'), remind: remind, target: targetSheet,
    install: () => sheet('Put it on the Home Screen', html`${installSteps()}<p class="small muted">Make a backup first and restore it there: the installed app starts with an empty log.</p>`),
    tell: () => share({ title: 'MyWorkout', text: 'A free workout plan and food diary a friend made. No account, no ads.', url: location.href.split(/[?#]/)[0] }),
    async erase() { if (await confirmSheet('Erase everything?', 'Your plan, workouts, meals, photos and weights are deleted from this device. This can’t be undone.', 'Erase everything')) { await clearPhotos().catch(() => {}); clearFriends(); replaceAll({}); step = 0; F = null; tab('hello'); } },
  },
};
async function targetSheet() {
  const s = suggest(S.you, S.goal), T = S.target, fl = floorFor(S.you.sex);
  const r = await sheet('Daily target', html`<form class="stack"><div class="row"><label class="f">Calories (kcal)<input class="in" name="k" inputmode="numeric" value="${T.kcal || ''}"></label><label class="f">Protein (g)<input class="in" name="p" inputmode="numeric" value="${T.protein || ''}"></label></div><p class="small hot" id="err" role="alert"></p><button class="btn fill wide">Save my numbers</button>${s ? html`<button type="button" class="btn soft wide" data-do="app">Use the suggestion: ${int(s.kcal)} kcal, ${s.protein} g</button>${s.notes.map(n => html`<p class="small muted">${n}</p>`)}` : ''}<button type="button" class="btn text wide" data-do="off">No target, just log</button></form>`, {
    app: (_, c) => c({ kcal: s.kcal, protein: s.protein, by: 'app' }), off: (_, c) => c({ kcal: 0, protein: 0, by: 'off' }),
    submit: (f, c, d) => { const k = num(f.elements.k.value), p = f.elements.p.value.trim() ? num(f.elements.p.value) : 0, bad = t => { $('#err', d).textContent = t; }; if (!(k >= 800 && k <= 6000)) return bad('Enter a number between 800 and 6,000.'); if (!(p >= 0 && p <= 400)) return bad('Enter protein in grams.'); if (k < fl && !d.dataset.ok) { d.dataset.ok = 1; return bad(`Under ${int(fl)} kcal should only be on a doctor’s advice. If yours set this number, tap Save again.`); } c({ kcal: Math.round(k), protein: Math.round(p), by: 'me' }); },
  });
  if (r) { S.target = { ...r, kg: S.you.kg }; save(); refresh(); toast('Target saved'); }
}
async function remind() {
  const days = Object.keys(S.plan.week).map(Number).sort(), t = await sheet('Workout reminders', html`<form class="stack"><p>Adds a repeating event for ${days.map(d => dayName(d, 'short')).join(', ')} to your calendar, with an alert.</p><label class="f">Time<input class="in" type="time" name="t" value="07:00" required></label><button class="btn fill wide">Make the calendar file</button><p class="small muted">Open the file and choose “Add All”. If you change your days later, delete the old event first.</p></form>`, { submit: (f, c) => c(f.elements.t.value) });
  if (!t) return;
  let d = dayStr(); while (!days.includes(weekday(d))) d = addDays(d, 1);
  const p = n => String(n).padStart(2, '0'), [h, m] = t.split(':').map(Number), end = h * 60 + m + S.prefs.mins + 5, stamp = `${d.replaceAll('-', '')}T`, on = days.map(x => ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][x - 1]).join(',');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyWorkout//EN', 'BEGIN:VEVENT', `UID:myworkout-${Date.now()}@myworkout`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${stamp}${p(h)}${p(m)}00`, `DURATION:PT${S.prefs.mins + 5}M`, `RRULE:FREQ=WEEKLY;BYDAY=${on}`, 'SUMMARY:Workout', 'DESCRIPTION:Open MyWorkout and press Start.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Workout', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  await sheet('Calendar file ready', html`<button class="btn fill wide" data-do="go">${icon('share')}Add to my calendar</button>`, { go: async (_, c) => { await share({ files: [new File([ics], 'workouts.ics', { type: 'text/calendar' })] }); c(); } });
}
screens.about = {
  view: () => html`${bar('About')}<div class="scroll"><div class="col"><h2>What this is</h2><p>A hobby project by ${MAKER}, made for me and my friends. It isn’t a company or a product. I used AI extensively to write the code, so if something looks wrong, tell me.</p>
    <h2>Your data</h2><p>There’s no account and no server. Your plan, meals, photos and weights are stored on this device, and food photos are recognised on the device too. I can’t see any of it unless you use Send my log in Settings and send me the file yourself.</p><p>Two other things use the internet, only when you ask: looking up a barcode or searching packaged products sends that number or those words to Open Food Facts. The site that hosts the app can see that your device loaded it, as with any website.</p>
    <h2>How sure are the numbers?</h2><p>Calories come from typical values and the portion you pick. Photo recognition only suggests a name; it can be wrong, it doesn’t see oil or sauce, and it must not be used to check for allergens. Calories burned are rough too.</p>
    <h2>Not medical advice</h2><p>This is general fitness information. Talk to a doctor about a medical diet, pain, illness, pregnancy, or an eating disorder now or in the past.</p>
    <h2>Credits</h2><p class="small muted">Packaged products: <a class="blue" href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, Open Database Licence. Food recognition: Google AIY food classifier V1, Apache 2.0, converted to a smaller format. Typeface: Barlow Condensed, SIL Open Font Licence. Exercise figures and everything else: made for this app.</p></div></div>`,
};
