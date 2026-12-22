// Building blocks for the exercise figures: poses, walking and running, and the usual timings.
// The pose format is explained at the top of exercises.js.
const D = Math.PI / 180, dir = a => [Math.sin(a * D), Math.cos(a * D)];

/** Arm by joint angles: a = 0 overhead, 90 in front, 180 by the side; b = elbow bend. */
export const R = (a, b = 0) => ({ r: [a, b] });
/** Leg by joint angles: a = how far the thigh is lifted forward, b = knee bend. */
export const G = (a, b = 0) => ({ l: [a, b] });
const place = (P, s, arm, leg) => {
  if (Array.isArray(arm)) P['h' + s] = arm; else P['r' + s] = arm.r;
  if (Array.isArray(leg)) P['f' + s] = leg; else P['l' + s] = leg.l;
};
const behind = (v, dx) => Array.isArray(v) ? [v[0] - dx, v[1]] : v.r ? { r: [v.r[0] + 3, v.r[1]] } : { l: [v.l[0] - 3, v.l[1]] };
/** A pose: pelvis x and y, torso angle, near hand and near ankle as a point or by angles. The far side follows close behind unless hand2 or foot2 is given. */
export function pose(x, y, t, hand, foot, { hand2, foot2, point = 0, ...o } = {}) {
  const P = { p: [x, y], t, h: 0, aN: 90, aF: 90, eb: -1, kb: 1 }, f2 = foot2 ?? behind(foot, 6);
  place(P, 'N', hand, foot); place(P, 'F', hand2 ?? behind(hand, 3), f2);
  // a lifted foot stays square to the shin
  if (foot.l) P.aN = t + 90 - foot.l[0] + foot.l[1] + point; if (f2.l) P.aF = t + 90 - f2.l[0] + f2.l[1] + point;
  return Object.assign(P, o);
}
/** The same pose with changes, as in pose(). */
export const but = (P, { hand, foot, hand2, foot2, ...o }) => {
  const Q = { ...P, ...o };
  for (const [s, arm, leg] of [['N', hand, foot], ['F', hand2 ?? (hand && behind(hand, 3)), foot2 ?? (foot && behind(foot, 6))]]) {
    if (arm) { delete Q['r' + s]; delete Q['h' + s]; } if (leg) { delete Q['l' + s]; delete Q['f' + s]; }
    if (arm) if (Array.isArray(arm)) Q['h' + s] = arm; else Q['r' + s] = arm.r;
    if (leg) { if (Array.isArray(leg)) Q['f' + s] = leg; else { Q['l' + s] = leg.l; if (o['a' + s] == null) Q['a' + s] = Q.t + 90 - leg.l[0] + leg.l[1]; } }
  }
  return Q;
};
/** Swaps the near and far side. */
export const flip = P => { const Q = { ...P }; for (const k of ['h', 'f', 'r', 'l', 'a', 'z']) { delete Q[k + 'N']; delete Q[k + 'F']; if (P[k + 'F']) Q[k + 'N'] = P[k + 'F']; if (P[k + 'N']) Q[k + 'F'] = P[k + 'N']; } Q.eb = P.ebF ?? P.eb; Q.ebF = P.eb; Q.kb = P.kbF ?? P.kb; Q.kbF = P.kb; return Q; };
/** Front view: mirrors left and right. */
export const mirror = P => { const Q = flip(P), m = q => q && [-q[0], q[1]]; Q.p = m(P.p); Q.t = -P.t; Q.h = -P.h; for (const k of ['hN', 'hF', 'fN', 'fF', 'o']) if (Q[k]) Q[k] = m(Q[k]); Q.aN = -P.aF; Q.aF = -P.aN; return Q; };
/** A straight body from the ankles to the shoulders at a height: hips and torso angle. */
export const line = ([ax, ay], shoulder) => { const t = 90 - Math.asin((shoulder - ay) / 133) / D, d = dir(t); return { p: [ax + 87 * d[0], ay + 87 * d[1]], t, sh: [ax + 133 * d[0], ay + 133 * d[1]] }; };

/** Smooth closed curve through points [when, ...values], with when from 0 to 1. */
export function through(pts, c) {
  c = ((c % 1) + 1) % 1; const n = pts.length, at = i => { const p = pts[((i % n) + n) % n]; return [p[0] + Math.floor(i / n), ...p.slice(1)]; };
  let i = pts.findLastIndex(p => p[0] <= c); if (i < 0) { i = n - 1; c += 1; }
  const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; if (b[0] > c) return pts[0].slice(1);
  const h = d[0] - b[0], u = (c - b[0]) / h;
  return b.slice(1).map((v, k) => { k++; const m0 = (d[k] - a[k]) / (d[0] - a[0]) * h, m1 = (e[k] - b[k]) / (e[0] - b[0]) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * d[k] + (u3 - u2) * m1; });
}
const rad = c => c * 2 * Math.PI;
// One leg over a cycle: when, ankle x, ankle y, foot angle. On the ground the ankle moves back at the speed of the ground.
const WALK = { on: .62, a: 25, b: -29, leg: [[0, 25, 9, 72], [.08, 18, 7, 90], [.2, 7.6, 7, 90], [.35, -5.5, 7, 90], [.5, -18.5, 8, 98], [.62, -29, 15, 126], [.71, -25, 25, 132], [.82, -3, 19, 104], [.92, 18, 14, 80]] };
const RUN = { on: .34, a: 22, b: -32, leg: [[0, 22, 8, 82], [.08, 9.3, 7, 90], [.17, -5, 7, 90], [.26, -19.3, 10, 106], [.34, -32, 17, 134], [.44, -44, 38, 168], [.56, -32, 58, 176], [.68, 0, 54, 146], [.8, 29, 38, 108], [.91, 32, 17, 82]] };
const step = (K, c) => through(K.leg, c);
export const strideOf = K => (K.a - K.b) / K.on;
const gait = (K, c, y, t, swing, bend, o) => {
  const [ax, ay, aN] = step(K, c), [bx, by, aF] = step(K, c + .5), arm = Math.cos(rad(c)) * swing, base = 180 - (o.reach ?? 0);
  return { ...pose(o.x ?? 0, y, t, o.hand ?? R(base + arm, bend), [ax, ay], { hand2: o.hand2 ?? R(base - arm, bend), foot2: [bx, by] }), aN, aF, g: c * strideOf(K) };
};
export const walk = (c, o = {}) => gait(WALK, c, (o.y ?? 90.5) - 1.3 * Math.cos(rad(2 * c)), o.t ?? 3, o.swing ?? 24, o.bend ?? 14, o);
export const run = (c, o = {}) => gait(RUN, c, (o.y ?? 90) - 3.5 * Math.cos(rad(2 * (c - .17))), o.t ?? 9, o.swing ?? 34, o.bend ?? 95, { reach: -8, ...o });

// timings
export const knob = (key, label, min, max, st) => ({ key, label, min, max, step: st });
export const TEMPO3 = [knob('down', 'Down', 0.5, 4, 0.5), knob('hold', 'Hold', 0, 3, 0.5), knob('up', 'Up', 0.5, 3, 0.5)];
export const UHD = [knob('up', 'Up', 0.5, 3, 0.5), knob('hold', 'Hold', 0, 4, 0.5), knob('down', 'Down', 0.5, 4, 0.5)];
export const DHU = (cueDown = 'Down', cueUp = 'Up') => [
  { to: 1, k: 'down', cue: cueDown }, { to: 1, k: 'hold', cue: 'Hold' }, { to: 0, k: 'up', cue: cueUp, rep: true }];
export const UHDs = (cueUp, cueHold, cueDown) => [
  { to: 1, k: 'up', cue: cueUp }, { to: 1, k: 'hold', cue: cueHold }, { to: 0, k: 'down', cue: cueDown, rep: true }];
export const BREATH = [{ to: 1, k: 'breath', f: 0.5, cue: 'Breathe in' }, { to: 0, k: 'breath', f: 0.5, cue: 'Breathe out' }];

/**
 * An exercise. o holds the drawing (keys or loop, prop, view, pivot, still) and one timing:
 * dhu = [down, up] or uhd = [up, hold, down] cues with secs = [first, hold, last]; breath = seconds per breath for a held pose;
 * moves = [[key, share of the rep, cue, extras]] with rep = seconds; loop with rep = seconds. line = bars and hands move in straight lines. fast shows the pace instead of a countdown.
 */
export function make(id, name, muscles, hi, meta, { dhu, uhd, breath, moves, rep, secs, label = 'Per rep', range, line, ...o }, ...tips) {
  const x = { id, name, muscles, hi: hi.split(' '), view: 'side', kind: 'reps', ...o, tips, meta };
  if (dhu) { x.seg = DHU(...dhu); const [down, hold, up] = secs ?? [2, .5, 1]; x.tempo = { down, hold, up }; x.knobs = TEMPO3; }
  else if (uhd) { x.seg = UHDs(...uhd); const [up, hold, down] = secs ?? [1, .5, 2]; x.tempo = { up, hold, down }; x.knobs = UHD; }
  else if (breath) { x.kind = 'time'; x.seg = BREATH; x.tempo = { breath }; x.knobs = [knob('breath', 'Breath', 2, 8, .5)]; }
  else {
    x.seg = moves ? moves.map(([to, f, cue = '', e = {}]) => ({ to, k: 'rep', f, cue, ...e })) : [{ to: 0, k: 'rep', f: 1, rep: true }];
    if (!x.seg.some(s => s.rep)) x.seg.at(-1).rep = true;
    x.tempo = { rep }; const [a, b] = range ?? [Math.max(.3, Math.round(rep * 6) / 10), Math.round(rep * 20) / 10]; x.knobs = [knob('rep', label, a, b, rep > 3 ? .2 : .1)];
  }
  if (line) for (const s of x.seg) s.line = true;
  return x;
}
/**
 * What the planner needs. pat: movement pattern · lv: 1 easy, 2 medium, 3 hard · amt: base reps (or seconds) for an intermediate · met: effort for calories
 * no: reasons to leave it out (jump, knees, wrists, back) · area: body areas for the focus setting · gear: what it needs
 * only: 'only' = never picked for the daily plan, 'skill' = only for people who chose the hardest level, 'easy' = only for beginners
 */
export const M = (pat, lv, amt, met, area, no = '', gear = '', only = '') => ({ pat, lv, amt, met, area: area.split(' '), no: no ? no.split(' ') : [], gear: gear ? gear.split(' ') : [], db: gear.includes('db'), only: only === 'only', skill: only === 'skill', easy: only === 'easy' });
