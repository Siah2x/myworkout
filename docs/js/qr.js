// Makes QR codes (ISO/IEC 18004). The tables here are also used by qr-read.js.

// Error correction words per block and number of blocks, by level and version (index 0 = version 1).
const list = s => s.split(' ').map(Number);
const EC = {
  L: list('7 10 15 20 26 18 20 24 30 18 20 24 26 30 22 24 28 30 28 28 28 28 30 30 26 28 30 30 30 30 30 30 30 30 30 30 30 30 30 30'),
  M: list('10 16 26 18 24 16 18 22 22 26 30 22 22 24 24 28 28 26 26 26 26 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28'),
  Q: list('13 22 18 26 18 24 18 22 20 24 28 26 24 20 30 24 28 28 26 30 28 30 30 30 30 28 30 30 30 30 30 30 30 30 30 30 30 30 30 30'),
  H: list('17 28 22 16 22 28 26 26 24 28 24 28 22 24 24 30 28 28 26 28 30 24 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30'),
};
const BLOCKS = {
  L: list('1 1 1 1 1 2 2 2 2 4 4 4 4 4 6 6 6 6 7 8 8 9 9 10 12 12 12 13 14 15 16 17 18 19 19 20 21 22 24 25'),
  M: list('1 1 1 2 2 4 4 4 5 5 5 8 9 9 10 10 11 13 14 16 17 17 18 20 21 23 25 26 28 29 31 33 35 37 38 40 43 45 47 49'),
  Q: list('1 1 2 2 4 4 6 6 8 8 8 10 12 16 12 17 16 18 21 20 23 23 25 27 29 34 34 35 38 40 43 45 48 51 53 56 59 62 65 68'),
  H: list('1 1 2 4 4 4 5 6 8 8 11 11 16 16 18 16 19 21 25 25 25 34 30 32 35 37 40 42 45 48 51 54 57 60 63 66 70 74 77 81'),
};
export const LEVELS = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' }; // by the two bits in the format information
const levelBits = { L: 1, M: 0, Q: 3, H: 2 };
export const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
/** Length of the character count for a mode (1 numeric, 2 letters and digits, 4 bytes) at a version. */
export const countBits = (mode, v) => ({ 1: [10, 12, 14], 2: [9, 11, 13], 4: [8, 16, 16] })[mode][v < 10 ? 0 : v < 27 ? 1 : 2];

/** Where the small alignment squares are centred, along one side. */
export function alignAt(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, last = v * 4 + 10, step = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
  return [6, ...Array.from({ length: n - 1 }, (_, i) => last - (n - 2 - i) * step)];
}
/** Marks the squares that don't hold data: finders, timing lines, alignment, format and version. */
export function reserved(v) {
  const n = v * 4 + 17, m = new Uint8Array(n * n), box = (x, y, w, h) => { for (let j = y; j < y + h; j++) m.fill(1, j * n + x, j * n + x + w); };
  box(0, 0, 9, 9); box(n - 8, 0, 8, 9); box(0, n - 8, 9, 8); box(6, 0, 1, n); box(0, 6, n, 1);
  const a = alignAt(v), e = a.length - 1;
  a.forEach((y, j) => a.forEach((x, i) => { if (!(i === 0 && j === 0 || i === 0 && j === e || i === e && j === 0)) box(x - 2, y - 2, 5, 5); }));
  if (v > 6) { box(n - 11, 0, 3, 6); box(0, n - 11, 6, 3); }
  return m;
}
/** Visits the data squares in reading order. */
export function eachData(v, visit) {
  const n = v * 4 + 17, skip = reserved(v); let up = true;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) { const y = up ? n - 1 - k : k; for (const x of [right, right - 1]) if (!skip[y * n + x]) visit(x, y); }
    up = !up;
  }
}
const words = v => { let c = 0; for (const s of reserved(v)) c += !s; return c >> 3; };
const TOTAL = [];
/** How the words of a code are split up: { n, short, ec, long } = blocks, data words in the short ones, correction words, and how many blocks have one more. */
export function layout(v, level) {
  const all = TOTAL[v] ??= words(v), n = BLOCKS[level][v - 1], ec = EC[level][v - 1], data = all - n * ec;
  return { n, ec, data, short: Math.floor(data / n), long: data % n };
}
export const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + (y >> 1)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
const bch = (v, bits, poly) => { let r = v << bits; for (let i = 31 - Math.clz32(r); i >= bits; i--) if (r >> i & 1) r ^= poly << i - bits; return v << bits | r; };
export const formatWord = (level, mask) => bch(level << 3 | mask, 10, 0x537) ^ 0x5412;
export const versionWord = v => bch(v, 12, 0x1f25);
/** The two places each format bit is written, highest bit first. */
export const formatSpots = n => Array.from({ length: 15 }, (_, i) => [
  i < 6 ? [i, 8] : i === 6 ? [7, 8] : i === 7 ? [8, 8] : i === 8 ? [8, 7] : [8, 14 - i],
  i < 7 ? [8, n - 1 - i] : [n - 15 + i, 8],
]);

// Arithmetic for the error correction, in the field with 256 elements
export const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
export const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function correction(data, ec) {
  let g = [1]; for (let i = 0; i < ec; i++) { const next = [...g, 0]; g.forEach((c, k) => { next[k + 1] ^= mul(c, EXP[i]); }); g = next; }
  const r = new Uint8Array(ec);
  for (const d of data) { const f = d ^ r[0]; r.copyWithin(0, 1); r[ec - 1] = 0; if (f) for (let k = 0; k < ec; k++) r[k] ^= mul(g[k + 1], f); }
  return r;
}

/** Splits text so that a long run at the end that fits the shorter alphabet is stored that way. */
function parts(text) {
  const tail = text.match(/[0-9A-Z $%*+\-./:]*$/)[0];
  if (tail.length < 16) return [[4, new TextEncoder().encode(text)]];
  const head = text.slice(0, text.length - tail.length);
  return [...(head ? [[4, new TextEncoder().encode(head)]] : []), [2, tail]];
}
const size = (list, v) => list.reduce((a, [mode, d]) => a + 4 + countBits(mode, v) + (mode === 4 ? d.length * 8 : Math.floor(d.length / 2) * 11 + d.length % 2 * 6), 0);

/** The smallest code for a text, or null if it needs more than max versions. Returns { n, dark(x, y), v, level }. */
export function makeQR(text, { level = 'M', max = 40 } = {}) {
  const list = parts(text); let v = 1;
  while (v <= max && size(list, v) > layout(v, level).data * 8) v++;
  if (v > max) return null;
  const { n: blocks, ec, data, short, long } = layout(v, level), n = v * 4 + 17, bits = [], put = (x, len) => { for (let i = len - 1; i >= 0; i--) bits.push(x >> i & 1); };
  for (const [mode, d] of list) {
    put(mode, 4); put(d.length, countBits(mode, v));
    if (mode === 4) for (const b of d) put(b, 8);
    else for (let i = 0; i < d.length; i += 2) if (i + 1 < d.length) put(ALNUM.indexOf(d[i]) * 45 + ALNUM.indexOf(d[i + 1]), 11); else put(ALNUM.indexOf(d[i]), 6);
  }
  put(0, Math.min(4, data * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const bytes = []; for (let i = 0; i < bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0));
  for (let i = 0; bytes.length < data; i++) bytes.push(i % 2 ? 0x11 : 0xec);
  const D = [], C = []; for (let k = 0, at = 0; k < blocks; k++) { const len = short + (k >= blocks - long ? 1 : 0); D.push(bytes.slice(at, at + len)); at += len; C.push(correction(D[k], ec)); }
  const out = []; for (let i = 0; i <= short; i++) for (const b of D) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < ec; i++) for (const b of C) out.push(b[i]);

  const base = new Uint8Array(n * n), set = (x, y, on) => { base[y * n + x] = on ? 1 : 0; };
  for (let i = 8; i < n - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 2);
  const a = alignAt(v), e = a.length - 1;
  a.forEach((cy, j) => a.forEach((cx, i) => { if (!(i === 0 && j === 0 || i === 0 && j === e || i === e && j === 0)) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
  set(8, n - 8, true);
  if (v > 6) { const w = versionWord(v); for (let i = 0; i < 18; i++) { const x = n - 11 + i % 3, y = Math.floor(i / 3); set(x, y, w >> i & 1); set(y, x, w >> i & 1); } }

  const spots = formatSpots(n); let best = null;
  MASKS.forEach((mask, k) => {
    const m = base.slice(); let i = 0;
    eachData(v, (x, y) => { m[y * n + x] = ((out[i >> 3] ?? 0) >> 7 - i % 8 & 1) ^ (mask(x, y) === 0 ? 1 : 0); i++; });
    const w = formatWord(levelBits[level], k); spots.forEach((two, b) => two.forEach(([x, y]) => { m[y * n + x] = w >> 14 - b & 1; }));
    const cost = penalty(m, n); if (!best || cost < best.cost) best = { cost, m };
  });
  return { n, v, level, dark: (x, y) => best.m[y * n + x] === 1 };
}
/** How hard a pattern is to read, by the standard's rules. */
function penalty(m, n) {
  let p = 0, dark = 0;
  for (const at of [(i, j) => m[i * n + j], (i, j) => m[j * n + i]]) for (let i = 0; i < n; i++) {
    let run = 0, last = -1, seen = 0; // seen holds the last 11 squares
    for (let j = 0; j < n; j++) {
      const b = at(i, j); if (b === last) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { run = 1; last = b; }
      seen = (seen << 1 | b) & 0x7ff; if (j >= 10 && (seen === 0x5d0 || seen === 0x05d)) p += 40;
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const b = m[y * n + x]; dark += b; if (x && y && b === m[y * n + x - 1] && b === m[(y - 1) * n + x] && b === m[(y - 1) * n + x - 1]) p += 3; }
  return p + Math.floor(Math.abs(dark * 20 / (n * n) - 10)) * 10;
}
