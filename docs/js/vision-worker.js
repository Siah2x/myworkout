// Food recognition off the main thread.
import { loadNet, run } from './net.js';
let net;
onmessage = async ({ data }) => {
  try {
    net ??= loadNet(await (await fetch('../model/food.bin')).arrayBuffer());
    const all = data.views.map(v => run(net, v)), p = all[0].map((v, i) => all.reduce((a, r) => a + r[i], 0) / all.length);
    postMessage({ id: data.id, p }, [p.buffer]);
  } catch (e) { postMessage({ id: data.id, error: String(e) }); }
};
