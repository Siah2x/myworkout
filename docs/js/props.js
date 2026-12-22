// Equipment for the exercise figure. Each entry draws under, in the middle of (behind the torso) or over the figure.
// v = the value given in the exercise's prop field. g = the pen from rig.js: ln, dot, ring, oval, box, path, curve and fade,
// plus J (joints), P (pose) and front (front view). Everything is in the figure's own units, with the floor at y = 0.
const D = Math.PI / 180, dir = a => [Math.sin(a * D), Math.cos(a * D)], go = (p, a, k) => [p[0] + dir(a)[0] * k, p[1] + dir(a)[1] * k];
const mid = (a, b, u = .5) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], angle = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / D, far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const each = v => Array.isArray(v) && typeof v[0] !== 'number' ? v : [v];

/** Points on the figure that equipment is held at or fixed to. */
const SPOT = {
  hand: ({ J }) => J.wN, handF: ({ J }) => J.wF, hands: ({ J }) => mid(J.wN, J.wF), foot: ({ J }) => J.anN, footF: ({ J }) => J.anF, knee: ({ J }) => J.kN, kneeF: ({ J }) => J.kF,
  hip: ({ J, P }) => go(J.pel, P.t + 90, 16), back: ({ J, P }) => go(J.sho, P.t - 90, 9), sole: ({ J }) => mid(J.heelN, J.toeN), soleF: ({ J }) => mid(J.heelF, J.toeF), neck: ({ J }) => J.neck,
};
const spot = (g, s) => Array.isArray(s) ? s : SPOT[s](g);

function bell(g, at, d, big = 1) {
  const c = go(at, d, 15 * big), [x, y] = dir(d + 90);
  g.path([[at[0] - x * 5.5, at[1] - y * 5.5], [c[0] - x * 6.5, c[1] - y * 6.5], [c[0] + x * 6.5, c[1] + y * 6.5], [at[0] + x * 5.5, at[1] + y * 5.5]], 'prop', 3, true);
  g.dot(go(at, d, 18 * big), 10 * big, 'prop');
}
const wheel = (g, c, r, turn) => { g.ring(c, r, 3.5, 'prop'); g.fade(.5, () => { for (const a of [0, 60, 120]) g.ln(go(c, turn + a, r - 2), go(c, turn + a + 180, r - 2), 1.2, 'prop'); }); g.dot(c, 3.5, 'prop'); };
const pedal = (g, c, a, r, k) => { const e = go(c, a, r); g.ln(c, e, 4, k); g.ln([e[0] - 7, e[1]], [e[0] + 7, e[1]], 4, k); };
const column = (g, x, top) => { g.ln([x, 3], [x, top], 9, 'gear'); g.ln([x - 14, 2], [x + 14, 2], 5, 'gear'); };

export const PROPS = {
  wall: { under: (v, g) => g.ln([v, 0], [v, Math.max(150, g.top)], 5, 'floor') },
  // barbell: end-on from the side, whole from the front
  bb: {
    under(v, g) { if (g.front) return v.over ? 0 : PROPS.bb.whole(v, g); const c = spot(g, v.at ?? 'hands'), r = v.r ?? 21; g.fade(.2, () => g.dot(c, r, 'prop')); g.ring(c, r - 1.5, 3, 'prop'); },
    over(v, g) { if (g.front) return v.over ? PROPS.bb.whole(v, g) : 0; const c = spot(g, v.at ?? 'hands'); g.dot(c, 5.5, 'prop'); g.dot(c, 2, 'gear'); },
    whole(v, g) { const c = spot(g, v.at ?? 'hands'), w = v.w ?? 62; g.ln([c[0] - w - 12, c[1]], [c[0] + w + 12, c[1]], 3.5, 'prop'); for (const m of [-1, 1]) { g.ln([c[0] + m * w, c[1] - 15], [c[0] + m * w, c[1] + 15], 7, 'prop'); g.ln([c[0] + m * (w + 8), c[1] - 9], [c[0] + m * (w + 8), c[1] + 9], 5, 'prop'); } },
  },
  // kettlebell: hangs down, or follows the arm in a swing
  kb: {
    under(v, g) { if (v.two && !g.front) bell(g, g.J.wF, v.d ?? 180); },
    over(v, g) { const J = g.J, at = v.both ? mid(J.wN, J.wF) : v.far ? J.wF : J.wN, sh = v.far ? J.sF : J.sN; bell(g, at, v.d === 'arm' ? angle(v.both ? J.sho : sh, at) : v.rel != null ? angle(J.eN, J.wN) + v.rel : v.d ?? 180); if (v.two && g.front) bell(g, J.wF, v.d ?? 180); },
  },
  plate: { over: (v, g) => { const c = spot(g, v.at ?? 'hands'); g.ring(c, 13, 6, 'prop'); } },
  ball: { [`over`]: (v, g) => { const c = g.P.o ?? go(mid(g.J.wN, g.J.wF), v.d ?? 90, v.off ?? 9); g.dot(c, v.r ?? 13, 'prop'); g.fade(.5, () => g.oval(c, (v.r ?? 13) - 3, (v.r ?? 13) - 3, 1.6, 'gear', .6, 2.4)); } },
  // flat bench [x0, x1, top], with an optional raised back part: tilt = [hinge x, angle, length]
  bench: { under(v, g) {
    const { x: [a, b], y, tilt } = v; g.ln([a + 4, y - 4], [b - 4, y - 4], 8, 'prop');
    for (const x of v.legs ?? [a + 9, b - 9]) { g.ln([x, 2], [x, y - 6], 5, 'gear'); g.ln([x - 8, 2], [x + 8, 2], 4, 'gear'); }
    if (tilt) { const h = [tilt[0], y - 3]; g.ln(h, go(h, tilt[1], tilt[2]), 8, 'prop'); g.ln(go(h, tilt[1], tilt[2] * .6), [h[0] - 6, 6], 4, 'gear'); }
  } },
  stand: { under: (v, g) => { for (const [x, y] of each(v)) { g.ln([x, 2], [x, y], 5, 'gear'); g.ln([x - 9, 2], [x + 9, 2], 4, 'gear'); g.ln([x, y], [x + 6, y + 3], 4, 'gear'); } } },
  box: { under: (v, g) => { for (const [a, b, h] of each(v)) { g.box([a, 0], [b, h], 'gear'); g.ln([a + 2, h - 2], [b - 2, h - 2], 4, 'prop'); } } },
  chair: { under(v, g) { const [x, y, back] = v, w = 38, m = back ?? 1; g.ln([x - m * 2, y - 3], [x + m * w, y - 3], 6, 'prop'); g.ln([x - m * 2, y - 3], [x - m * 7, y + 42], 5, 'prop'); g.ln([x, 2], [x, y - 6], 4, 'gear'); g.ln([x + m * (w - 3), 2], [x + m * (w - 3), y - 6], 4, 'gear'); } },
  // pull-up bar
  bar: {
    under(v, g) { if (g.front) { const w = v.w ?? 58; for (const x of [-w, w]) { g.ln([x, 2], [x, v.y], 6, 'gear'); g.ln([x - 10, 2], [x + 10, 2], 4, 'gear'); } g.ln([-w - 4, v.y], [w + 4, v.y], 5, 'prop'); } else { const x = v.post ?? v.x + 34; g.ln([x, 2], [x, v.y], 6, 'gear'); g.ln([x - 14, 2], [x + 14, 2], 4, 'gear'); g.ln([x, v.y], [v.x, v.y], 5, 'gear'); } },
    over(v, g) { if (!g.front) { g.dot([v.x, v.y], 5, 'prop'); g.dot([v.x, v.y], 1.8, 'gear'); } },
  },
  rail: { under(v, g) { for (const x of v.posts ?? v.x) { g.ln([x, 2], [x, v.y], 5, 'gear'); g.ln([x - 9, 2], [x + 9, 2], 4, 'gear'); } if (v.behind) g.ln([v.x[0], v.y], [v.x[1], v.y], 5, 'prop'); }, over(v, g) { if (!v.behind) g.ln([v.x[0], v.y], [v.x[1], v.y], 5, 'prop'); } },
  rings: { under: (v, g) => { for (const [k, c] of [['far', g.J.wF], ['prop', g.J.wN]]) { g.ln([c[0], c[1] + 9], [v[0], v[1]], 1.6, k); g.ring([c[0], c[1] + 2], 8, 3, k); } } },
  // cable station(s): pulley point, and what the cable is fixed to
  cable: {
    under(v, g) { for (const c of each(v)) { const x = c.col ?? c.p[0] + 6 * Math.sign(c.p[0] || 1); column(g, x, c.top ?? 206); g.ln(c.p, [x, c.p[1]], 5, 'gear'); g.dot(c.p, 5, 'prop'); if (!c.over) g.ln(c.p, spot(g, c.to ?? 'hands'), 1.8, 'prop'); } },
    over(v, g) { for (const c of each(v)) { const e = spot(g, c.to ?? 'hands'); if (c.over) g.ln(c.p, e, 1.8, 'prop'); if (c.grip) { const a = c.grip === 'end' ? null : c.grip; if (a == null) { g.dot(e, 5, 'prop'); g.dot(e, 1.8, 'gear'); } else g.ln(go(e, a, 9), go(e, a + 180, 9), 4, 'prop'); } if (c.cuff) g.ln([e[0] - 5, e[1] + 4], [e[0] + 5, e[1] + 4], 5, 'prop'); } },
  },
  // machine seat [x, y], back = [angle, length]
  seat: { under(v, g) { const { x, y, w = 40, back } = v; if (v.post !== false) { g.ln([x + w / 2, 2], [x + w / 2, y - 5], 7, 'gear'); g.ln([x + w / 2 - 18, 2], [x + w / 2 + 18, 2], 5, 'gear'); } g.ln([x, y - 4], [x + w, y - 4 + (v.rise ?? 0)], 8, 'prop'); if (back) { const h = [x - 3, y]; g.ln(h, go(h, back[0], back[1]), 8, 'prop'); } } },
  // padded lever that swings with a joint: from = pivot, to = where the pad sits, off = pad offset
  lever: {
    under(v, g) { const a = spot(g, v.from), b = spot(g, v.to); g.ln(a, [b[0] + (v.off?.[0] ?? 0), b[1] + (v.off?.[1] ?? 0)], 5, 'gear'); g.dot(a, 5, 'gear'); if (v.base) g.ln(a, v.base, 6, 'gear'); },
    over(v, g) { const b = spot(g, v.to), P = g.P; let o = v.off ?? [0, 0]; if (v.side) { const d = go([0, 0], angle(spot(g, v.from), b) + v.side * 90, 11); o = d; } if (v.pad !== 0) g.dot([b[0] + o[0], b[1] + o[1]], v.pad ?? 7, 'prop'); },
  },
  // leg press or hack squat sled: a plate at the feet or a pad at the shoulders, moving along a slanted rail
  sledge: { under(v, g) { const c = spot(g, 'sole'), [a, b] = v.rail; g.ln(a, b, 6, 'gear'); for (const p of [a, b]) g.ln(p, [p[0], 2], 5, 'gear'); if (v.plate != null) { const q = go(c, v.push, 6); g.ln(go(q, v.plate, 24), go(q, v.plate + 180, 24), 6, 'prop'); g.fade(.25, () => g.dot(go(q, v.push, 16), 15, 'prop')); g.ring(go(q, v.push, 16), 14, 3, 'prop'); } } },
  pads: { over(v, g) { const s = g.J.sho; g.ln([s[0] - 7, s[1] + 14], [s[0] + 9, s[1] + 14], 8, 'prop'); if (v.arm) g.ln([s[0] - 7, s[1] + 15], [v.arm, s[1] + 22], 5, 'gear'); }, under(v, g) { if (v.arm) column(g, v.arm, 190); } },
  // cardio machines
  mill: { under(v, g) { g.ln([-62, -4], [62, -4], 8, 'gear'); g.ln([56, 0], [66, 108], 6, 'gear'); g.ln([66, 108], [46, 104], 5, 'gear'); g.ln([62, 110], [70, 122], 7, 'prop'); } },
  bike: {
    under(v, g) {
      const a = g.P.q, c = [0, 30];
      if (v.fixed) { g.ln([-42, 2], [58, 2], 6, 'gear'); g.ln(c, [-20, 84], 6, 'gear'); g.ln([-8, 34], [46, 34], 6, 'gear'); g.ln([40, 34], [36, 104], 6, 'gear'); g.ln([-6, 28], [-14, 2], 6, 'gear'); wheel(g, [44, 34], 25, a * 2.5); g.ln([36, 104], v.arms ? [36, 104] : [48, 106], 5, 'prop'); if (!v.arms) g.ln([34, 110], [40, 122], 7, 'prop'); }
      else { wheel(g, [-50, 34], 33, a * 2); wheel(g, [66, 34], 33, a * 2); for (const [p, q] of [[c, [-18, 86]], [[-50, 34], c], [[-50, 34], [-16, 78]], [[-15, 74], [44, 84]], [c, [46, 78]]]) g.ln(p, q, 4, 'gear'); g.path([[66, 34], [50, 72], [44, 96], [58, 96]], 'gear', 4); }
      g.ln([-32, 90], [-10, 89], 7, 'prop'); pedal(g, c, a + 180, 17, 'far');
      if (v.arms) for (const [w, k] of [[g.J.wF, 'far']]) g.ln(w, [18, 34], 4, k);
    },
    over(v, g) { g.ring([0, 30], 8, 3, 'prop'); pedal(g, [0, 30], g.P.q, 17, 'prop'); if (v.arms) { g.ln(g.J.wN, [18, 34], 4, 'prop'); } },
  },
  rower: {
    under(v, g) { g.ln([-66, 20], [78, 26], 6, 'gear'); g.ln([-60, 2], [-60, 18], 6, 'gear'); g.ln([84, 2], [84, 24], 6, 'gear'); g.dot([92, 40], 19, 'gear'); g.ring([92, 40], 19, 3, 'prop'); g.ln([44, 18], [62, 40], 5, 'prop'); const x = g.J.pel[0]; g.ln([x - 13, 28], [x + 11, 28], 7, 'prop'); g.ln([80, 52], g.J.wN, 1.8, 'prop'); },
    over: (v, g) => { g.dot(g.J.wN, 5, 'prop'); g.dot(g.J.wN, 1.8, 'gear'); },
  },
  ski: { under(v, g) { column(g, v.x, 214); for (const w of [g.J.wF, g.J.wN]) g.ln([v.x - 6, 204], w, 1.8, 'prop'); g.dot([v.x - 5, 206], 9, 'gear'); g.ring([v.x - 5, 206], 9, 3, 'prop'); }, over: (v, g) => { const w = g.J.wN, a = angle(g.J.eN, w); g.ln(w, go(w, a, 11), 4, 'prop'); } },
  glide: { under(v, g) { const J = g.J; g.ln([-70, 2], [62, 2], 6, 'gear'); g.dot([-52, 26], 20, 'gear'); g.ring([-52, 26], 20, 3, 'prop'); for (const [f, h, k] of [[J.anF, J.wF, 'far'], [J.anN, J.wN, 'prop']]) { g.ln([-52, 26], [f[0] + 20, f[1] - 9], 4, k); g.ln([f[0] - 12, f[1] - 8], [f[0] + 20, f[1] - 8], 6, k); g.ln([f[0] + 20, f[1] - 9], [46, 60], 4, k); g.ln([46, 60], h, 4, k); } g.ln([46, 4], [46, 60], 6, 'gear'); } },
  // a staircase that rolls towards the figure; P.g counts steps
  steps: { under(v, g) { const n = g.P.g ?? 0, [w, h] = [26, 18], u = n - Math.floor(n), q = []; for (let i = -3; i <= 3; i++) { const x = (i - u) * w + 6, y = (i - u) * h + v.y; q.push([x, y], [x + w, y]); } const on = q.filter(p => p[1] >= -1).map(([x, y]) => [x, Math.max(0, y)]); g.path([[on[0][0], 0], ...on, [on.at(-1)[0], 0]], 'gear', 0, true); for (let i = 0; i < q.length; i += 2) if (q[i][1] > 1) g.ln([q[i][0] + 2, q[i][1] - 1.5], [q[i + 1][0] - 1, q[i + 1][1] - 1.5], 3, 'prop'); if (v.rail) { g.ln([62, 4], [62, 128], 6, 'gear'); g.ln([62, 128], [26, 118], 5, 'prop'); } } },
  sled: { under(v, g) { const x = v.x; g.ln([x - 8, 4], [x + 62, 4], 6, 'prop'); g.ln([x, 6], [x, 100], 5, 'gear'); g.ln([x + 48, 6], [x + 48, 100], 5, 'gear'); g.box([x + 10, 8], [x + 40, 34], 'prop'); }, over: (v, g) => g.ln([v.x, 60], [v.x, 100], 5, 'prop') },
  tramp: { under(v, g) { const y = Math.min(24, Math.min(g.J.anN[1], g.J.anF[1]) - 6); for (const x of [-56, 56]) g.ln([x, 2], [x * .95, 24], 5, 'gear'); g.path([[-56, 25], [-22, y], [22, y], [56, 25]], 'prop', 4); } },
  // jump rope from the front: P.q = turn in degrees, 0 = under the feet
  rope: { ...(() => { const arc = g => { const { J, P } = g, a = P.q * D, [l, r] = [J.wF, J.wN], y = (l[1] + r[1]) / 2, e = y - Math.cos(a) * 103, k = 34 + 16 * Math.abs(Math.sin(a)), f = y + (e - y) * 1.32; g.curve([l, [l[0] - k, f], [r[0] + k, f], r], 2.6, 'prop'); }, front = g => ((g.P.q % 360) + 360) % 360 > 180; return { under: (v, g) => { if (!front(g)) arc(g); }, over: (v, g) => { if (front(g)) arc(g); for (const [w, m] of [[g.J.wN, 1], [g.J.wF, -1]]) g.ln([w[0] - 4 * m, w[1]], [w[0] + 7 * m, w[1] + 1], 4.5, 'prop'); } }; })() },
  line: { under(v, g) { g.ln([v.x, 0], [v.x, v.y], 4.5, 'prop'); const k = 23, u = (g.P.g ?? 0) % k; for (let y = k - u; y < v.y; y += k) g.ln([v.x - 2, y - 2.5], [v.x + 2, y + 2.5], 1.6, 'gear'); } },
  battle: { under(v, g) { for (const [w, c, m] of [[g.J.wF, 'far', 1], [g.J.wN, 'prop', -1]]) { const a = m * Math.cos(g.P.q * D) * 20, e = [v.x, 5]; g.curve([w, [w[0] + 26, w[1] - 6 + a], [w[0] + 40, 22 + a], [w[0] + 62, 16 - a * .5], [w[0] + 84, 10 - a * .5], [e[0] - 30, 7 + a * .3], e], 5, c); } g.ln([v.x, 2], [v.x, 14], 8, 'gear'); } },
  hoop: { ...(() => { const at = g => [g.J.pel[0] + 7 * Math.cos(g.P.q * D), g.J.pel[1] + 10]; return { under: (v, g) => g.oval(at(g), 48, 11, 3.5, 'prop', Math.PI, 2 * Math.PI), over: (v, g) => g.oval(at(g), 48, 11, 3.5, 'prop', 0, Math.PI) }; })() },
  bag: { under(v, g) { const a = g.P.q ?? 0, top = [v.x, v.top ?? 206], b = go(top, 180 + a, 34), e = go(top, 180 + a, 128); g.ln([v.x - 30, top[1] + 3], [v.x + 30, top[1] + 3], 5, 'gear'); g.ln(top, b, 2, 'prop'); g.ln(go(b, 180 + a, 15), go(e, a, 0), 30, 'gear'); g.ln(go(b, 180 + a, 28), go(b, 180 + a, 29), 30, 'prop'); } },
  // resistance band between two points; round = drawn as a loop around both
  band: { ...(() => { const draw = (v, g) => { const a = spot(g, v.from), b = spot(g, v.to ?? 'hand'); if (v.via) g.path([a, spot(g, v.via), b], 'prop', 2.6); else g.ln(a, b, v.w ?? 3, 'prop'); if (v.fix) g.dot(a, 5, 'gear'); }; return { under(v, g) { for (const b of [v].flat()) if (!b.over) draw(b, g); }, over(v, g) { for (const b of [v].flat()) if (b.over) draw(b, g); } }; })() },
  post: { under: (v, g) => column(g, v.x, v.y ?? 180) },
  wheel: { over: (v, g) => { g.ring(g.J.wN, 11, 5, 'prop'); g.dot(g.J.wN, 3.5, 'prop'); } },
  pack: { mid: (v, g) => { const { J, P } = g, a = go(J.sho, P.t - 90, 16), b = go(mid(J.sho, J.pel, .78), P.t - 90, 17); g.ln(a, b, 21, 'prop'); g.ln(go(a, P.t, 4), go(b, P.t, 24), 4, 'gear'); } },
  water: { over: (v, g) => { const q = []; for (let x = v.x[0]; x <= v.x[1]; x += 4) q.push([x, v.y + Math.sin((x + (g.P.g ?? 0)) / 60 * 2 * Math.PI) * 2]); g.fade(.55, () => g.path([[v.x[0], 0], ...q, [v.x[1], 0]], 'floor', 0, true)); g.path(q, 'gear', 3); } },
  target: { under: (v, g) => { g.ln([v[0] - 3, v[1] - 9], [v[0] - 3, v[1] + 9], 5, 'prop'); } },
  mat: { under: (v, g) => g.ln([v[0], 1], [v[1], 1], 5, 'gear') },
};
