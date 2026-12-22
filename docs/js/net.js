// Runs the MobileNet food model. Only has the layers that model uses.

export function loadNet(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const base = 4 + n;
  for (const l of head.layers) {
    const per = l.dw ? l.k * l.k : l.k * l.k * l.cin;
    const q = new Int8Array(buf, base + l.w, per * l.cout), s = new Float32Array(buf, base + l.s, l.cout);
    l.W = new Float32Array(per * l.cout);
    for (let c = 0, i = 0; c < l.cout; c++) for (let k = 0; k < per; k++, i++) l.W[i] = q[i] * s[c];
    l.B = new Float32Array(buf, base + l.b, l.cout);
  }
  return head;
}

const clip = (v, r) => !r ? v : v < 0 ? 0 : v > 6 ? 6 : v;
// "SAME" padding as TensorFlow does it.
const padOf = (inp, k, s) => Math.max(0, (Math.ceil(inp / s) - 1) * s + k - inp) >> 1;

function conv(l, x, h, w) {
  const { k, stride: s, cin, cout, W, B, relu6 } = l, H = Math.ceil(h / s), Wd = Math.ceil(w / s);
  const out = new Float32Array(H * Wd * cout), pt = padOf(h, k, s), pl = padOf(w, k, s);
  for (let y = 0, o = 0; y < H; y++) for (let z = 0; z < Wd; z++) for (let c = 0; c < cout; c++, o++) {
    let a = B[c], wi = c * k * k * cin;
    for (let i = 0; i < k; i++) {
      const yy = y * s - pt + i;
      if (yy < 0 || yy >= h) { wi += k * cin; continue; }
      for (let j = 0; j < k; j++) {
        const xx = z * s - pl + j;
        if (xx < 0 || xx >= w) { wi += cin; continue; }
        for (let p = (yy * w + xx) * cin, e = p + cin; p < e;) a += x[p++] * W[wi++];
      }
    }
    out[o] = clip(a, relu6);
  }
  return [out, H, Wd];
}

function depthwise(l, x, h, w) {
  const { k, stride: s, cout: C, W, B, relu6 } = l, H = Math.ceil(h / s), Wd = Math.ceil(w / s);
  const out = new Float32Array(H * Wd * C), pt = padOf(h, k, s), pl = padOf(w, k, s);
  for (let y = 0; y < H; y++) for (let z = 0; z < Wd; z++) {
    const o = (y * Wd + z) * C;
    for (let c = 0; c < C; c++) out[o + c] = B[c];
    for (let i = 0; i < k; i++) {
      const yy = y * s - pt + i; if (yy < 0 || yy >= h) continue;
      for (let j = 0; j < k; j++) {
        const xx = z * s - pl + j; if (xx < 0 || xx >= w) continue;
        const p = (yy * w + xx) * C; let wi = i * k + j;
        for (let c = 0; c < C; c++, wi += k * k) out[o + c] += x[p + c] * W[wi];
      }
    }
    for (let c = 0; c < C; c++) out[o + c] = clip(out[o + c], relu6);
  }
  return [out, H, Wd];
}

// 1x1 convolution, four outputs at a time (this is the slow part)
function point(l, x, h, w) {
  const { cin, cout, W, B, relu6 } = l, N = h * w, out = new Float32Array(N * cout);
  for (let n = 0; n < N; n++) {
    const p = n * cin, o = n * cout;
    let c = 0;
    for (; c + 3 < cout; c += 4) {
      let a0 = B[c], a1 = B[c + 1], a2 = B[c + 2], a3 = B[c + 3];
      let w0 = c * cin, w1 = w0 + cin, w2 = w1 + cin, w3 = w2 + cin;
      for (let i = 0; i < cin; i++) { const v = x[p + i]; a0 += v * W[w0 + i]; a1 += v * W[w1 + i]; a2 += v * W[w2 + i]; a3 += v * W[w3 + i]; }
      out[o + c] = clip(a0, relu6); out[o + c + 1] = clip(a1, relu6); out[o + c + 2] = clip(a2, relu6); out[o + c + 3] = clip(a3, relu6);
    }
    for (; c < cout; c++) { let a = B[c]; const wi = c * cin; for (let i = 0; i < cin; i++) a += x[p + i] * W[wi + i]; out[o + c] = clip(a, relu6); }
  }
  return [out, h, w];
}

/** rgba: 192x192 pixels from a canvas. Returns one probability per dish. */
export function run(net, rgba) {
  const S = net.size; let x = new Float32Array(S * S * 3), h = S, w = S;
  for (let i = 0, j = 0; i < rgba.length; i += 4) { x[j++] = (rgba[i] - 128) / 128; x[j++] = (rgba[i + 1] - 128) / 128; x[j++] = (rgba[i + 2] - 128) / 128; }
  net.layers.forEach((l, i) => {
    if (i === net.layers.length - 1) { // global average pool before the classifier
      const C = l.cin, a = new Float32Array(C), N = h * w;
      for (let n = 0; n < N; n++) for (let c = 0; c < C; c++) a[c] += x[n * C + c] / N;
      x = a; h = w = 1;
    }
    [x, h, w] = l.dw ? depthwise(l, x, h, w) : l.k === 1 ? point(l, x, h, w) : conv(l, x, h, w);
  });
  let mx = -1e9, sum = 0; for (const v of x) if (v > mx) mx = v;
  const p = x.map(v => Math.exp(v - mx)); for (const v of p) sum += v;
  return p.map(v => v / sum);
}
