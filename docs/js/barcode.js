// Reads EAN-13, UPC-A, EAN-8 and UPC-E barcodes from camera frames.
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number)); // run widths, space first
const G = L.map(r => [...r].reverse());
const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const UPCE = ['GGGLLL', 'GGLGLL', 'GGLLGL', 'GGLLLG', 'GLGGLL', 'GLLGGL', 'GLLLGG', 'GLGLGL', 'GLGLLG', 'GLLGLG'];

export function checksumOk(code) {
  const d = [...code].map(Number), last = d.pop();
  return (10 - d.reverse().reduce((a, v, i) => a + v * (i % 2 ? 1 : 3), 0) % 10) % 10 === last;
}
// Blur makes bars look wider. The guard bars are one module wide, so they show by how much.
const spread = (runs, i, spots) => { let d = 0, l = 0, nd = 0, nl = 0; for (const [a, n] of spots) for (let k = a; k < a + n; k++) if (k % 2) { l += runs[i + k]; nl++; } else { d += runs[i + k]; nd++; } return (d / nd - l / nl) / 2; };
function digit(runs, i, at, sets, b) {
  const v = [0, 1, 2, 3].map(k => Math.max(.1, runs[i + at + k] + ((at + k) % 2 ? b : -b))), w = v[0] + v[1] + v[2] + v[3]; let best = null, second = 9;
  for (const [name, T] of sets) for (let d = 0; d < 10; d++) {
    let e = 0; for (let k = 0; k < 4; k++) e += Math.abs(v[k] * 7 / w - T[d][k]);
    if (!best || e < best.e) { second = best?.e ?? 9; best = { e, d, name }; } else if (e < second) second = e;
  }
  return best.e < 1.6 && second - best.e > .12 ? best : null;
}
const even = (runs, i, at, n, m, b) => { for (let k = at; k < at + n; k++) if (Math.abs(runs[i + k] + (k % 2 ? b : -b) - m) > m * .6) return false; return Math.abs(b) < m * .7; };
const total = (runs, a, n) => { let s = 0; for (let i = 0; i < n; i++) s += runs[a + i]; return s; };

function read(runs, i) {
  const has = n => i + n <= runs.length;
  if (has(59)) { // EAN-13 / UPC-A: 95 modules in 59 bars and spaces
    const m = total(runs, i, 59) / 95, b = spread(runs, i, [[0, 3], [27, 5], [56, 3]]);
    if (even(runs, i, 0, 3, m, b) && even(runs, i, 27, 5, m, b) && even(runs, i, 56, 3, m, b)) {
      let s = '', par = ''; const both = [['L', L], ['G', G]], right = [['R', L]];
      for (let k = 0; k < 12; k++) { const d = digit(runs, i, (k < 6 ? 3 : 8) + k * 4, k < 6 ? both : right, b); if (!d) { s = ''; break; } s += d.d; if (k < 6) par += d.name; }
      const f = FIRST.indexOf(par); if (s && f >= 0 && checksumOk(f + s)) return f + s;
    }
  }
  if (has(43)) { // EAN-8
    const m = total(runs, i, 43) / 67, b = spread(runs, i, [[0, 3], [19, 5], [40, 3]]);
    if (even(runs, i, 0, 3, m, b) && even(runs, i, 19, 5, m, b) && even(runs, i, 40, 3, m, b)) {
      let s = ''; for (let k = 0; k < 8; k++) { const d = digit(runs, i, (k < 4 ? 3 : 8) + k * 4, [['L', L]], b); if (!d) { s = ''; break; } s += d.d; }
      if (s && checksumOk(s)) return s;
    }
  }
  if (has(33) && (i + 33 === runs.length || runs[i + 33] > runs[i] * 5)) { // UPC-E, only with a clear margin after it
    const m = total(runs, i, 33) / 51, v = spread(runs, i, [[0, 3], [27, 6]]);
    if (even(runs, i, 0, 3, m, v) && even(runs, i, 27, 6, m, v)) {
      let s = '', par = ''; for (let k = 0; k < 6; k++) { const d = digit(runs, i, 3 + k * 4, [['L', L], ['G', G]], v); if (!d) { s = ''; break; } s += d.d; par += d.name; }
      const c = UPCE.indexOf(par);
      if (s && c >= 0) { const [a, b, x, d, e, z] = s, body = z < 3 ? a + b + z + '0000' + x + d + e : z === '3' ? a + b + x + '00000' + d + e : z === '4' ? a + b + x + d + '00000' + e : a + b + x + d + e + '0000' + z, full = '00' + body + c; if (checksumOk(full)) return full; }
    }
  }
  return '';
}
/** Sub-pixel edges, using the local midpoint as the threshold. */
function edgesOf(lum, r) {
  const n = lum.length, thr = new Float32Array(n), flat = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let lo = 255, hi = 0; for (let k = Math.max(0, i - r), e = Math.min(n, i + r + 1); k < e; k++) { const v = lum[k]; if (v < lo) lo = v; if (v > hi) hi = v; } thr[i] = (lo + hi) / 2; flat[i] = hi - lo < 34 ? 1 : 0; }
  const edges = []; let dark = !flat[0] && lum[0] < thr[0]; const startsDark = dark;
  for (let i = 1; i < n; i++) {
    if (flat[i]) continue;
    const now = dark ? lum[i] < thr[i] + 5 : lum[i] < thr[i] - 5;
    if (now !== dark) { const a = lum[i - 1] - thr[i - 1], b = lum[i] - thr[i]; edges.push(i - 1 + (a * b < 0 ? a / (a - b) : .5)); dark = now; }
  }
  return [edges, startsDark];
}
/** Product code in one row of brightness values, or ''. */
export function decodeLine(lum) {
  const n = lum.length, soft = new Float32Array(n), sharp = new Float32Array(n);
  for (let i = 0; i < n; i++) soft[i] = (lum[Math.max(0, i - 1)] + 2 * lum[i] + lum[Math.min(n - 1, i + 1)]) / 4;
  const w = Math.max(2, Math.round(n / 300)); // a sharpened copy rescues out-of-focus shots
  for (let i = 0; i < n; i++) sharp[i] = Math.min(255, Math.max(0, soft[i] * 2.6 - .8 * (soft[Math.max(0, i - w)] + soft[Math.min(n - 1, i + w)])));
  for (const row of [lum, sharp, soft]) for (const r of [n >> 5, n >> 6]) {
    const [edges, startsDark] = edgesOf(row, Math.max(6, r)); if (edges.length < 34) continue;
    const runs = edges.slice(1).map((e, k) => e - edges[k]), first = startsDark ? 1 : 0; // runs[k] is dark when k % 2 === first
    for (let i = first; i + 33 <= runs.length; i += 2) { const c = read(runs, i); if (c) return c; }
    const back = [...runs].reverse(), fd = (runs.length - 1 - first) % 2;
    for (let i = fd; i + 33 <= back.length; i += 2) { const c = read(back, i); if (c) return c; }
  }
  return '';
}
/** Tries several lines across an image, both ways up. */
export function decodeImage({ data, width: w, height: h }) {
  const g = (x, y) => { const i = (y * w + x) * 4; return data[i] * .3 + data[i + 1] * .59 + data[i + 2] * .11; };
  for (const [len, other, at] of [[w, h, (k, o) => g(k, o)], [h, w, (k, o) => g(o, k)]]) for (let s = 0; s < 15; s++) {
    const o = Math.round(other * (.5 + (s % 2 ? -1 : 1) * Math.ceil(s / 2) * .055)), line = new Float32Array(len);
    for (let k = 0; k < len; k++) line[k] = (at(k, Math.max(0, o - 1)) + at(k, o) + at(k, Math.min(other - 1, o + 1))) / 3;
    const c = decodeLine(line); if (c) return c;
  }
  return '';
}
export const cleanCode = c => c.length === 13 && c[0] === '0' ? c.slice(1) : c;

/** Scans until the same code is seen twice. Returns a stop function. */
export async function scan(video, found) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  video.srcObject = stream; video.muted = true; video.setAttribute('playsinline', ''); await video.play();
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true }), native = 'BarcodeDetector' in globalThis ? new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }) : null;
  let on = true, last = '';
  const stop = () => { on = false; stream.getTracks().forEach(t => t.stop()); };
  (async () => {
    while (on) {
      await new Promise(r => setTimeout(r, 90)); if (!on || !video.videoWidth || document.hidden) continue;
      const vw = video.videoWidth, vh = video.videoHeight, cw = vw * .84, ch = Math.min(vh * .6, cw * .6);
      cv.width = Math.min(1100, cw); cv.height = Math.round(cv.width * ch / cw); cx.drawImage(video, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, cv.width, cv.height);
      let c = decodeImage(cx.getImageData(0, 0, cv.width, cv.height));
      if (!c && native) c = (await native.detect(cv).catch(() => []))[0]?.rawValue ?? '';
      if (c && cleanCode(c) === last) { stop(); found(last); return; }
      if (c) last = cleanCode(c);
    }
  })();
  return stop;
}
