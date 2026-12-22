// Food lookup: built-in table, own foods, and Open Food Facts.
import { FOODS } from './foods-data.js';
import { S } from './store.js';

const EMOJI = { 'Eggs & dairy': '🥚', Fruit: '🍎', 'Vegetables & salads': '🥗', 'Rice, grains & bread': '🍚', 'Potatoes & sides': '🥔', 'Meat & poultry': '🍗', 'Fish & seafood': '🐟', 'Beans, tofu & vegetarian': '🫘', 'Pasta & noodles': '🍝', Soups: '🍲', 'Dumplings & dim sum': '🥟', 'Pizza, burgers & fast food': '🍔', Sandwiches: '🥪', 'Snacks & nuts': '🥜', 'Sweets & desserts': '🍰', 'Sauces & oils': '🫙', Drinks: '🥤' };
const expand = ([id, name, alt, cat, kcal, p, c, f, servings]) => ({ id, name, alt, cat, kcal, p, c, f, servings, icon: EMOJI[cat] ?? '🍽️' });
export const TABLE = FOODS.map(expand);
const byId = new Map(TABLE.map(f => [f.id, f]));
export const food = id => byId.get(id) ?? S.myFoods.find(f => f.id === id);

const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/yoghurt/g, 'yogurt').replace(/doughnut/g, 'donut');
const words = s => fold(s).split(/[^a-z0-9%]+/).filter(Boolean);
const index = TABLE.map(f => ({ f, name: words(f.name), alt: words(f.alt) }));
const stem = w => w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/(oes)$/, 'o').replace(/([^s])s$/, '$1') : w;

// plain foods rank above dishes that contain the word
const COMMON = new Set('rice breadwhite breadwhole chickenbreast chickenthigh egg eggfried banana apple milksemi milkwhole coffeemilk water potato pasta yogurt yogurtgreek cheddar oatsmilk tomato pizza cheeseburger fries salmon tuna steak sausage bacon butter latte softdrink juice beer wine cookie cake chocolate icecream crisps peanutbutter blackbeans tofu avocado soupchicken soupveg friedchicken'.split(' '));
export function search(q, max = 30) {
  const qs = words(q).map(stem); if (!qs.length) return [];
  const out = [];
  for (const { f, name, alt } of [...S.myFoods.map(f => ({ f, name: words(f.name + ' ' + (f.brand ?? '')), alt: [] })), ...index]) {
    let score = 0;
    for (const w of qs) {
      const i = name.findIndex(n => stem(n) === w), j = i < 0 ? name.findIndex(n => n.startsWith(w)) : -1, k = alt.some(n => stem(n) === w), l = alt.some(n => n.startsWith(w));
      const s = i >= 0 ? 10 - Math.min(i, 4) * .5 : j >= 0 ? 6 - Math.min(j, 3) : k ? 5 : l ? 3 : w.length > 3 && name.some(n => n.includes(w)) ? 1 : 0;
      if (!s) { score = 0; break; } score += s;
    }
    if (score) out.push([score - name.length * .15 + (f.mine ? 1.5 : 0) + (COMMON.has(f.id) ? 1.6 : 0), f]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
}
/** Numbers for g grams of a food. */
export const portion = (f, g) => ({ id: f.id, name: f.name, g: Math.round(g), kcal: Math.round(f.kcal * g / 100), p: r1(f.p * g / 100), c: r1(f.c * g / 100), f: r1(f.f * g / 100) });
const r1 = v => Math.round((v || 0) * 10) / 10;

// Open Food Facts
const ok = v => typeof v === 'number' && isFinite(v) && v >= 0 ? v : typeof v === 'string' && +v >= 0 ? +v : null;
function fromOFF(code, p) {
  const n = p.nutriments ?? {}, kcal = ok(n['energy-kcal_100g']) ?? (ok(n['energy-kj_100g'] ?? n.energy_100g) != null ? ok(n['energy-kj_100g'] ?? n.energy_100g) / 4.184 : null);
  const brand = (Array.isArray(p.brands) ? p.brands[0] : String(p.brands ?? '').split(',')[0]).replace(/^xx:/, '').trim(), name = String(p.product_name ?? '').trim();
  if (!name || kcal == null || kcal > 950) return null;
  const g = ok(p.serving_quantity), pack = ok(p.product_quantity), servings = [];
  if (g > 0 && g < 2000) servings.push([servingName(p.serving_size), g]);
  if (pack > 0 && pack <= 1000 && pack !== g) servings.push(['Whole pack', pack]);
  servings.push(['100 g', 100]);
  return { id: 'off-' + code, code: String(code), name, brand, kcal: Math.round(kcal), p: r1(ok(n.proteins_100g)), c: r1(ok(n.carbohydrates_100g)), f: r1(ok(n.fat_100g)), servings, icon: '📦', off: true };
}
async function get(url) { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(url, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status === 429 ? 'busy' : 'down'); return await r.json(); } finally { clearTimeout(t); } }
/** '1 serving (3 Cookies (34 g))' -> '3 cookies' */
const servingName = s => { const t = String(s ?? '').replace(/[\d.,]+\s*(g|ml|oz|grams?)\b\.?/gi, '').replace(/1?\s*(serving|portion|sachet)s?\b/gi, '').replace(/[()|/]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); return /^\d+([.,]\d+)? [a-z]/.test(t) && t.length < 28 ? t : '1 serving'; };
const FIELDS = 'code,product_name,brands,nutriments,serving_quantity,serving_size,product_quantity';
/** The product, or null if it's unknown or has no calories listed. */
export async function byBarcode(code) {
  const mine = S.myFoods.find(f => f.code === code); if (mine) return mine;
  const d = await get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  return d?.product ? fromOFF(code, d.product) : null;
}
export async function searchOnline(q) {
  const d = await get(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=20&fields=${FIELDS}`), seen = new Set();
  return (d?.hits ?? []).map(h => fromOFF(h.code, h)).filter(f => f && !seen.has(f.name + f.brand + f.kcal) && seen.add(f.name + f.brand + f.kcal));
}
/** Saves an online or typed food for offline use. */
export function remember(f) { if (byId.has(f.id)) return; S.myFoods = [{ ...f, mine: true }, ...S.myFoods.filter(x => x.id !== f.id)].slice(0, 400); }
/** Recently eaten foods, most used first. */
export function recent(max = 12) {
  const seen = new Map();
  for (const m of [...S.meals].sort((a, b) => b.id - a.id).slice(0, 60)) for (const i of m.items) { const k = i.name.toLowerCase(); const e = seen.get(k); if (e) e.n++; else seen.set(k, { i, n: 1 }); }
  return [...seen.values()].slice(0, 40).sort((a, b) => b.n - a.n).slice(0, max).map(e => e.i);
}
