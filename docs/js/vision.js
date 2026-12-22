// Suggests dish names for a food photo.
import { FOODS } from './foods-data.js';
let worker, labels, n = 0; const waiting = new Map();

export async function recognise(views) {
  labels ??= fetch('model/labels.json').then(r => r.json()).catch(e => { labels = null; throw e; });
  const L = await labels;
  if (!worker) {
    worker = new Worker('js/vision-worker.js', { type: 'module' });
    const fail = () => { for (const w of waiting.values()) w.no(new Error('worker')); waiting.clear(); worker = null; };
    worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w?.no(new Error(data.error)); else w?.ok(data.p); };
    worker.onerror = fail;
  }
  const id = ++n, p = await new Promise((ok, no) => { waiting.set(id, { ok, no }); worker.postMessage({ id, views }); });
  return rank(p, L);
}
/** Merges dishes that map to the same food, so five kinds of pizza count as pizza. */
export function rank(p, L, max = 6) {
  const by = new Map();
  p.forEach((v, i) => { const f = L.food[i]; if (f < 0) return; const e = by.get(f) ?? { sum: 0, top: 0, name: '' }; e.sum += v; if (v > e.top) { e.top = v; e.name = L.name[i]; } by.set(f, e); });
  return [...by].map(([f, e]) => ({ food: FOODS[f][0], dish: e.name, p: e.sum })).sort((a, b) => b.p - a.p).filter((e, i) => e.p > .03 || i < 3 && e.p > .015).slice(0, max);
}
