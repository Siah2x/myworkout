// Checks workout codes: packing and unpacking, damaged and hostile codes, and making and reading QR codes.
import { pack, unpack, readCode, linkFor, idFor, badShared, PAGE } from '../docs/js/share-code.js';
import { makeQR } from '../docs/js/qr.js';
import { readQR } from '../docs/js/qr-read.js';
import { makePlan, minutesOf, GOALS, GUIDES, guide } from '../docs/js/planner.js';
import { allMoves, move, GEAR, useMine, totals, autoName } from '../docs/js/moves.js';
import { EX, EXERCISES } from '../docs/js/exercises.js';
import { KNOWN, UNITS, known, newWod, differs, headline, entryFor, wodOf, badTimed } from '../docs/js/timed.js';
let bad = 0, n = 0; const ok = (what, x, extra = '') => { n++; if (!x) { bad++; if (bad < 40) console.log('PROBLEM', what, extra); } }, same = (what, a, b, extra) => ok(what, JSON.stringify(a) === JSON.stringify(b), extra ?? `${JSON.stringify(a)}\n   not ${JSON.stringify(b)}`);
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = l => l[int(0, l.length - 1)];
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUV', E = (id, o) => ({ id, name: move(id).name, sets: [], secs: 0, m: 0, eff: 1, gear: [], note: '', ...o });

// guided workouts come back the same
const plans = [];
for (const goal in GOALS) for (const exp of [1, 2, 3]) for (const mins of [10, 20, 45]) for (const db of [false, true]) { const p = makePlan({ goal, prefs: { exp, weekdays: [1, 2, 3, 5, 6], mins, avoid: [], db, focus: [] }, today: '2026-12-22', seed: plans.length }); plans.push(...p.workouts, ...p.extras); }
let most = 0;
for (const g of plans) {
  const { w } = readCode(linkFor(pack({ ...g, kind: 'guided' }))), tidy = b => b.map(({ name, rounds, rest, roundRest, items }) => ({ name, rounds, rest, rr: rounds > 1 ? roundRest || 0 : 0, items: items.map(i => [i.ex, i.reps || 0, i.secs || 0]) }));
  same('guided name', w.name, g.name); same('guided blocks', tidy(w.blocks), tidy(g.blocks)); ok('guided length', Math.abs(minutesOf(w) - minutesOf(g)) < .01); same('no other fields', Object.keys(w), ['kind', 'name', 'blocks', 'focus']);
  most = Math.max(most, makeQR(linkFor(pack({ ...g, kind: 'guided' })), { max: 13 })?.v ?? 99);
}
ok('guided codes stay easy to scan', most <= 10, most);
let big = 0; for (const { id } of GUIDES) for (const exp of [1, 2, 3]) {
  const g = guide(id, { exp, avoid: [], db: true, gear: ['kb', 'band', 'pull', 'box', 'rope'] }), text = pack({ ...g, kind: 'guided' }), { w } = unpack(text);
  for (const lv of [.7, 1, 1.4]) ok('guided types keep their clock', Math.abs(minutesOf(w, lv) - minutesOf(g, lv)) < .01, `${id} ${exp} ${lv}: ${minutesOf(w, lv)} not ${minutesOf(g, lv)}`);
  same('and can be shared on', pack(w), text); big = Math.max(big, makeQR(linkFor(text), { max: 13 })?.v ?? 99);
}
ok('guided types fit in a code', big <= 13, big);
for (const x of EXERCISES) same('every exercise', unpack(pack({ kind: 'guided', name: 'x', blocks: [{ name: 'Own block', rounds: 2, rest: 7, roundRest: 33, items: [{ ex: x.id, secs: 45 }, { ex: x.id, reps: 12 }] }] })).w.blocks, [{ name: 'Own block', rounds: 2, rest: 7, roundRest: 33, items: [{ ex: x.id, secs: 45 }, { ex: x.id, reps: 12 }] }]);

// logged workouts too
const PRIVATE = ['Sam Example', 'my knee hurts', '1766112345678', '2026-12-21', '912'];
const logs = Array.from({ length: 800 }, () => ({ kind: 'log', name: pick(['Leg day', '', 'Früh & spät', 'Día 3 💪', '筋トレ', 'A'.repeat(50), '<b>"x"</b>']), day: PRIVATE[3], time: '18:10', note: PRIVATE[1], who: PRIVATE[0], kcal: 912, total: 3000, own: 912, items: Array.from({ length: int(1, 9) }, () => {
  const m = pick(allMoves()), e = E(m.id, { eff: int(0, 2), note: PRIVATE[1], kcal: 912, own: 912, at: PRIVATE[2] });
  if (m.t === 's') e.sets = Array.from({ length: int(0, 6) }, () => rnd() < .3 ? { s: int(5, 300) } : { r: int(1, 30), ...(rnd() < .6 ? { kg: int(1, 80) * 2.5 / (rnd() < .5 ? 1 : 2.20462) } : {}) }); else { e.secs = int(0, 7200); if (m.t === 'd') e.m = int(0, 42195); }
  if (rnd() < .3) e.gear = [rnd() < .5 ? { g: pick(Object.keys(GEAR)), kg: int(0, 40) / 2.20462 } : { g: 'other', name: 'Sandbag', worn: rnd() < .5, kg: int(1, 40) }]; return e;
}) }));
const r2 = v => Math.round((v || 0) * 100) / 100, sets = (e, kg = true) => e.sets.map(s => [s.r || 0, s.s || 0, kg ? r2(s.kg) : 0]), gear = (e, kg = true) => e.gear.map(g => [g.g, g.g === 'other' ? g.name : '', !!g.worn, kg ? r2(g.kg) : 0]), core = (e, kg) => [e.id, e.name, sets(e, kg), e.secs, e.m, e.eff, gear(e, kg)];
for (const l of logs) for (const loads of [true, false]) {
  const code = pack(l, { loads }), { w } = unpack(code); same('logged name', w.name, l.name || autoName(l.items)); same('logged items', w.items.map(e => core(e)), l.items.map(e => core(e, loads)));
  for (const e of w.items) same('only known fields', Object.keys(e).sort(), ['eff', 'gear', 'id', 'm', 'name', 'note', 'secs', 'sets']); const s = JSON.stringify(w); ok('nothing private', !PRIVATE.slice(0, 4).some(p => s.includes(p)) && !/"(kcal|own|day|time|total|at|who)"/.test(s) && w.items.every(e => !e.note), s);
}
const kg = [{ kind: 'log', name: 'x', items: [E('bench', { sets: [{ r: 5, kg: 100 }], gear: [{ g: 'vest', kg: 9 }] })] }][0]; ok('weights can be left out', !/"kg":[1-9]/.test(JSON.stringify(unpack(pack(kg, { loads: false })).w)));
ok('calories use the reader’s own weight', totals(unpack(pack(kg)).w, 100).kcal > totals(unpack(pack(kg)).w, 50).kcal);

// activities people made themselves
useMine(() => [{ id: 'my-1766112345678-0', name: 'Stairs at work', icon: '🔥', t: 't', met: [5.6, 7, 8.8], mine: true }]);
const mine = { kind: 'log', name: '', items: [{ id: 'my-1766112345678-0', name: 'Stairs at work', sets: [], secs: 600, m: 0, eff: 1, gear: [] }] }, mw = unpack(pack(mine)).w;
same('own activity', mw.items[0].mine, { name: 'Stairs at work', icon: '🔥', t: 't', met: 7 }); ok('its id is left out', mw.items[0].id === ''); same('and it can be shared on', unpack(pack(mw)).w, mw); useMine(() => []);
same('one that was deleted since', unpack(pack(mine)).w.items[0].name, 'Stairs at work');

// timed workouts
const timed = KNOWN.flatMap(k => ['m', 'f'].flatMap(sex => [{ load: 'lb', dist: 'mi' }, { load: 'kg', dist: 'km' }].map(u => ({ ...known(k.key, sex, u), id: 'w-1766112345678' }))));
for (let i = 0; i < 800; i++) {
  const kind = pick(['time', 'amrap']), scheme = kind === 'time' && rnd() < .4 ? Array.from({ length: int(2, 30) }, () => int(1, 60)) : null;
  timed.push({ ...newWod(), id: 'w-1766112345678', name: pick(['Saturday sprint', 'Fran 2', 'Día 3 💪', 'A'.repeat(40)]), kind, scheme, rounds: scheme ? scheme.length : kind === 'time' ? int(1, 99) : 1, cap: int(30, 10800), vest: rnd() < .3 ? int(1, 60) / 2.20462 : 0, note: PRIVATE[1], who: PRIVATE[0], items: Array.from({ length: int(1, 9) }, () => {
    const m = pick(allMoves()), u = pick(Object.keys(UNITS)); return { id: m.id, name: m.name, n: rnd() < .15 ? 0 : ['km', 'mi'].includes(u) ? pick([.125, .25, .5, 1, 1.5, 3.1, 26.2]) : u === 'm' ? pick([50, 400, 12.5, 100000]) : int(1, 1000), u, kg: rnd() < .4 ? int(5, 300) / 2.20462 : 0 };
  }) });
}
const tcore = (w, kg = true) => [w.kind, w.kind === 'time' ? w.scheme : null, w.kind === 'amrap' ? w.cap : w.scheme ? 0 : w.rounds, kg ? r2(w.vest) : 0, w.items.map(i => [i.id, i.name, i.n, i.u, kg ? r2(i.kg) : 0])]; let wide = 0;
for (const t of timed) for (const loads of [true, false]) {
  const code = pack(t, { loads }), { w } = readCode(linkFor(code)); same('timed name', w.name, t.name); same('timed workout', tcore(w), tcore(t, loads)); same('what to do reads the same', headline(w), headline(t));
  same('timed: only known fields', [Object.keys(w).sort(), Object.keys(w.items[0]).sort()], [['cap', 'items', 'kind', 'name', 'note', 'rounds', 'scheme', 'vest'], ['id', 'kg', 'n', 'name', 'u']]); const s = JSON.stringify(w); ok('timed: nothing private', !w.note && !PRIVATE.some(p => p !== '912' && s.includes(p)), s);
  ok('the app can keep it', !badTimed({ history: [], wods: [{ ...w, id: 'w-1' }] })); same('timed: can be shared on', pack(w, { loads }), code); same('timed: same id again', idFor(unpack(pack(w)).w), idFor(w));
}
for (const t of timed.slice(0, KNOWN.length * 4)) wide = Math.max(wide, makeQR(linkFor(pack(t)), { max: 13 })?.v ?? 99); ok('well-known workouts are easy to scan', wide <= 7, wide);
const fran = timed[0]; ok('a change gives another id', idFor(fran) !== idFor({ ...fran, scheme: [21, 15, 10] }) && idFor(fran) !== idFor({ ...fran, vest: 9 }) && idFor(fran) === idFor({ ...fran, name: 'Other', id: 'w-2', note: 'x' }));
const posted = entryFor(fran, { secs: 192, eff: 2, day: PRIVATE[3], time: '18:10', note: PRIVATE[1] }, 80); same('from a posted score, without the score', pack(wodOf(posted)), pack(fran));
useMine(() => [{ id: 'my-1766112345678-0', name: 'Sled push', icon: '🛷', t: 'd', met: [6.4, 8, 10], mine: true }]); const sled = { ...newWod(), name: 'Sleds', items: [{ id: 'my-1766112345678-0', name: 'Sled push', n: 50, u: 'm', kg: 60 }] }, sw = unpack(pack(sled)).w;
same('timed: own activity', sw.items, [{ id: '', name: 'Sled push', n: 50, u: 'm', kg: 60, mine: { name: 'Sled push', icon: '🛷', t: 'd', met: 8 } }]); ok('timed: its id is left out', !pack(sled).includes('MY')); same('timed: own activity shared on', unpack(pack(sw)).w, sw); useMine(() => []);
for (const [u, t] of [['r', 's'], ['m', 'd'], ['mi', 'd'], ['cal', 't'], ['s', 't']]) same('timed: one that was deleted since', unpack(pack({ ...sled, items: [{ ...sled.items[0], u }] })).w.items[0].mine.t, t);
ok('timed: too many movements', pack({ ...fran, items: Array.from({ length: 41 }, () => fran.items[0]) }) === null);

// the same workout has the same id
const one = plans[0], again = unpack(pack({ ...one, kind: 'guided' })).w; ok('same id twice', idFor(again) === idFor(unpack(pack({ ...one, kind: 'guided' })).w)); ok('same id when renamed', idFor({ ...again, name: 'Other' }) === idFor(again));
ok('different workouts differ', new Set(logs.map(l => idFor(unpack(pack(l)).w))).size === new Set(logs.map(l => pack({ ...l, name: '' }))).size); ok('ids look right', /^s-[0-9a-z]+$/.test(idFor(again)));

// codes that aren't workouts, are damaged, or come from a newer version
for (const t of ['', ' ', 'hello', 'https://example.com/', 'https://example.com/#w=', '4006381333931', 'WIFI:T:WPA;S:x;P:y;;', PAGE, `${PAGE}#w=`, `${PAGE}#x=12345`, 'javascript:alert(1)', 'https://evil.example/#w=10', null, undefined, '#w=ZZZZZZZZZZ', 'x'.repeat(1e5)]) { const r = readCode(t); ok('not a workout', !r.w && r.why === 'other', `${String(t).slice(0, 40)} ${r.why}`); }
const good = pack({ ...one, kind: 'guided' }), sealed = d => { let h = 7; for (const x of d) h = (h * 37 + x + 1) % 32749; return [...d, h % 32, Math.floor(h / 32) % 32, Math.floor(h / 1024)].map(v => DIGITS[v]).join(''); }, digits = s => [...s].map(c => DIGITS.indexOf(c));
for (const [t, what] of [[`Try this!\n${linkFor(good)} see you`, 'in a message'], [linkFor(good).toLowerCase(), 'lower case'], [`#w=${good}`, 'only the end'], [`https://siah2x.github.io/myworkout/index.html?x=1#w=${good}`, 'with a page name'], [`${linkFor(good)}.`, 'with a full stop']]) ok(`link ${what}`, readCode(t).w?.name === one.name);
for (let i = 1; i < good.length; i++) ok('cut off', !readCode(linkFor(good.slice(0, i))).w, i);
let slipped = 0; for (let i = 0; i < 4000; i++) { const d = [...good]; for (let k = int(1, 4); k > 0; k--) d[int(0, d.length - 1)] = pick(DIGITS); const t = d.join(''); if (t !== good && unpack(t).w) slipped++; } ok('damage is noticed', slipped <= 2, slipped);
const body = digits(good).slice(0, -3); same('sealing works here', sealed(body), good);
same('newer version', unpack(sealed([2, ...body.slice(1)])).why, 'newer'); same('newer kind', unpack(sealed([1, 9, ...body.slice(2)])).why, 'newer'); same('extra details at the end are ignored', unpack(sealed([...body, 4, 4, 4])).w, again);
const letters = s => [...s].map(c => c.charCodeAt(0) - 96);
for (const [d, why, what] of [[[8, 1, 1], 'newer', 'unknown part'], [[3, 5, 1], 'newer', 'two ways to score'], [[2, 1, 5, 1], 'part', 'one number of reps'], [[0, 1, 0], 'part', 'no movements'], [[0, 1, 1, 16, 0], 'newer', 'unknown detail'], [[0, 1, 1, 0, ...letters('newmove'), 0, 0], 'newer', 'unknown movement'], [[0, 1, 1, 0, ...letters('squat'), 0, 6], 'newer', 'unknown unit'], [[0, 1, 1, 2, ...letters('squat'), 0, 0], 'part', 'cut short']]) same(`timed: ${what}`, unpack(sealed([1, 3, 1, 0, ...d])).why, why);
same('unknown exercise', unpack(sealed([1, 1, 1, 0, 1, 3, 1, 0, 0, 1, ...letters('newmove'), 0, 4])).why, 'newer'); same('unknown activity', unpack(sealed([1, 2, 1, 0, 1, 2, 1, ...letters('newsport'), 0, 5])).why, 'newer');
for (const id of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) { const p = pack({ kind: 'guided', name: 'x', blocks: [{ name: 'A', rounds: 1, rest: 5, items: [{ ex: id, reps: 5 }] }] }); ok('odd exercise ids', !unpack(p).w, id); }

// hostile codes: numbers, lengths and text stay within limits, and nothing hangs or breaks
const wild = unpack(pack({ kind: 'guided', name: 'N'.repeat(500), blocks: [{ name: 'B'.repeat(300), rounds: 99999, rest: 1e9, roundRest: 1e9, items: [{ ex: 'squat', reps: 1e7 }, { ex: 'plank', secs: 1e7 }] }] })).w;
ok('big numbers are held back', wild.name.length <= 50 && wild.blocks[0].name.length <= 40 && wild.blocks[0].rounds <= 20 && wild.blocks[0].rest <= 600 && wild.blocks[0].roundRest <= 600 && wild.blocks[0].items[0].reps <= 500 && wild.blocks[0].items[1].secs <= 3600, JSON.stringify(wild));
const sly = unpack(pack({ kind: 'log', name: 'a\u202Eb\u0000c\u200Bd\n\n e' + '\u0301'.repeat(30), items: [{ id: '', name: 'x', mine: { name: '<img src=x onerror=alert(1)>', icon: '<b>', t: 't', met: 900 }, sets: [], secs: 1e9, m: 1e9, eff: 9, gear: [{ g: 'nope', name: '__proto__', kg: 1e6 }] }] })).w;
ok('hidden characters go', !/[\u202e\u0000\u200b\n]/.test(sly.name) && [...sly.name].length < 15, JSON.stringify(sly.name)); ok('a picture is a picture', sly.items[0].mine.icon === '🏅'); ok('limits hold', sly.items[0].mine.met <= 20 && sly.items[0].secs <= 172800 && sly.items[0].m <= 1e6 && sly.items[0].eff <= 2 && sly.items[0].gear[0].kg <= 700, JSON.stringify(sly));
const heavy = unpack(pack({ kind: 'time', name: 'N'.repeat(500), rounds: 1e6, scheme: null, vest: 1e7, items: [{ id: 'squat', n: 1e9, u: 'r', kg: 1e7 }, { id: 'run', n: 1e5 + .5, u: 'm', kg: 0 }] })).w, capped = v => unpack(pack({ kind: 'amrap', name: '', cap: v, vest: 0, items: [{ id: 'squat', n: 5, u: 'r', kg: 0 }] })).w.cap;
ok('timed: big numbers are held back', heavy.name.length <= 50 && heavy.rounds === 99 && heavy.vest <= 700 && heavy.items[0].n <= 1e5 && heavy.items[0].kg <= 1000 && heavy.items[1].n <= 1e5, JSON.stringify(heavy)); same('timed: time limits too', [capped(1), capped(1e9)], [30, 10800]);
const t0 = Date.now(); let read = 0; const kinds = {}, tbody = timed.slice(0, 40).map(t => digits(pack(t)).slice(0, -3));
for (let i = 0; i < 60000; i++) {
  const d = i % 3 ? i % 3 === 1 ? [...pick(tbody)] : [...body] : [1, int(1, 3), ...Array.from({ length: int(3, 120) }, () => int(0, 31))]; if (i % 3) for (let k = int(1, 6); k > 0; k--) d[int(2, d.length - 1)] = int(0, 31); let r; try { r = unpack(sealed(d)); } catch (e) { ok('never breaks', false, `${e} ${sealed(d)}`); continue; }
  if (!r.w) { kinds[r.why] = (kinds[r.why] ?? 0) + 1; continue; } read++; const { w } = r;
  if (w.kind === 'guided') ok('only what the player can run', w.blocks.length && w.blocks.every(b => b.items.length && b.rounds >= 1 && b.rounds <= 20 && b.items.every(x => EX[x.ex] && !!x.reps !== !!x.secs)) && minutesOf(w) > 0 && minutesOf(w) < 6e4 && !badShared([{ id: 'a', ...w }]), JSON.stringify(w));
  else if (w.kind !== 'log') ok('only what the stopwatch can run', !badTimed({ history: [], wods: [{ id: 'a', ...w }] }) && w.items.every(e => move(e.id) || e.mine) && headline(w) && Number.isFinite(entryFor(w, { secs: 100, rounds: 2, reps: 1, eff: 1, day: '2026-01-01', time: '10:00' }, 70).kcal), JSON.stringify(w));
  else ok('only what the log can open', w.items.length && w.items.every(e => (move(e.id) || e.mine) && e.sets.length <= 30) && Number.isFinite(totals(w, 70).kcal) && !badShared([{ id: 'a', ...w }]), JSON.stringify(w));
}
ok('quick to refuse', Date.now() - t0 < 20000); ok('a huge code is refused', readCode(linkFor('1'.repeat(1e6))).why === 'other');
ok('too long to send', pack({ kind: 'log', name: 'x', items: Array.from({ length: 41 }, () => E('run', { secs: 60 })) }) === null); ok('40 activities are fine', unpack(pack({ kind: 'log', name: 'x', items: Array.from({ length: 40 }, () => E('run', { secs: 60 })) })).w.items.length === 40);
for (const b of [{}, [null], [{ id: 1 }], [{ id: 'a', name: 'b', kind: 'guided', blocks: [] }], [{ id: 'a', name: 'b', kind: 'log', items: [{}] }], [{ id: 'a', name: 'b', kind: 'zzz' }]]) ok('damaged backups are noticed', badShared(b), JSON.stringify(b)); ok('older backups have none', !badShared(undefined));

// codes that are out there must always work
for (const [code, [id, w]] of [
  ['11SC57JRUAR3FI5UCRG1IKRU20311501A13BJ0H533K1S32JHL1K0U1GC1EB0R50SDPR69E9J85I01A01GLJ8LG0O2MQ3', ["s-db397r1mpdtbk",{"kind":"guided","name":"Legs & core, part 2","blocks":[{"name":"Warm-up","rounds":1,"rest":5,"items":[{"ex":"jacks","secs":40}]},{"name":"Main circuit","rounds":3,"rest":20,"roundRest":60,"items":[{"ex":"squat","reps":15},{"ex":"plank","secs":45}]},{"name":"My finisher","rounds":1,"rest":10,"items":[{"ex":"pushup","reps":20}]}],"focus":"Squats, forearm plank, push-ups"}]],
  ['12SGLJ8R41PRVQQKV1031225E380352AIVF516GNN121U1E0ILE0ST5OOJ12M5JK0RO3FK85I0S25CK01OCI11SJK19IJ0VLILV100M4OL2EUK', ["s-p3zbmpfe208k",{"kind":"log","name":"Push day 💪","items":[{"id":"bench","name":"Bench press","sets":[{"r":10,"kg":40.82},{"r":10,"kg":40.82},{"r":6,"kg":60},{"s":30}],"secs":0,"m":0,"eff":2,"gear":[],"note":""},{"id":"run","name":"Running","sets":[],"secs":1500,"m":5000,"eff":0,"gear":[{"g":"vest","kg":9.07},{"g":"other","name":"Belt","worn":true,"kg":2}],"note":""},{"id":"","name":"Stairs","sets":[],"secs":600,"m":0,"eff":1,"gear":[],"note":"","mine":{"name":"Stairs","icon":"🔥","t":"t","met":7}}]}]],
  ['13S6I1EUCR851M95I063L1F9RO338K8ILJK5I00LTG10GLCCLG006ILE03QFVJ4', ["s-tqoavy1o08ue0",{"kind":"time","name":"Fran, heavier","rounds":3,"scheme":[21,15,9],"cap":1200,"items":[{"id":"thruster","name":"Thrusters","n":0,"u":"r","kg":43.09},{"id":"pullup","name":"Pull-ups","n":0,"u":"r","kg":0},{"id":"run","name":"Running","n":0.25,"u":"mi","kg":0}],"vest":9.07,"note":""}]],
  ['13SCLE38R2I51B01UU23BSJC54RGLJ80VNVMV101G51I3GNN1219I29B504F2GC1EB05T2F1T', ["s-11di7x6jo0bpd",{"kind":"amrap","name":"Lunch break","rounds":1,"scheme":null,"cap":750,"items":[{"id":"","name":"Sled push","n":50,"u":"m","kg":60,"mine":{"name":"Sled push","icon":"🛷","t":"d","met":8}},{"id":"airbike","name":"Air bike","n":15,"u":"cal","kg":0},{"id":"plank","name":"Forearm plank","n":45,"u":"s","kg":0}],"vest":0,"note":""}]],
]) { same('a code from version 1', unpack(code).w, w); same('keeps its id', idFor(unpack(code).w), id); }

// making and reading QR codes. These were made by another program, to check the reader against.
const APPLE = [
  [21, 'Hourglass', '/lv8E5Butrt0pduirsEFB/qv4BsA7/YhjyXLk3c5QCmyzABqy/pX8FugupNF0R6uomMFxS/uuYA='],
  [21, '4006381333931', '/qv8FZButrt1NduvLsERB/qv4B4AawL/L+usidrBi0gj9ABls/oC8EBtuqut0KiuvfsFuw/naIA='],
  [25, 'Café ☕ 12', '/rm/wV2Qbo/Lt1vV260a7BSVB/qq/gAkABJXnfTG+NHyCvC9MWEmI6lsjX5NqZKS3j3XDPqAR8c/n6vwSpHrpj+F1L4q6JdDBFYk/nSJgA=='],
  [45, 'https://siah2x.github.io/myworkout/#w=0LO9L37CCLTJ458KB1TA2DUK7KE82GHP97LK5PUQ7TJO8B5DB5QC6BPQDFH9GGIJTFAENBGTCIKAM8PR4K2EA4LKVE5HOIU716B2LADSOR05LF', '/u1iMkv8FFZa8JBuk6pgJLt1ep6YtdujR/vrrsE+PFHhB/qqqqqv4BgvHxMAt05vmNJbjOW2vMbizW7Drw/ig+STea0pPwzNdLpqF2ZDkon64L3sfwmhVrUe3qfhp4qgrJYqLqIz2/6QFWsb2GhIHb3+Yf3n+SRMNE1UduonauCrfRmbGIMZ39+/oI/MACiZJiAvmu8/g1HQ54MaCdwvD4J0G/pb/3zP1fuc0qck9rdyICgNxiOOB0ioSMDHMDnC4sBlmJDzeKzH5Oml9fsI+oByXGAEQ/oOqpXqEFhHHbsdumDfk0+t1bSY00LupuROHSkEIm/UQ5/rrnUyygA='],
  [57, 'https://siah2x.github.io/myworkout/#w=ONOE36P2IKEB024HM6SID8ODTUFNT7UOONT1MQ8EAPKVJ4K8307CU04G4MN1KDEPBQ8LT8N81L82CH89BG02O9O563EGTO8ELIG2SC6KBI0HM3DJAAIEADVIAENM8U27IID6A1Q1VO4200RKJ2DC05H4FDQ422CUONUBEDST3DV1UT73LV0S4PU95G35FVFOB59V4JFIQKOUKGMPD92PMILKHUI49RU7CUCCR8BCIKJN9MJ9I900TOBNMJ42B6NIAR77F823PHH5TOUFCOR0FCQGTN51TIANU2T49HMC2RDH1GJS38BPJF8C9J7OD5FSCK9TM084SE', '/hV9NJRXP8Eec9ywvJBuui2a/QjLt0kAfriEpduiSCPnUJLsEPMvGlcxB/qqqqqqqv4BMthGnc8A76EfP8FwYnKZbVk/MJOa7SjI0mtK3qrXtrJe7yPtXZhneiLMDez4EEzi2ZqdJN0zFpoI9iKxK25lLlv6tyD5VgLER/6BLpr+2Kr/ymKq7r84IzM5N5c+rMqJr+w84oau8mYS3jvJIRwMCC9Rzdlhh5L3Ar4J/dzki/CNC9jDBOi74NRP+9i+zxqfLGPSsTGuC5arbgraxwexEgzEYz4em/wWE/479+dDKaF+fyI0L3hgdSK+bYzIvou9vcs6rw1d1SOvbte7Pvv6TIWruaaSKsrZVtBGLgrakVYh9+qRvxivkq8qcjd+vhpJ2qxRq+4o5hBb5lWhA5nYmZ7AglcL5DHz8NJ8WS3ADpA/vg5kjp6gSiZAI9vxysw0ho2PA5WO/syO/YBfnNFJAkT/qnaquqfqMFEWrFG7MWupAwP/ue/l0TQwVF/iSurt9TtNWvsFXoL74/mq/ozZizIADYA='],
  [77, 'https://siah2x.github.io/myworkout/#w=SMCL5JRUO21KOOP6R9832F7PF8AAI1IN0SV5DDS5JR4CFRL8PRFNBDP543Q82R358QNP79JND3I2UJF86JRA6SAK7M0RRMQ8BJKPIG6Q3KISBP5FUL0PM806D3BEG20KBA7HATC95VE0AA4TQLVNR0ANEH45KK0576OQ9JK30EFHF9HS055B9S75J5OU3K5L40TQ8AHNV6ALE2MRPN3O6MHFJ3P9IBLF3UBNAMJ3STQ4EPICUKK4G5J0JJEPSRBLFAFN1AFRU6OGL58JJ57HTOV1LRID8F1DCHLC0CGKM52VTJD3K4MF880LC9COHJ2G5HQF6NFPMK8RD0IRAEQ0PP9NASD318H92FJGRRR50J9CBTU1KM3SNCMUMJCBHCPEP2FBQ2CR5FCDISTEJCMCH6US4CHP9V4BFD8FMLGNHCR16Q5VKVMS6T5QT04NBVF073UR1C677VSPULENEA8IN00JTINAE5J5', '/nNtULRa9ykD/BT2uyTmXbF3UG6NHWMaZdmNsrt0N/xapUqLbZXbri9/0HO+g4+uwR7fxPPfEfjRB/qqqqqqqqqqr+AHgtFkPkVzvACqXmb6nBPhe9CRrLJvrUTGC2gqD5p6yKk9v29vDGpjFuN1H2DdiSg2Mq6V/ARmhusqw0gLa2PGjy/sGMgasAdyXIr7YbvZ/kjEuHx5w4aJQ+l6E2MVtPmPNfkdB/JVF7bWwrAWsQyfIMs/MjR0d78GqPtKmjDeJ09qXtG2b7r1c3sAi+0rbsutwqhNu3yvnbhcgbSZzD+Cj5Jy76zM+JQj+CI/jMS+vHIBEXA2Roq8l+unOquunqrRLbkd/xxc1rHP/BJ/xP7+ALj/DJhpV0rsP6Ooyo7WSHfjnQcVTXQP/mT0er7IsvCbdvbya2jhpVfog9ZJbQags7ar4Jpa7sKbA2mim/kWg+lTOC18HaokOmBrvRJCShTW6WlebskybtWpLsL0OapP4YW5zqi81g6PB6P3n3eEK4PGqYohAdGqVOs4IOz7CZlD40yUS6Q6vZn9GXMO/kbffQCQHGRI6HnJ6RqiTlS0pmXko+appih/JJv2sl/RTr4ZGhUR2qjEoukWavtMqOSurAAaoUZuDF6kMeSvxVPur3/+Ivmgj+shDktGioZmkd5oLLQnFUUeYGPHdL0P14IP4NZElW1/LtMnqYFdCsEgcUIlhnQ6Y9YG3Onvql+YJEoDxrDEI5LE5tgNtJDa/MoxqjoCJ3GYkKEqeP1jDkDuxlMIIOZYfJr6rHrxWmmty7L7KCwmRrd8k62qvRSPK2yF7MBqg5bDY6MKTr88q9ponDLNjBEojA6TwN+ASz5RtGCeED/TDxL3m5gg97hpD8OJvsg4+wBY/0biMxlbFGv54Iq4blrr8mvQQSXx3rZHorMZusfP/7SD+c5/7dMbvYLpPUDqbq6z3B0sqY7g8asEeuJM7UhFKZhv7UdWWNw5TROtgA=='],
];
const paint = ({ n: m, dark }, px = 5) => { const w = (m + 8) * px, data = new Uint8ClampedArray(w * w * 4); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const a = Math.floor(x / px) - 4, b = Math.floor(y / px) - 4, k = (y * w + x) * 4; data[k] = data[k + 1] = data[k + 2] = a >= 0 && b >= 0 && a < m && b < m && dark(a, b) ? 20 : 240; data[k + 3] = 255; } return { data, width: w, height: w }; };
for (const [m, text, s] of APPLE) { const bits = Buffer.from(s, 'base64'); same('reads codes from another maker', readQR(paint({ n: m, dark: (x, y) => bits[(y * m + x) >> 3] >> (7 - ((y * m + x) & 7)) & 1 })), text); }
for (const level of ['L', 'M', 'Q', 'H']) for (let len = 0; len < 1200; len = Math.floor(len * 1.5 + 7)) { const t = pick(['https://siah2x.github.io/myworkout/#w=', 'Café ☕ ', '', 'https://example.com/a?b=']) + Array.from({ length: len + 1 }, () => pick(DIGITS)).join(''), q = makeQR(t, { level }); if (q) same(`reads its own, level ${level}`, readQR(paint(q, q.n > 100 ? 3 : 5)), t); }
ok('says when it doesn’t fit', makeQR('A'.repeat(5000)) === null && makeQR('A'.repeat(400), { max: 5 }) === null);
/** A code as a camera sees it: turned, tilted, soft, uneven light and grainy. */
function photo(q, { px = 6, yaw = 0, pitch = 0, roll = 0, soft = 1, noise = 6, lo = 30, hi = 220, slope = .3 }) {
  const W = 800, half = q.n / 2, D = q.n * 2.2, f = px * D, [a, b, c] = [yaw, pitch, roll].map(d => d * Math.PI / 180), [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  const [p, r, s, t, g, h] = [cc * ca - sc * sb * sa, -sc * cb, sc * ca + cc * sb * sa, cc * cb, -cb * sa, sb], light = new Float32Array(W * W), data = new Uint8ClampedArray(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let l = 0; for (const [i, j] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) { // where this ray meets the code
    const X = (x + i * soft * 2 - W / 2) / f, Y = (y + j * soft * 2 - W / 2) / f, A = p - X * g, B = r - X * h, C = s - Y * g, F = t - Y * h, z = A * F - B * C, u = (X * D * F - B * Y * D) / z, v = (A * Y * D - C * X * D) / z, m = Math.max(Math.abs(u), Math.abs(v)); l += m < half ? q.dark(Math.floor(u + half), Math.floor(v + half)) ? lo : hi : m < half + 5 ? hi : 90; } light[y * W + x] = l / 4; }
  for (let i = 0; i < W * W; i++) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = light[i] * (1 + slope * (i % W / W - .5)) + (rnd() + rnd() + rnd() - 1.5) * 2 * noise; data[i * 4 + 3] = 255; } return { data, width: W, height: W };
}
// A hand is never quite still, so each code gets up to five frames, under a second of camera.
const VIEWS = { straight: {}, small: { px: 3.2, soft: .8 }, turned: { roll: 33 }, 'upside down': { roll: 178 }, 'from the side': { yaw: 30 }, 'from below': { pitch: -30, roll: 10 }, dim: { lo: 12, hi: 60 }, grainy: { noise: 22 }, soft: { px: 7, soft: 2 }, shadow: { slope: 1 } }, line = [];
for (const [name, view] of Object.entries(VIEWS)) { let got = 0; const l = [plans[3], plans[40], plans[90]].map(g => linkFor(pack({ ...g, kind: 'guided' }))).concat(linkFor(pack(logs[5]))); for (const t of l) { const q = makeQR(t, { max: 13 }); if ([0, 1, -1.5, 2, -3].some(d => readQR(photo(q, { ...view, pitch: (view.pitch ?? 0) + d, yaw: (view.yaw ?? 0) + d / 2 })) === t)) got++; } line.push(`${name} ${got}/${l.length}`); ok(`camera view, ${name}`, got === l.length, got); }
let ghosts = 0; for (let k = 0; k < 12; k++) { const w = 500, data = new Uint8ClampedArray(w * w * 4), s = int(2, 14); const cell = Array.from({ length: 63001 }, () => rnd() < .5 ? 40 : 210); for (let i = 0; i < w * w; i++) { data.fill(cell[(Math.floor(i / w / s) * 251 + Math.floor(i % w / s)) % 63001] + rnd() * 20, i * 4, i * 4 + 3); data[i * 4 + 3] = 255; } if (readQR({ data, width: w, height: w }) != null) ghosts++; } ok('nothing read from random squares', !ghosts, ghosts);
console.log(line.join(', '));
console.log(`${plans.length} guided and ${logs.length} logged and ${timed.length} timed workouts, largest guided code ${most * 4 + 17} squares, ${n} checks, ${bad} problems`);
process.exitCode = bad ? 1 : 0;
