// Word matching shared by the food and activity searches.
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/yoghurt/g, 'yogurt').replace(/doughnut/g, 'donut');
export const words = s => fold(s).split(/[^a-z0-9%]+/).filter(Boolean);
export const stem = w => w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/(oes)$/, 'o').replace(/([^s])s$/, '$1') : w;

/** How well the typed words match a name and its other names. 0 if any word is missing. */
export function score(qs, name, alt) {
  let total = 0;
  for (const w of qs) {
    const i = name.findIndex(n => stem(n) === w), j = i < 0 ? name.findIndex(n => n.startsWith(w)) : -1;
    const k = alt.some(n => stem(n) === w), l = alt.some(n => n.startsWith(w));
    const s = i >= 0 ? 10 - Math.min(i, 4) * .5 : j >= 0 ? 6 - Math.min(j, 3) : k ? 5 : l ? 3 : w.length > 3 && name.some(n => n.includes(w)) ? 1 : 0;
    if (!s) return 0;
    total += s;
  }
  return total;
}
