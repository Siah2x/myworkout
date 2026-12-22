// Tests barcode reading on degraded images, and food search.
globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.matchMedia = () => ({ matches: false });
const { decodeLine, checksumOk, cleanCode } = await import('../docs/js/barcode.js');
const { search, TABLE } = await import('../docs/js/foods.js');
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], R = L.map(s => [...s].map(c => 1 - c).join('')), G = R.map(s => [...s].reverse().join(''));
const F = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const ck = s => String((10 - [...s].map(Number).reverse().reduce((a, v, i) => a + v * (i % 2 ? 1 : 3), 0) % 10) % 10);
const ean13 = c => '101' + [...c.slice(1, 7)].map((d, i) => (F[c[0]][i] === 'L' ? L : G)[d]).join('') + '01010' + [...c.slice(7)].map(d => R[d]).join('') + '101';
const ean8 = c => '101' + [...c.slice(0, 4)].map(d => L[d]).join('') + '01010' + [...c.slice(4)].map(d => R[d]).join('') + '101';
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function line(bits, px, blur, noise, flip) {
  const n = Math.round((bits.length + 24) * px), hi = new Float32Array(n * 8), off = 12 + rnd();
  for (let i = 0; i < hi.length; i++) hi[i] = bits[Math.floor(i / 8 / px - off)] === '1' ? 35 : 205;
  const out = new Float32Array(n), w = Math.max(1, Math.round(blur * px * 8));
  for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let k = i * 8 - w; k < i * 8 + 8 + w; k++) if (hi[k] !== undefined) { a += hi[k]; c++; } out[i] = a / c * (.7 + .45 * i / n) + (rnd() - .5) * noise; }
  return flip ? out.reverse() : out;
}
let ok = 0, wrong = 0, all = 0; const by = {};
for (let k = 0; k < 600; k++) {
  const eight = k % 5 === 0, body = Array.from({ length: eight ? 7 : 12 }, () => Math.floor(rnd() * 10)).join(''), code = body + ck(body);
  const px = 2 + rnd() * 5, bl = rnd() * .5, no = rnd() * 24, got = decodeLine(line(eight ? ean8(code) : ean13(code), px, bl, no, k % 2)); all++; if (got === code) ok++; else if (got) wrong++;
  for (const key of [`${Math.floor(px)}px`, `blur ${(Math.floor(bl * 5) / 5).toFixed(1)}`, `noise ${Math.floor(no / 8) * 8}`, eight ? 'ean8' : 'ean13']) { const b = by[key] ??= [0, 0]; b[1]++; if (got === code) b[0]++; }
}
console.log(Object.entries(by).sort().map(([k, [a, b]]) => `${k}: ${Math.round(a / b * 100)}%`).join('  '));
console.log(`barcodes: ${ok}/${all} read on a single line, ${wrong} misread`);
let ghosts = 0; for (let k = 0; k < 4000; k++) { let v = 120; if (decodeLine(Float32Array.from({ length: 900 }, () => v = Math.max(0, Math.min(255, v + (rnd() - .5) * 90))))) ghosts++; }
console.log(`random texture: ${ghosts}/4000 false reads`, checksumOk('3017620422003'), cleanCode('0012345678905'));
for (const q of ['rice', 'fried rice', 'eggs', 'chicken', 'banana', 'coke', 'adobo', 'pancit canton', 'big mac', 'latte', 'yoghurt', 'potatoes', 'crepe', 'milk', 'bread', 'corned beef', 'beer', 'pho']) console.log(q.padEnd(14), '→', search(q, 4).map(f => f.name).join(' | ') || '(none)');
process.exitCode = ok / all > .9 && !wrong ? 0 : 1;
