// Draws and animates the exercise figure. Ported from my Android app.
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
  const d = dir(P.t), neck = add(P.p, d, L.sp), sho = add(P.p, d, L.sh);
  if (!front) return { neck, sho, sN: sho, sF: sho, pN: P.p, pF: P.p };
  const r = dir(P.t + 90);
  return { neck, sho, sN: add(sho, r, 16), sF: add(sho, r, -16), pN: add(P.p, r, 9), pF: add(P.p, r, -9) };
}
export function interp(A, B, u, ex, hop) {
  const f = ex.view === 'front', p = ex.pivot ? add(ex.pivot, polar(sub(A.p, ex.pivot), sub(B.p, ex.pivot), u), 1) : mix2(A.p, B.p, u);
  if (hop) p[1] += hop * Math.sin(Math.PI * u);
  const P = { p, t: angMix(A.t, B.t, u), h: mix(A.h, B.h, u), eb: u < .5 ? A.eb : B.eb, kb: u < .5 ? A.kb : B.kb };
  const rA = roots(A, f), rB = roots(B, f), rP = roots(P, f);
  const limb = (k, rk) => { const a = A[k], b = B[k]; if (hyp(sub(a, b)) < .5) return mix2(a, b, u); return add(rP[rk], polar(sub(a, rA[rk]), sub(b, rB[rk]), u), 1); };
  P.hN = limb('hN', 'sN'); P.hF = limb('hF', 'sF'); P.fN = limb('fN', 'pN'); P.fF = limb('fF', 'pF');
  P.aN = angMix(A.aN, B.aN, u); P.aF = angMix(A.aF, B.aF, u);
  return P;
}
export function solve(P, ex) {
  const f = ex.view === 'front', R = roots(P, f), head = add(R.neck, dir(P.t + P.h), L.nk + L.hr);
  if (head[1] < L.hr + 1) head[1] = L.hr + 1;
  const lo = (q, m) => [q[0], Math.max(m, q[1])];
  const limb = (r, t, a, b, s) => { if (!f) return ik(r, t, a, b, s); const x = ik(r, t, a, b, 1), y = ik(r, t, a, b, -1); return Math.abs(x[0][0] - P.p[0]) >= Math.abs(y[0][0] - P.p[0]) ? x : y; };
  const [eN, wN] = limb(R.sN, lo(P.hN, L.wr), L.ua, L.fa, P.eb), [eF, wF] = limb(R.sF, lo(P.hF, L.wr), L.ua, L.fa, P.eb);
  const [kN, anN] = limb(R.pN, lo(P.fN, L.ank), L.th, L.sn, P.kb), [kF, anF] = limb(R.pF, lo(P.fF, L.ank), L.th, L.sn, P.kb);
  const fl = f ? 7 : L.ft, hl = f ? 0 : -4;
  return { ...R, pel: P.p, head, eN, wN, eF, wF, kN, anN, kF, anF, toeN: add(anN, dir(P.aN), fl), toeF: add(anF, dir(P.aF), fl), heelN: add(anN, dir(P.aN), hl), heelF: add(anF, dir(P.aF), hl) };
}
const segPoses = (ex, j) => { const n = ex.seg.length; return [ex.keys[ex.seg[(j - 1 + n) % n].to], ex.keys[ex.seg[j].to]]; };
const boundsOf = new WeakMap();
export function bounds(ex) {
  if (boundsOf.has(ex)) return boundsOf.get(ex);
  let x0 = 1e9, x1 = -1e9, y1 = 0;
  ex.seg.forEach((s, j) => {
    const [A, B] = segPoses(ex, j);
    for (let i = 0; i <= 8; i++) {
      const J = solve(interp(A, B, i / 8, ex, s.hop), ex);
      for (const k in J) { const q = J[k]; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
      y1 = Math.max(y1, J.head[1] + 11);
    }
  });
  if (ex.prop?.wall != null) { x0 = Math.min(x0, ex.prop.wall); x1 = Math.max(x1, ex.prop.wall); }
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
  const ph = phase(ex, tempo, t), [A, B] = segPoses(ex, ph.seg), s = ex.seg[ph.seg];
  return A === B ? A : interp(A, B, (EASE[s.e] ?? EASE.io)(ph.u), ex, s.hop);
}
/** Pose used for thumbnails: end of the first movement. */
export const stillPose = ex => ex.keys[Math.min(1, ex.keys.length - 1)];

// drawing
export const LIGHT = { ink: '#0f2f2c', far: '#8fa8a2', acc: '#e8541d', acc2: '#f2a583', floor: '#cfdad6', prop: '#4c605b' };
export const DARK = { ink: '#e8f1ee', far: '#58706a', acc: '#ff7a45', acc2: '#9a4a2a', floor: '#2b423e', prop: '#a4b8b2' };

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
  if (showFloor) { c.strokeStyle = col.floor; c.lineWidth = Math.max(1.5 * dpr, h * .006); c.beginPath(); c.moveTo(padX, floor); c.lineTo(w - padX, floor); c.stroke(); }
  if (ex.prop?.wall != null) { const x = T([ex.prop.wall, 0])[0]; c.strokeStyle = col.floor; c.lineWidth = 5 * s; c.beginPath(); c.moveTo(x, floor); c.lineTo(x, T([0, Math.max(150, bb.y1 - 12)])[1]); c.stroke(); }
  const J = solve(P, ex);
  if (showFloor) {
    c.globalAlpha = .1 * Math.max(.25, 1 - (Math.min(J.anN[1], J.anF[1]) - L.ank) / 70); c.fillStyle = col.ink;
    c.beginPath(); c.ellipse(T(J.pel)[0], floor + 2 * s, 34 * s, 5 * s, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  const bell = (q, far) => { if (!ex.prop?.db) return; const k = far ? col.far : col.prop; if (ex.view === 'front') dot(q, 8, k); else { ln([q[0] - 9, q[1]], [q[0] + 9, q[1]], 4, k); ln([q[0] - 9, q[1] - 3], [q[0] - 9, q[1] + 3], 7, k); ln([q[0] + 9, q[1] - 3], [q[0] + 9, q[1] + 3], 7, k); } };
  const arm = (a, e, wr, far) => { ln(a, e, 11, C('uarm', far)); ln(e, wr, 9, C('farm', far)); bell(wr, far); dot(wr, 5.5, far ? col.far : col.ink); };
  const leg = (hp, k, a, he, to, far) => { ln(hp, k, 15, C('thigh', far)); ln(k, a, 12, C('shin', far)); ln(he, to, 8, far ? col.far : col.ink); };
  if (ex.view === 'front') {
    leg(J.pN, J.kN, J.anN, J.heelN, J.toeN, false); leg(J.pF, J.kF, J.anF, J.heelF, J.toeF, false);
    const q = [J.sN, J.sF, J.pF, J.pN].map(T); c.fillStyle = c.strokeStyle = C('torso', false); c.lineWidth = 12 * s;
    c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); c.stroke();
    ln(J.sho, J.neck, 10, col.ink); dot(J.head, L.hr, col.ink); arm(J.sN, J.eN, J.wN, false); arm(J.sF, J.eF, J.wF, false);
  } else {
    arm(J.sF, J.eF, J.wF, true); leg(J.pF, J.kF, J.anF, J.heelF, J.toeF, true);
    ln(J.pel, J.sho, 26, C('torso', false)); ln(J.sho, J.neck, 10, col.ink);
    if (hi.has('chest')) ln(J.sho, mix2(J.sho, J.pel, .32), 20, col.acc);
    if (hi.has('glute')) dot(J.pel, 10, col.acc);
    dot(J.head, L.hr, col.ink); leg(J.pN, J.kN, J.anN, J.heelN, J.toeN, false); arm(J.sN, J.eN, J.wN, false);
  }
}
