// Checks every exercise figure and its data: hands and feet reach where they should, joints bend the right way, nothing jumps or goes through the floor.
import { EXERCISES, EX } from '../docs/js/exercises.js';
import { bounds, cycle, interp, poseAt, repsPerCycle, solve, stillPose } from '../docs/js/rig.js';
const bad = new Map(), note = (id, what, x = '') => { const k = `${id}: ${what}`; if (!bad.has(k)) bad.set(k, x); };
const only = process.argv[2]?.split(','), D = 180 / Math.PI, gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const turn = (a, b, c) => { const d = (Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])) * D; return ((d + 540) % 360) - 180; };
let n = 0;
for (const x of EXERCISES) {
  if (only && !only.includes(x.id)) continue;
  n++;
  try {
    const m = x.meta, c = cycle(x, x.tempo), N = 120, front = x.view === 'front', down = {}; let last;
    // data
    if (!m) { note(x.id, 'no planner data'); continue; }
    for (const [k, ok] of Object.entries({ name: x.name, muscles: x.muscles, hi: x.hi?.length, tips: x.tips?.length >= 2, pat: m.pat, lv: [1, 2, 3].includes(m.lv), amt: m.amt >= 3, met: m.met >= 1.5 && m.met <= 13, area: m.area?.[0], gear: Array.isArray(m.gear), knobs: x.knobs?.length, kind: ['reps', 'time'].includes(x.kind) })) if (!ok) note(x.id, `missing or odd ${k}`);
    for (const k of x.knobs) { const v = x.tempo[k.key]; if (!(v >= k.min && v <= k.max)) note(x.id, `tempo ${k.key} ${v} outside ${k.min} to ${k.max}`); }
    for (const s of x.seg) if (!(s.k in x.tempo)) note(x.id, `no tempo for ${s.k}`);
    if (!x.fast && !x.loop && Math.abs(x.seg.reduce((a, s) => a + (s.k === 'rep' ? s.f : 0), 0) - 1) > .02 && x.seg.some(s => s.k === 'rep')) note(x.id, 'parts of a rep don’t add up to 1', x.seg.reduce((a, s) => a + s.f, 0).toFixed(2));
    if (!repsPerCycle(x)) note(x.id, 'no rep');
    stillPose(x); const b = bounds(x); if (![b.x0, b.x1, b.y1].every(Number.isFinite)) note(x.id, 'no size');
    for (let i = 0; i <= N; i++) {
      const P = poseAt(x, x.tempo, c * i / N + 1e-6), J = solve(P, x), at = `at ${(i / N * 100).toFixed(0)}%`;
      if (Object.values(J).flat().some(v => !Number.isFinite(v))) { note(x.id, 'broken pose', at); break; }
      for (const [t, w, what] of [[P.hN, J.wN, 'near hand'], [P.hF, J.wF, 'far hand'], [P.fN, J.anN, 'near foot'], [P.fF, J.anF, 'far foot']]) if (t && gap([t[0], Math.max(t[1], what.endsWith('hand') ? 5 : 7)], w) > 2.8) note(x.id, `${what} can’t reach`, `${gap(t, w).toFixed(1)} short ${at}`);
      for (const k of ['kN', 'kF', 'eN', 'eF', 'anN', 'anF']) if (J[k][1] < 1) note(x.id, `${k} under the floor`, `${J[k][1].toFixed(0)} ${at}`);
      if (J.pel[1] < 10 || J.sho[1] < 10) note(x.id, 'body under the floor', at);
      if (!front && !P.zN && !P.zF) {
        for (const [a, k, f, s] of [[J.pN, J.kN, J.anN, 'near'], [J.pF, J.kF, J.anF, 'far']]) { const v = turn(a, k, f); if (v < -4) note(x.id, `${s} knee bends backwards`, `${v.toFixed(0)} ${at}`); if (v > 158) note(x.id, `${s} knee too bent`, `${v.toFixed(0)} ${at}`); }
        for (const [a, k, f, s] of [[J.sN, J.eN, J.wN, 'near'], [J.sF, J.eF, J.wF, 'far']]) { const v = -turn(a, k, f); if (v < -4 && P[s === 'near' ? 'rN' : 'rF'] === undefined && (s === 'near' ? P.eb : P.ebF ?? P.eb) === -1) note(x.id, `${s} elbow bends backwards`, `${v.toFixed(0)} ${at}`); if (Math.abs(v) > 168) note(x.id, `${s} elbow too bent`, `${v.toFixed(0)} ${at}`); }
        for (const [k, s] of [['kN', 'near'], ['kF', 'far']]) { const th = turn(J.sho, J.pel, J[k]); if (th > 50) note(x.id, `${s} hip bends too far back`, `${th.toFixed(0)} ${at}`); if (th < -172) note(x.id, `${s} hip too folded`, `${th.toFixed(0)} ${at}`); }
      }
      if (last) for (const k of ['pel', 'head', 'kN', 'kF', 'eN', 'eF', 'wN', 'wF', 'anN', 'anF']) { const v = gap(J[k], last[k]) / (c / N); if (v > 1200) note(x.id, `${k} jumps`, `${v.toFixed(0)} cm a second ${at}`); }
      // a foot on the ground stays there
      if (P.g == null && !x.loop) for (const k of ['anN', 'anF']) { if (J[k][1] > 7.15) down[k] = null; else if (down[k] == null) down[k] = J[k][0]; else if (Math.abs(J[k][0] - down[k]) > 7 && !x.slide) note(x.id, `${k} slides`, at); }
      last = J;
    }
  } catch (e) { note(x.id, 'error', e.stack.split('\n').slice(0, 3).join(' | ')); }
}
for (const [k, v] of bad) console.log('PROBLEM', k, v);
console.log(`${n} figures, ${bad.size} problems`); process.exitCode = bad.size ? 1 : 0;
