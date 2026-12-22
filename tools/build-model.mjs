// Turns Google's food classifier (.tflite, float32, 21 MB) into docs/model/food.bin (int8 weights, ~5 MB).
//   node tools/build-model.mjs <model.tflite>
// Source: kaggle.com/models/google/aiy  (vision-classifier-food-v1, Apache 2.0)
// Format: uint32 header length, JSON header, then raw data. Weights are int8 with one scale per output channel.
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from './tflite.mjs';

const m = parse(process.argv[2]);
const f32 = t => { const b = m.tensors[t].buf; return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const chunks = []; let off = 0;
const put = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const at = off; chunks.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return at; };
const layers = [];
for (const o of m.ops) {
  if (o.code !== 3 && o.code !== 4) continue;
  const dw = o.code === 4, sh = m.tensors[o.in[1]].shape, w = f32(o.in[1]), b = f32(o.in[2]);
  const n = b.length, per = w.length / n, q = new Int8Array(w.length), scale = new Float32Array(n);
  // tflite order: conv = [out, h, w, in], depthwise = [1, h, w, out]. Stored here as [out][h·w·in].
  for (let c = 0; c < n; c++) {
    const at = i => dw ? w[i * n + c] : w[c * per + i];
    let mx = 1e-9; for (let i = 0; i < per; i++) mx = Math.max(mx, Math.abs(at(i)));
    scale[c] = mx / 127;
    for (let i = 0; i < per; i++) q[c * per + i] = Math.round(at(i) / scale[c]);
  }
  layers.push({ dw, k: sh[1], stride: m.I(o.opt, 1, 1), relu6: m.i8(o.opt, dw ? 4 : 3) === 3, cin: dw ? n : sh[3], cout: n, w: put(q), s: put(scale), b: put(b) });
}
const head = Buffer.from(JSON.stringify({ size: 192, layers }));
const pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32);
const len = Buffer.alloc(4); len.writeUInt32LE(head.length + pad.length);
const out = join(dirname(fileURLToPath(import.meta.url)), '../docs/model/food.bin');
fs.writeFileSync(out, Buffer.concat([len, head, pad, ...chunks]));
console.log(`${layers.length} layers → ${(fs.statSync(out).size / 1e6).toFixed(2)} MB`);
