// Draws and animates the exercise figure. Ported from my Android app.
import { PROPS } from './props.js';
const D2R = Math.PI / 180, L = { sp: 50, sh: 46, nk: 8, hr: 11, ua: 29, fa: 27, th: 44, sn: 43, ft: 16, ank: 7, wr: 5 };
const dir = a => [Math.sin(a * D2R), Math.cos(a * D2R)], add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], hyp = v => Math.hypot(v[0], v[1]);
const mix = (a, b, u) => a + (b - a) * u, mix2 = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)], angOf = v => Math.atan2(v[0], v[1]) / D2R;
const angMix = (a, b, u) => a + ((((b - a) % 360) + 540) % 360 - 180) * u;
const polar = (a, b, u) => add([0, 0], dir(angMix(angOf(a), angOf(b), u)), mix(hyp(a), hyp(b), u));

function ik(r, t, l1, l2, s) {
  const v = sub(t, r), d = hyp(v), dd = Math.min(l1 + l2 - .01, Math.max(Math.abs(l1 - l2) + .01, d)), u = d > 1e-6 ? [v[0] / d, v[1] / d] : [0, -1];
  const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd)))) * s, c = Math.cos(A), n = Math.sin(A);
  return [[r[0] + (u[0] * c - u[1] * n) * l1, r[1] + (u[0] * n + u[1] * c) * l1], [r[0] + u[0] * dd, r[1] + u[1] * dd]];
}
function roots(P, front) {
  const d = dir(P.t), neck = add(P.p, d, L.sp + (P.s ?? 0) * (P.s < 0 ? 1 : .3)), sho = add(P.p, d, L.sh + (P.s ?? 0));
  if (!front) return { neck, sho, sN: sho, sF: sho, pN: P.p, pF: P.p };
  const r = dir(P.t + 90);
  return { neck, sho, sN: add(sho, r, 16), sF: add(sho, r, -16), pN: add(P.p, r, 9), pF: add(P.p, r, -9) };
}
// Limbs given by joint angles, measured from the torso. Arm [a, b]: a = 0 overhead, 90 in front, 180 by the side; b = elbow bend.
// Leg [a, b]: a = how far the thigh is lifted forward, b = knee bend. In front view, forward means outward.
// zN and zF shorten a side's upper arm, forearm, thigh and shin when they point towards or away from the viewer.
const ONE = [1, 1, 1, 1];
const SIDE = { hN: ['rN', 'sN', 1], hF: ['rF', 'sF', -1], fN: ['lN', 'pN', 1], fF: ['lF', 'pF', -1] };
function byAngle(P, k, R, front) {
  const [name, root, side] = SIDE[k], [a, b] = P[name], m = front ? side : 1, arm = k[0] === 'h', w = arm ? a : 180 - a;
  const z = P[side > 0 ? 'zN' : 'zF'] ?? ONE, i = arm ? 0 : 2, j = add(R[root], dir(P.t + m * w), (arm ? L.ua : L.th) * z[i]);
  return [j, add(j, dir(P.t + m * (arm ? w - b : w + b)), (arm ? L.fa : L.sn) * z[i + 1])];
}
/** Where a hand or ankle of a pose is, given as a point or by angles. */
const endOf = (P, k, R, front) => P[SIDE[k][0]] ? byAngle(P, k, R, front)[1] : P[k];
/** Between two poses. hop lifts the body on the way; line moves hands and feet straight instead of around the joint. */
export function interp(A, B, u, ex, hop, line) {
  const f = ex.view === 'front', p = ex.pivot ? add(ex.pivot, polar(sub(A.p, ex.pivot), sub(B.p, ex.pivot), u), 1) : mix2(A.p, B.p, u), pick = u < .5 ? A : B;
  if (hop) p[1] += hop * Math.sin(Math.PI * u);
  const P = { p, t: angMix(A.t, B.t, u), h: mix(A.h, B.h, u), eb: pick.eb, kb: pick.kb, ebF: pick.ebF, kbF: pick.kbF };
  for (const k of ['b', 's']) if (A[k] || B[k]) P[k] = mix(A[k] ?? 0, B[k] ?? 0, u);
  if (A.o && B.o) P.o = mix2(A.o, B.o, u);
  if (A.q != null && B.q != null) P.q = angMix(A.q, B.q, u);
  for (const k of ['zN', 'zF']) if (A[k] || B[k]) P[k] = ONE.map((_, i) => mix((A[k] ?? ONE)[i], (B[k] ?? ONE)[i], u));
  const rA = roots(A, f), rB = roots(B, f), rP = roots(P, f);
  for (const k in SIDE) {
    const [name, rk] = SIDE[k];
    if (A[name] && B[name] && !line) { P[name] = mix2(A[name], B[name], u); continue; }
    const a = endOf(A, k, rA, f), b = endOf(B, k, rB, f);
    P[k] = line || hyp(sub(a, b)) < (k[0] === 'f' ? 16 : .5) ? mix2(a, b, u) : add(rP[rk], polar(sub(a, rA[rk]), sub(b, rB[rk]), u), 1);
    // a foot that steps from one spot on the floor to another is lifted, not dragged
    const far = Math.abs(a[0] - b[0]); if (k[0] === 'f' && !ex.slide && far > 8 && Math.max(a[1], b[1]) < 21) P[k][1] = Math.max(P[k][1], mix(a[1], b[1], u)) + Math.min(10, far * .2) * Math.sin(Math.PI * u);
  }
  P.aN = angMix(A.aN, B.aN, u); P.aF = angMix(A.aF, B.aF, u);
  return P;
}
export function solve(P, ex) {
  const f = ex.view === 'front', R = roots(P, f), head = add(R.neck, dir(P.t + P.h), L.nk + L.hr);
  if (head[1] < L.hr + 1) head[1] = L.hr + 1;
  const lo = (q, m) => [q[0], Math.max(m, q[1])];
  const limb = (k, a, b, s, low) => {
    const [name, root, side] = SIDE[k], r = R[root]; if (P[name]) return byAngle(P, k, R, f);
    const z = P[side > 0 ? 'zN' : 'zF']; if (z) { a *= z[k[0] === 'h' ? 0 : 2]; b *= z[k[0] === 'h' ? 1 : 3]; }
    const t = lo(P[k], low); if (!f) return ik(r, t, a, b, s);
    const x = ik(r, t, a, b, 1), y = ik(r, t, a, b, -1); return Math.abs(x[0][0] - P.p[0]) >= Math.abs(y[0][0] - P.p[0]) ? x : y;
  };
  const [eN, wN] = limb('hN', L.ua, L.fa, P.eb, L.wr), [eF, wF] = limb('hF', L.ua, L.fa, P.ebF ?? P.eb, L.wr);
  const [kN, anN] = limb('fN', L.th, L.sn, P.kb, L.ank), [kF, anF] = limb('fF', L.th, L.sn, P.kbF ?? P.kb, L.ank);
  const fl = f ? 7 : L.ft, hl = f ? 0 : -4;
  return { ...R, pel: P.p, head, eN, wN, eF, wF, kN, anN, kF, anF, toeN: add(anN, dir(P.aN), fl), toeF: add(anF, dir(P.aF), fl), heelN: add(anN, dir(P.aN), hl), heelF: add(anF, dir(P.aF), hl) };
}
const segPoses = (ex, j) => { const n = ex.seg.length; return [ex.keys[ex.seg[(j - 1 + n) % n].to], ex.keys[ex.seg[j].to]]; };
const boundsOf = new WeakMap();
/** Poses spread over one cycle, with the props each one needs room for. */
function samples(ex) {
  if (ex.loop) return Array.from({ length: 24 }, (_, i) => ex.loop(i / 24));
  return ex.seg.flatMap((s, j) => { const [A, B] = segPoses(ex, j); return Array.from({ length: 9 }, (_, i) => interp(A, B, i / 8, ex, s.hop, s.line)); });
}
export function bounds(ex) {
  if (boundsOf.has(ex)) return boundsOf.get(ex);
  let x0 = 1e9, x1 = -1e9, y1 = 0;
  const see = ([x, y], r = 0) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  const pen = { ln: (a, b, w) => { see(a, w / 2 - 6); see(b, w / 2 - 6); }, dot: (a, r) => see(a, r - 6), ring: (a, r) => see(a, r - 6), oval: (a, rx, ry) => { see([a[0] - rx, a[1]]); see([a[0] + rx, a[1] + ry]); }, box: (a, b) => { see(a); see(b); }, path: q => q.forEach(p => see(p)), curve: q => q.forEach((p, i) => i % 3 || see(p)), fade: (_, f) => f() };
  for (const P of samples(ex)) {
    const J = solve(P, ex); for (const k in J) see(J[k]); y1 = Math.max(y1, J.head[1] + 11);
    const g = { ...pen, J, P, ex, front: ex.view === 'front', top: 0 }; for (const k in ex.prop) { PROPS[k]?.under?.(ex.prop[k], g); PROPS[k]?.over?.(ex.prop[k], g); }
  }
  if (ex.prop?.db) { y1 += 4; x0 -= 4; x1 += 4; }
  const b = { x0: x0 - 16, x1: x1 + 16, y1: y1 + 10 };
  boundsOf.set(ex, b); return b;
}

// timing
const EASE = { io: u => u * u * (3 - 2 * u), in: u => u * u, out: u => 1 - (1 - u) * (1 - u), lin: u => u };
const segSecs = (ex, tempo, s) => (tempo[s.k] ?? 1) * s.f;
export const cycle = (ex, tempo) => Math.max(0.1, ex.seg.reduce((a, s) => a + segSecs(ex, tempo, s), 0));
export const repsPerCycle = ex => Math.max(1, ex.seg.filter(s => s.rep).length);
export const secsForReps = (ex, reps, tempo) => Math.ceil(reps / repsPerCycle(ex)) * cycle(ex, tempo);

/** Where the movement is at time t: segment, its progress, seconds left in it, and reps finished. */
export function phase(ex, tempo, t) {
  const c = cycle(ex, tempo), n = Math.floor(t / c + 1e-9), per = repsPerCycle(ex);
  let r = t - n * c, reps = n * per;
  for (let j = 0; j < ex.seg.length; j++) {
    const s = ex.seg[j], d = segSecs(ex, tempo, s);
    if (r < d || j === ex.seg.length - 1) return { seg: j, u: d > 0 ? Math.min(1, r / d) : 1, left: Math.max(0, d - r), reps, cycle: c };
    r -= d; if (s.rep) reps++;
  }
}
export function poseAt(ex, tempo, t) {
  if (ex.loop) return ex.loop(t / cycle(ex, tempo) % 1);
  const ph = phase(ex, tempo, t), [A, B] = segPoses(ex, ph.seg), s = ex.seg[ph.seg];
  return A === B ? A : interp(A, B, (EASE[s.e] ?? EASE.io)(ph.u), ex, s.hop, s.line);
}
/** Pose used for thumbnails: end of the first movement unless the exercise names another. */
export const stillPose = ex => ex.loop ? ex.loop(ex.still ?? .1) : ex.keys[Math.min(ex.still ?? 1, ex.keys.length - 1)];

// drawing
export const LIGHT = { ink: '#0f2f2c', far: '#8fa8a2', acc: '#e8541d', acc2: '#f2a583', floor: '#cfdad6', prop: '#4c605b', gear: '#b3c5bf' };
export const DARK = { ink: '#e8f1ee', far: '#58706a', acc: '#ff7a45', acc2: '#9a4a2a', floor: '#2b423e', prop: '#a4b8b2', gear: '#3d5650' };

export function draw(cv, ex, P, col, showFloor = true) {
  const dpr = Math.min(3, globalThis.devicePixelRatio || 1), cw = cv.clientWidth || cv.width, ch = cv.clientHeight || cv.height;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
  const c = cv.getContext('2d'), w = cv.width, h = cv.height;
  if (w < 4 || h < 4) return;
  c.clearRect(0, 0, w, h);
  const bb = bounds(ex), padX = w * .04, bottom = h - Math.max(6, h * .07);
  const s = Math.min((w - 2 * padX) / (bb.x1 - bb.x0), (bottom - h * .04) / bb.y1);
  // wide moves are limited by width, so centre them vertically
  const floor = Math.min(bottom, (h + bb.y1 * s) / 2 + h * .04), ox = w / 2 - s * (bb.x0 + bb.x1) / 2;
  const T = q => [ox + q[0] * s, floor - q[1] * s], hi = new Set(ex.hi);
  const C = (part, far) => hi.has(part) ? (far ? col.acc2 : col.acc) : (far ? col.far : col.ink);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const ln = (a, b, wd, k) => { const A = T(a), B = T(b); c.strokeStyle = k; c.lineWidth = wd * s; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); };
  const dot = (a, r, k) => { const A = T(a); c.fillStyle = k; c.beginPath(); c.arc(A[0], A[1], r * s, 0, 7); c.fill(); };
  const oval = (a, rx, ry, wd, k, from = 0, to = 7) => { const A = T(a); c.strokeStyle = col[k] ?? k; c.lineWidth = wd * s; c.beginPath(); c.ellipse(A[0], A[1], rx * s, ry * s, 0, from, to); c.stroke(); };
  const pts = (q, k, wd, shut) => { c.beginPath(); q.map(T).forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (shut) c.closePath(); if (wd) { c.strokeStyle = col[k] ?? k; c.lineWidth = wd * s; c.stroke(); } else { c.fillStyle = col[k] ?? k; c.fill(); } };
  const J = solve(P, ex), ground = ex.ground !== false;
  const pen = {
    J, P, ex, front: ex.view === 'front', top: bb.y1 - 12, ln: (a, b, wd, k) => ln(a, b, wd, col[k] ?? k), dot: (a, r, k) => dot(a, r, col[k] ?? k), ring: (a, r, wd, k) => oval(a, r, r, wd, k), oval, path: pts,
    box: (a, b, k) => { const A = T([a[0], b[1]]), B = T([b[0], a[1]]), r = 2 * s; c.fillStyle = c.strokeStyle = col[k]; c.lineWidth = 2 * r; c.beginPath(); c.rect(A[0] + r, A[1] + r, Math.max(1, B[0] - A[0] - 2 * r), Math.max(1, B[1] - A[1] - 2 * r)); c.fill(); c.stroke(); },
    curve: (q, wd, k) => { const [a, ...r] = q.map(T); c.strokeStyle = col[k]; c.lineWidth = wd * s; c.beginPath(); c.moveTo(a[0], a[1]); for (let i = 0; i < r.length; i += 3) c.bezierCurveTo(...r[i], ...r[i + 1], ...r[i + 2]); c.stroke(); },
    fade: (a, f) => { const was = c.globalAlpha; c.globalAlpha = was * a; f(); c.globalAlpha = was; },
  };
  const props = when => { for (const k in ex.prop) PROPS[k]?.[when]?.(ex.prop[k], pen); };
  if (showFloor && ground) {
    c.strokeStyle = col.floor; c.lineWidth = Math.max(1.5 * dpr, h * .006); c.beginPath(); c.moveTo(padX, floor); c.lineTo(w - padX, floor);
    if (P.g != null) { c.setLineDash([32 * s, 12 * s]); c.lineDashOffset = P.g * s; } // the ground moves instead of the figure
    c.stroke(); c.setLineDash([]);
  }
  if (showFloor && ground) {
    c.globalAlpha = .1 * Math.max(.25, 1 - (Math.min(J.anN[1], J.anF[1]) - L.ank) / 70); c.fillStyle = col.ink;
    c.beginPath(); c.ellipse(T(J.pel)[0], floor + 2 * s, 34 * s, 5 * s, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  props('under');
  const bell = (q, far) => { if (!ex.prop?.db) return; const k = far ? col.far : col.prop; if (ex.view === 'front') dot(q, 8, k); else { ln([q[0] - 9, q[1]], [q[0] + 9, q[1]], 4, k); ln([q[0] - 9, q[1] - 3], [q[0] - 9, q[1] + 3], 7, k); ln([q[0] + 9, q[1] - 3], [q[0] + 9, q[1] + 3], 7, k); } };
  const arm = (a, e, wr, far) => { ln(a, e, 11, C('uarm', far)); ln(e, wr, 9, C('farm', far)); bell(wr, far); dot(wr, 5.5, far ? col.far : col.ink); };
  const leg = (hp, k, a, he, to, far) => { ln(hp, k, 15, C('thigh', far)); ln(k, a, 12, C('shin', far)); ln(he, to, 8, far ? col.far : col.ink); };
  // P.b bends the back: above 0 rounds it, below 0 arches it
  const spine = (wd, k) => { const [A, M, B] = [J.pel, add(mix2(J.pel, J.sho, .5), dir(P.t - 90), P.b * 2), J.sho].map(T); c.strokeStyle = k; c.lineWidth = wd * s; c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(M[0], M[1], B[0], B[1]); c.stroke(); };
  if (ex.view === 'front') {
    leg(J.pN, J.kN, J.anN, J.heelN, J.toeN, false); leg(J.pF, J.kF, J.anF, J.heelF, J.toeF, false);
    const q = [J.sN, J.sF, J.pF, J.pN].map(T); c.fillStyle = c.strokeStyle = C('torso', false); c.lineWidth = 12 * s;
    c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); c.stroke();
    ln(J.sho, J.neck, 10, col.ink); dot(J.head, L.hr, col.ink); props('mid'); arm(J.sN, J.eN, J.wN, false); arm(J.sF, J.eF, J.wF, false);
  } else {
    arm(J.sF, J.eF, J.wF, true); leg(J.pF, J.kF, J.anF, J.heelF, J.toeF, true);
    props('mid');
    if (P.b) spine(26, C('torso', false)); else ln(J.pel, J.sho, 26, C('torso', false));
    ln(J.sho, J.neck, 10, col.ink);
    if (hi.has('chest')) ln(J.sho, mix2(J.sho, J.pel, .32), 20, col.acc);
    if (hi.has('glute')) dot(J.pel, 10, col.acc);
    dot(J.head, L.hr, col.ink); leg(J.pN, J.kN, J.anN, J.heelN, J.toeN, false); arm(J.sN, J.eN, J.wN, false);
  }
  props('over');
}
