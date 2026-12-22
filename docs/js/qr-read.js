// Reads QR codes from camera frames and photos: find the three corner squares, straighten the grid, sample it, correct errors.
import { decodeImage } from './barcode.js';
import { ALNUM, EXP, LOG, LEVELS, MASKS, mul, alignAt, countBits, eachData, formatSpots, formatWord, layout } from './qr.js';

// the picture
function grayOf({ data, width: w, height: h }) { const g = new Uint8Array(w * h); for (let i = 0, k = 0; i < g.length; i++, k += 4) g[i] = data[k] * 77 + data[k + 1] * 150 + data[k + 2] * 29 >> 8; return { g, w, h }; }
/** Half the size, averaging four pixels. This also smooths out noise and screen patterns. */
function halve({ g, w, h }) {
  const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0, a = y * 2 * w; x < W; x++, i++, a += 2) o[i] = g[a] + g[a + 1] + g[a + w] + g[a + w + 1] + 2 >> 2;
  return { g: o, w: W, h: H };
}
/** 1 where a pixel is darker than its surroundings. */
function darker({ g, w, h }, r) {
  const sum = new Uint32Array((w + 1) * (h + 1)), out = new Uint8Array(w * h), W = w + 1;
  for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += g[y * w + x]; sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row; }
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - r) * W, y1 = Math.min(h, y + r + 1), b = y1 * W, rows = y1 - a / W;
    for (let x = 0; x < w; x++) { const l = Math.max(0, x - r), m = Math.min(w, x + r + 1); out[y * w + x] = g[y * w + x] * rows * (m - l) < (sum[b + m] - sum[b + l] - sum[a + m] + sum[a + l]) * .95 ? 1 : 0; }
  }
  return out;
}

// corner squares: dark, light, dark, light, dark in the proportions 1 1 3 1 1, along any line through the middle
/** Size of one square if five runs fit, or 0. Blur makes dark runs wider or narrower by the same amount, so that is worked out too. */
function fits(a, b, c, d, e) {
  const m = (a + 2 * (b + c + d) + e) / 12; if (m < .9) return 0;
  const s = (a + c + e - 5 * m) / 3, t = m * .5 + .6;
  return Math.abs(s) < m * .7 && Math.abs(a - m - s) < t && Math.abs(e - m - s) < t && Math.abs(c - 3 * m - s) < t * 1.5 && Math.abs(b - m + s) < t && Math.abs(d - m + s) < t ? m : 0;
}
/** Measures the runs either side of a point, along a row (step 1) or a column (step w). Returns the middle and the size. */
function across(b, at, step, left, right) {
  const run = (from, dir, room, on) => { let n = 0; while (n < room && b[from + dir * step * n] === on) n++; return n; };
  const half = (dir, room) => { const o = []; let p = at + (dir > 0 ? step : 0); for (const on of [1, 0, 1]) { const n = run(p, dir, room, on); o.push(n); p += dir * step * n; room -= n; } return o; };
  const [c1, b1, a1] = half(-1, left + 1), [c2, d1, e1] = half(1, right); if (!a1 || !e1) return null;
  const m = fits(a1, b1, c1 + c2, d1, e1); return m ? { off: (c2 - c1 + 1) / 2, m } : null;
}
function corners(b, w, h) {
  const out = [], seen = (x, y, m) => {
    for (const c of out) if (Math.abs(c.x - x) < c.m * 1.5 && Math.abs(c.y - y) < c.m * 1.5) { const n = c.n + 1; c.x += (x - c.x) / n; c.y += (y - c.y) / n; c.m += (m - c.m) / n; c.n = n; return; }
    out.push({ x, y, m, n: 1 });
  };
  for (let y = 1; y < h; y += h > 500 ? 2 : 1) {
    let r0 = 0, r1 = 0, r2 = 0, r3 = 0, x = 0, on = 0; const row = y * w;
    while (x < w) {
      const s = x; while (x < w && b[row + x] === on) x++;
      const r4 = x - s;
      if (on && r0 && fits(r0, r1, r2, r3, r4)) {
        const cx = Math.round(s - r3 - r2 / 2), v = across(b, row + cx, w, y, h - 1 - y);
        if (v) { const cy = Math.round(y + v.off), z = across(b, cy * w + cx, 1, cx, w - 1 - cx); if (z && z.m < v.m * 2.2 && v.m < z.m * 2.2) seen(cx + z.off, y + v.off, (z.m + v.m) / 2); }
      }
      r0 = r1; r1 = r2; r2 = r3; r3 = r4; on ^= 1;
    }
  }
  return out;
}
/** Sets of three that could be the corners of one code, likeliest first, as [top left, top right, bottom left]. */
function triples(all) {
  const c = all.sort((a, b) => b.n - a.n).slice(0, 12), out = [], d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) for (let k = j + 1; k < c.length; k++) {
    const three = [c[i], c[j], c[k]], far = [d2(c[j], c[k]), d2(c[i], c[k]), d2(c[i], c[j])], at = far.indexOf(Math.max(...far)), [p, q] = three.filter((_, z) => z !== at), o = three[at];
    const l1 = d2(o, p), l2 = d2(o, q), big = Math.max(...three.map(z => z.m)), small = Math.min(...three.map(z => z.m));
    const bent = Math.abs(far[at] - l1 - l2) / far[at], uneven = 1 - Math.sqrt(Math.min(l1, l2) / Math.max(l1, l2)), odd = 1 - small / big;
    if (bent > .6 || uneven > .5 || odd > .6 || Math.min(l1, l2) < (small * 9) ** 2) continue;
    out.push({ cost: bent + uneven + odd - Math.min(...three.map(z => z.n)) * .01, c: (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x) > 0 ? [o, p, q] : [o, q, p] });
  }
  return out.sort((a, b) => a.cost - b.cost).slice(0, 5).map(z => z.c);
}

// the grid
/** The perspective that takes grid points to picture points: [[u, v, x, y], ...], four or more, least squares. */
function warp(pts) {
  const A = Array.from({ length: 8 }, () => new Float64Array(9)), add = r => { for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) A[i][j] += r[i] * r[j]; };
  for (const [u, v, x, y] of pts) { add([u, v, 1, 0, 0, 0, -u * x, -v * x, x]); add([0, 0, 0, u, v, 1, -u * y, -v * y, y]); }
  for (let i = 0; i < 8; i++) {
    let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-12) return null;
    for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let k = i; k < 9; k++) A[r][k] -= f * A[i][k]; }
  }
  const [a, b, c, d, e, f, g, h] = A.map((r, i) => r[8] / r[i]);
  return (u, v) => { const z = g * u + h * v + 1; return [(a * u + b * v + c) / z, (d * u + e * v + f) / z]; };
}
/** Brightness between pixels, or -1 outside the picture. */
function light({ g, w, h }, x, y) {
  x -= .5; y -= .5; const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i > w - 2 || j > h - 2) return -1;
  const fx = x - i, fy = y - j, k = j * w + i; return (g[k] * (1 - fx) + g[k + 1] * fx) * (1 - fy) + (g[k + w] * (1 - fx) + g[k + w + 1] * fx) * fy;
}
const RING = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) RING.push([x, y, Math.max(Math.abs(x), Math.abs(y)) === 1 ? 1 / 8 : -1 / 17]);
/** Looks for an alignment square near a grid point. Returns [x, y, contrast]. */
function ringNear(im, to, u, v, reach) {
  const at = (a, b) => { let s = 0; for (const [x, y, k] of RING) { const l = light(im, ...to(a + x, b + y)); if (l < 0) return -1; s += l * k; } return s; };
  let best = [u, v, -1];
  for (let step = .5, r = reach; step > .1; r = step, step /= 2) { const [a, b] = best; for (let y = -r; y <= r; y += step) for (let x = -r; x <= r; x += step) { const s = at(a + x, b + y); if (s > best[2]) best = [a + x, b + y, s]; } }
  return [...to(best[0], best[1]), best[2]];
}
/** A first guess at the grid of n squares from the three corners. p and q say how much further away the right and bottom corners are. */
function tilt([a, b, c], n, p, q) {
  const k = n - 7, bx = p * b.x - a.x, by = p * b.y - a.y, cx = q * c.x - a.x, cy = q * c.y - a.y;
  return (u, v) => { u = (u - 3.5) / k; v = (v - 3.5) / k; const z = 1 + (p - 1) * u + (q - 1) * v; return [(a.x + bx * u + cx * v) / z, (a.y + by * u + cy * v) / z]; };
}
/** How well a dotted line between two corners matches: the top one, or the left one with side. */
function dotted(im, to, n, side) {
  let s = 0, k = 0; for (let i = 8; i < n - 8; i++) { const l = light(im, ...(side ? to(6.5, i + .5) : to(i + .5, 6.5))); if (l >= 0) { s += i % 2 ? l : -l; k++; } }
  return k ? s / k : -255;
}
const TILTS = Array.from({ length: 61 }, (_, i) => 1.017 ** (i - 30));
/** Finds the tilt that makes both dotted lines match. */
function level(im, three, n) {
  let p = 1, q = 1, top = 0, side = 0;
  for (let pass = 0; pass < 2; pass++) {
    top = -999; let was = p; for (const t of TILTS) { const f = dotted(im, tilt(three, n, t, q), n, false) - Math.abs(Math.log(t)) * 4; if (f > top) { top = f; p = t; } }
    side = -999; for (const t of TILTS) { const f = dotted(im, tilt(three, n, p, t), n, true) - Math.abs(Math.log(t)) * 4; if (f > side) { side = f; q = t; } }
    if (pass === 0 && was === p && q === 1) break;
  }
  return { to: tilt(three, n, p, q), fit: top + side };
}
function sample(im, to, n) {
  const G = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, k = 0; for (const [a, b] of [[.5, .5], [.3, .3], [.7, .3], [.3, .7], [.7, .7]]) { const l = light(im, ...to(x + a, y + b)); if (l >= 0) { s += l; k++; } } G[y * n + x] = k ? s / k : 255; }
  return G;
}
/** Dark or light for each square, compared with the ones up to 4 away. sharp undoes some blur. */
function decide(G, n, sharp) {
  const S = new Float32Array(n * n), sum = new Float32Array(n * n), lo = new Float32Array(n * n), hi = new Float32Array(n * n), out = new Uint8Array(n * n), last = n - 1;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) S[i] = G[i] * (1 + sharp) - sharp * (G[x ? i - 1 : i] + G[x < last ? i + 1 : i] + G[y ? i - n : i] + G[y < last ? i + n : i]) / 4;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { let s = 0, l = 1e9, h = -1e9; const e = Math.min(last, x + 4); for (let k = Math.max(0, x - 4); k <= e; k++) { const v = S[y * n + k]; s += v; if (v < l) l = v; if (v > h) h = v; } sum[i] = s / (e - Math.max(0, x - 4) + 1); lo[i] = l; hi[i] = h; }
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { let s = 0, l = 1e9, h = -1e9; const a = Math.max(0, y - 4), e = Math.min(last, y + 4); for (let k = a; k <= e; k++) { const j = k * n + x; s += sum[j]; if (lo[j] < l) l = lo[j]; if (hi[j] > h) h = hi[j]; } out[i] = S[i] < (s / (e - a + 1) + (l + h) / 2) / 2 ? 1 : 0; }
  return out;
}

// the contents
/** Fixes wrong words in a block, in place. False if there are too many. */
function fix(b, ec) {
  const S = Array.from({ length: ec }, (_, i) => b.reduce((a, x) => mul(a, EXP[i]) ^ x, 0)); if (!S.some(Boolean)) return true;
  let C = [1], B = [1], L = 0, m = 1, last = 1;
  for (let n = 0; n < ec; n++) {
    let d = S[n]; for (let i = 1; i <= L; i++) d ^= mul(C[i] ?? 0, S[n - i]);
    if (!d) { m++; continue; }
    const k = mul(d, EXP[255 - LOG[last]]), T = C.slice(); while (C.length < B.length + m) C.push(0); B.forEach((x, i) => { C[i + m] ^= mul(k, x); });
    if (2 * L <= n) { L = n + 1 - L; B = T; last = d; m = 1; } else m++;
  }
  if (L > ec >> 1) return false;
  const O = Array.from({ length: ec }, (_, i) => C.slice(0, i + 1).reduce((a, x, k) => a ^ mul(x, S[i - k]), 0)), val = (p, x) => p.reduceRight((a, c) => mul(a, x) ^ c, 0); let found = 0;
  for (let i = 0; i < b.length; i++) {
    const inv = EXP[(255 - i) % 255]; if (val(C, inv)) continue;
    const slope = val(C.map((c, k) => k % 2 ? c : 0).slice(1), inv); if (!slope) return false;
    b[b.length - 1 - i] ^= mul(EXP[i], mul(val(O, inv), EXP[255 - LOG[slope]])); found++;
  }
  return found === L;
}
const ones = x => { let n = 0; for (; x; x &= x - 1) n++; return n; };
function contents(m, n) {
  const v = (n - 17) / 4, spots = formatSpots(n); let best = null;
  for (const way of [0, 1]) { const got = spots.reduce((a, s) => a << 1 | m[s[way][1] * n + s[way][0]], 0); for (let l = 0; l < 4; l++) for (let k = 0; k < 8; k++) { const off = ones(got ^ formatWord(l, k)); if (!best || off < best.off) best = { off, l, k }; } }
  if (best.off > 3) return null;
  const { n: blocks, ec, short, long } = layout(v, LEVELS[best.l]), mask = MASKS[best.k], raw = []; let byte = 0, c = 0;
  eachData(v, (x, y) => { byte = byte << 1 | m[y * n + x] ^ (mask(x, y) === 0 ? 1 : 0); if (++c % 8 === 0) { raw.push(byte); byte = 0; } });
  const D = Array.from({ length: blocks }, () => []); let at = 0;
  for (let i = 0; i <= short; i++) for (let k = 0; k < blocks; k++) if (i < short || k >= blocks - long) D[k].push(raw[at++]);
  for (let i = 0; i < ec; i++) for (const b of D) b.push(raw[at++]);
  if (!D.every(b => fix(b, ec))) return null;
  return words(D.flatMap(b => b.slice(0, -ec)), v);
}
function words(d, v) {
  let at = 0, out = ''; const end = d.length * 8, take = n => { let r = 0; for (; n > 0; n--, at++) r = r << 1 | (at < end ? d[at >> 3] >> 7 - at % 8 & 1 : 0); return r; };
  while (end - at >= 4) {
    const mode = take(4); if (!mode) break;
    if (mode === 7) { const b = take(8); take(b < 128 ? 0 : b < 192 ? 8 : 16); continue; } // which alphabet; everything is read as UTF-8
    if (mode === 5) continue; if (mode === 9) { take(8); continue; } if (mode === 3) { take(16); continue; }
    if (![1, 2, 4].includes(mode)) return out || null;
    let n = take(countBits(mode, v)); if (n * [0, 3, 5, 0, 8][mode] > end - at) return null;
    if (mode === 4) out += new TextDecoder().decode(Uint8Array.from({ length: n }, () => take(8)));
    else if (mode === 2) { for (; n > 1; n -= 2) { const x = take(11); out += (ALNUM[Math.floor(x / 45)] ?? '') + ALNUM[x % 45]; } if (n) out += ALNUM[take(6)] ?? ''; }
    else for (; n > 0; n -= 3) { const k = Math.min(3, n); out += String(take([0, 4, 7, 10][k])).padStart(k, '0'); }
  }
  return out;
}

/** Size of a square, measured from a corner towards another one. */
function along(b, w, h, p, q) {
  const len = Math.hypot(q.x - p.x, q.y - p.y), dx = (q.x - p.x) / len / 2, dy = (q.y - p.y) / len / 2;
  const half = dir => { const o = [0, 0, 0]; let at = 0, on = 1; for (let i = dir > 0 ? 0 : 1; i < len * 2; i++) { const x = Math.floor(p.x + dx * dir * i), y = Math.floor(p.y + dy * dir * i); if (x < 0 || y < 0 || x >= w || y >= h) break; if (b[y * w + x] !== on) { on ^= 1; if (++at > 2) break; } o[at]++; } return o; };
  const [c1, b1, a1] = half(-1), [c2, d1, e1] = half(1), m = fits(a1 / 2, b1 / 2, (c1 + c2) / 2, d1 / 2, e1 / 2); return m || null;
}
function tryThree(im, bits, corner) {
  const three = corner.map(c => ({ x: c.x + .5, y: c.y + .5, m: c.m })), [a, b, c] = three, far = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) * 2 / ((along(bits, im.w, im.h, p, q) ?? p.m) + (along(bits, im.w, im.h, q, p) ?? q.m));
  const guess = (far(a, b) + far(a, c)) / 2 + 7, near = Math.round((guess - 17) / 4), reach = 1 + Math.floor(near / 8), tries = [];
  for (let v = Math.max(1, near - reach); v <= Math.min(40, near + reach); v++) { const n = v * 4 + 17, { to, fit } = level(im, three, n); tries.push({ v, n, to, fit: fit - Math.abs(guess - n) }); }
  for (const { v, n, to } of tries.sort((x, y) => y.fit - x.fit).slice(0, 2)) {
    let grid = to;
    if (v > 1) {
      const [x, y, ok] = ringNear(im, to, n - 6.5, n - 6.5, 3 + n * .04), pts = [[3.5, 3.5, a.x, a.y], [n - 3.5, 3.5, b.x, b.y], [3.5, n - 3.5, c.x, c.y], [n - 6.5, n - 6.5, x, y]];
      if (ok > 4) grid = warp(pts) ?? to;
      if (ok > 4 && v > 6) { // more squares to line up with
        const s = alignAt(v), e = s.length - 1;
        s.forEach((q, j) => s.forEach((p, i) => { if (i === 0 && j === 0 || i === 0 && j === e || i === e && j === 0 || i === e && j === e) return; const [x2, y2, ok2] = ringNear(im, grid, p + .5, q + .5, 1.5); if (ok2 > ok * .5) pts.push([p + .5, q + .5, x2, y2]); }));
        grid = warp(pts) ?? grid;
      }
    }
    const G = sample(im, grid, n);
    for (const sharp of [.4, 0, 1.2]) { const t = contents(decide(G, n, sharp), n); if (t != null) return t; }
  }
  return null;
}
function look(im, r) {
  const b = darker(im, r);
  for (const t of triples(corners(b, im.w, im.h))) { const text = tryThree(im, b, t); if (text != null) return text; }
  return null;
}
/** The text in a QR code somewhere in an image, or null. Pass more to look harder, for photos. */
export function readQR(image, more = false) {
  let im = grayOf(image);
  for (let size = 0; size < (more ? 4 : 2) && Math.min(im.w, im.h) > 60; size++, im = halve(im)) {
    const side = Math.max(im.w, im.h); for (const k of more ? [10, 24, 5] : [size ? 20 : 10]) { const t = look(im, Math.max(8, Math.round(side / k / 2))); if (t != null) return t; }
  }
  return null;
}

/** Watches the camera and calls seen with { text } from a QR code or { product } from a barcode, until it returns true. Resolves with a stop function. */
export async function scanQR(video, seen) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  let on = true, frames = 0, last = ''; const stop = () => { on = false; stream.getTracks().forEach(t => t.stop()); };
  video.srcObject = stream; video.muted = true; video.setAttribute('playsinline', ''); try { await video.play(); } catch (e) { stop(); throw e; }
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true }), native = 'BarcodeDetector' in globalThis && (await BarcodeDetector.getSupportedFormats().catch(() => [])).includes('qr_code') ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
  (async () => {
    while (on) {
      await new Promise(r => setTimeout(r, 60)); if (!on || !video.videoWidth || document.hidden) continue;
      const vw = video.videoWidth, vh = video.videoHeight, side = Math.min(vw, vh); cv.width = cv.height = Math.min(1080, side); // the part that's shown
      cx.drawImage(video, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, cv.width, cv.width);
      const im = cx.getImageData(0, 0, cv.width, cv.width); let text = readQR(im), product = '';
      if (text == null && native) text = (await native.detect(cv).catch(() => []))[0]?.rawValue ?? null;
      if (text == null && frames++ % 4 === 3) { const c = decodeImage(im); product = c && c === last ? c : ''; last = c; } // twice, because one line of texture can look like a barcode
      if (on && (text != null || product) && seen({ text, product })) stop();
    }
  })();
  return stop;
}
