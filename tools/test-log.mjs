// Checks the activity list, gear, calories burned, units and activity search.
import { CATS, GEAR, allMoves, move, searchMoves, burn, totals, volume, wornKg, setsText, entryText, paceText, toLoad, fromLoad, toDist, fromDist, autoName, useMine } from '../docs/js/moves.js';
let bad = 0, n = 0; const ok = (what, x, extra = '') => { n++; if (!x) { bad++; console.log('PROBLEM', what, extra); } }, near = (a, b, d = 1) => Math.abs(a - b) <= d;
const lb = v => fromLoad(v, { load: 'lb' }), E = (id, o) => ({ id, name: move(id).name, sets: [], secs: 0, m: 0, eff: 1, gear: [], ...o }), US = { load: 'lb', dist: 'mi' }, KG = { load: 'kg', dist: 'km' };

const all = allMoves();
ok('ids are unique', new Set(all.map(m => m.id)).size === all.length); ok('names are unique', new Set(all.map(m => m.name.toLowerCase())).size === all.length);
for (const m of all) {
  ok('category', CATS[m.cat], m.id); ok('kind', ['s', 't', 'd'].includes(m.t), m.id); ok('effort rises', m.met.length === 3 && m.met[0] <= m.met[1] && m.met[1] <= m.met[2] && m.met[0] >= 1.3 && m.met[2] <= 16, m.id);
  ok('distance needs a speed', m.t !== 'd' || m.v?.length === 3, m.id); ok('found by its own name', searchMoves(m.name)[0]?.id === m.id, `${m.name} gives ${searchMoves(m.name)[0]?.name}`);
}

// calories
const run = burn(E('run', { secs: 1800 }), 80), vest = { g: 'vest', kg: lb(20) }, db = { g: 'db', kg: lb(20) };
ok('30 min run at 80 kg', near(run.kcal, 9.3 * 80 / 2), run.kcal);
ok('a vest adds its share', near(burn(E('run', { secs: 1800, gear: [vest] }), 80).kcal, 9.3 * (80 + lb(20)) / 2));
ok('dumbbells add nothing', burn(E('run', { secs: 1800, gear: [db] }), 80).kcal === run.kcal);
ok('vest and ankle weights add up', near(wornKg([vest, { g: 'ankle', kg: 2 }, db]), lb(20) + 2, .001));
ok('own gear counts only when worn', wornKg([{ g: 'other', name: 'Belt', worn: true, kg: 3 }, { g: 'other', name: 'Rope', worn: false, kg: 4 }]) === 3);
ok('a vest on a bench press adds nothing', burn(E('bench', { sets: [{ r: 10, kg: 60 }], gear: [vest] }), 80).load === 0);
ok('faster burns more', burn(E('run', { secs: 1800, m: 6000 }), 80).kcal > burn(E('run', { secs: 1800, m: 4500 }), 80).kcal);
ok('impossible speed falls back to effort', burn(E('run', { secs: 60, m: 42000 }), 80).odd && burn(E('run', { secs: 60, m: 42000 }), 80).met === 9.3);
ok('distance alone gives a time', (b => b.guess && b.secs > 1500 && b.secs < 2400)(burn(E('run', { m: 5000 }), 80)));
const sq = E('squat', { sets: [{ r: 15 }, { r: 15 }, { r: 15 }] }), g = burn(sq, 80);
ok('sets alone give a time and calories', g.guess && g.kcal > 5 && g.kcal < 60, g.kcal); ok('nothing typed gives nothing', burn(E('yoga'), 80).kcal === 0);
ok('a typed number wins', burn(E('run', { secs: 1800, own: 250 }), 80).kcal === 250); ok('no body weight gives nothing odd', burn(E('run', { secs: 1800 }), 0).kcal === 0);
ok('an activity that no longer exists still works', burn({ id: 'my-1', met: [4, 5, 6], secs: 3600, eff: 2 }, 80).kcal === 480 && burn({ id: 'gone', secs: 3600 }, 80).kcal === 400);
const d = { items: [E('run', { secs: 1800 }), sq] }, t = totals(d, 80);
ok('a workout adds up', t.kcal === t.parts[0].kcal + t.parts[1].kcal && t.secs === t.parts[0].secs + t.parts[1].secs);
ok('a longer total adds easy time', (x => x.secs === 5400 && x.kcal > t.kcal && x.kcal < t.kcal + 250)(totals({ ...d, total: 5400 }, 80)));
ok('a shorter total scales down', totals({ ...d, total: 900 }, 80).kcal < t.kcal); ok('one number for all of it', totals({ ...d, own: 500 }, 80).kcal === 500);
for (const m of all) for (const kg of [45, 80, 150]) { const k = burn(E(m.id, { secs: 1800 }), kg).kcal; ok('30 minutes looks sane', k >= kg * .6 && k <= kg * 7, `${m.id} ${k}`); }

// units and text
for (const v of [2.5, 10, 20, 45, 135, 142.5]) { ok('pounds survive a round trip', toLoad(lb(v), US) === v, v); ok('kilograms too', toLoad(fromLoad(v, KG), KG) === v, v); }
for (const v of [.25, 1, 3.1, 26.2]) ok('miles survive a round trip', toDist(fromDist(v, 'mi'), 'mi') === v, v);
const text = (a, b) => ok('text', a === b, `“${a}” should be “${b}”`);
text(setsText([{ r: 12, kg: lb(45) }, { r: 12, kg: lb(45) }, { r: 12, kg: lb(45) }], US), '3 × 12 · 45 lb'); text(setsText([{ r: 8 }, { r: 6 }], KG), '8, 6'); text(setsText([{ s: 45 }], KG), '45 s'); text(setsText([{}, {}], KG), ''); text(setsText([{ kg: 40 }, { kg: 40 }], KG), '2 sets · 40 kg');
text(entryText(E('walk', { secs: 2700, gear: [vest] }), US), '45 min · weighted vest 20 lb'); text(paceText(E('run', { secs: 1500, m: 5000 }), move('run'), KG), '5:00 per km');
text(autoName([E('run')]), 'Running'); text(autoName([E('run'), E('yoga')]), 'Running + Yoga'); text(autoName([E('run'), E('yoga'), sq]), 'Running + 2 more');
ok('weight lifted', volume([E('bench', { sets: [{ r: 10, kg: 50 }, { r: 8, kg: 55 }] })]) === 940); ok('gear has default weights', Object.values(GEAR).every(x => x.none || x.kg && x.lb));

// search
const first = { walk: 'walk', jog: 'run', gym: 'weights', 'push ups': 'pushup', pushup: 'pushup', squat: 'squat', bike: 'bike', stairmaster: 'stepmill', treadmill: null, football: null, 'bench press': 'bench', bicep: null, pickelball: null };
for (const [q, id] of Object.entries(first)) { const r = searchMoves(q); if (process.argv.includes('--show')) console.log(q.padEnd(14), r.slice(0, 5).map(m => m.name).join(', ')); ok('search', q === 'pickelball' || r.length && (!id || r[0].id === id), `${q} gives ${r[0]?.name}`); }
useMine(() => [{ id: 'my-1', name: 'Stairs at work', met: [4, 5, 6], t: 't', cat: 'mine', mine: true }]); ok('own activities come first', searchMoves('stairs')[0].id === 'my-1');
console.log(`${all.length} activities, ${n} checks, ${bad} problems`); process.exitCode = bad ? 1 : 0;
