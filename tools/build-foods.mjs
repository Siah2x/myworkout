// tools/foods.txt -> docs/js/foods-data.js (the food table) and docs/model/labels.json (dish name -> food).
//   node tools/build-foods.mjs [labelmap.csv]
// The label file comes from gstatic.com/aihub/tfhub/labelmaps/aiy_food_V1_labelmap.csv. A copy of the names is kept in
// tools/labels.txt, so the argument is only needed the first time.
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), docs = join(here, '../docs');
const cache = join(here, 'labels.txt');
if (process.argv[2]) fs.writeFileSync(cache, fs.readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.replace(/^\d+,/, '').replace(/"/g, '')).join('\n'));
const labels = fs.readFileSync(cache, 'utf8').split('\n');

const foods = [], byLabel = new Map(), ids = new Set(), problems = [];
let cat = '';
for (const line of fs.readFileSync(join(here, 'foods.txt'), 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('//')) continue;
  if (line.startsWith('# ')) { cat = line.slice(2); continue; }
  const [id, name, alt, kcal, p, c, f, serv, dishes] = line.split('|');
  const n = [kcal, p, c, f].map(Number);
  if (ids.has(id)) problems.push(`duplicate id ${id}`); ids.add(id);
  if (n.some(v => !(v >= 0))) problems.push(`${id}: bad numbers`);
  // macros should roughly add up to the kcal (alcohol and fibre are the exceptions)
  const calc = n[1] * 4 + n[2] * 4 + n[3] * 9;
  if (!['beer', 'wine', 'spirit', 'cocktail'].includes(id) && Math.abs(calc - n[0]) > Math.max(12, n[0] * 0.18)) problems.push(`${id}: ${n[0]} kcal but macros give ${calc.toFixed(0)}`);
  const servings = serv.split(';').map(s => { const i = s.lastIndexOf(':'); return [s.slice(0, i), Number(s.slice(i + 1))]; });
  if (servings.some(([l, g]) => !l || !(g > 0))) problems.push(`${id}: bad serving`);
  foods.push([id, name, alt, cat, ...n, servings]);
  for (const d of (dishes ?? '').split('~').map(s => s.trim()).filter(Boolean)) byLabel.set(d, id);
}

// dishes not in foods.txt fall back to a general food by name
const RULES = [
  [/noodle soup/i, 'pho'], [/fried noodles/i, 'friednoodles'], [/noodles?$/i, 'friednoodles'], [/soup$/i, 'soupveg'], [/chowder/i, 'soupcream'], [/(stew|jjim)$/i, 'beefstew'],
  [/pizza/i, 'pizza'], [/burger/i, 'cheeseburger'], [/hot dog/i, 'hotdog'], [/sandwich/i, 'sandwichham'], [/(sausage|wurst|korv)$/i, 'sausage'],
  [/curry/i, 'chickencurry'], [/fried rice/i, 'friedrice'], [/biryani/i, 'biryani'], [/^nasi /i, 'riceplate'], [/ rice$/i, 'pilaf'], [/chicken/i, 'roastchicken'], [/salad$/i, 'garden'],
  [/cheesecake/i, 'cheesecake'], [/(cake|torte?|gâteau)$/i, 'spongecake'], [/pie$/i, 'pie'], [/pudding$/i, 'pudding'], [/(cookies?|biscuits?)$/i, 'cookie'], [/(bread|loaf|bun|buns)$/i, 'pandesal'],
  [/(omelette|omelet)/i, 'omelette'], [/dumplings?$/i, 'dumpling'], [/kebab/i, 'kebab'], [/bacalhau/i, 'whitefish'], [/(steak|asada)$/i, 'steak'], [/pancakes?$/i, 'pancake'], [/(shrimp|prawn)/i, 'shrimp'], [/(crab|lobster)/i, 'crab'], [/oysters?/i, 'mussels'],
];
let named = 0, ruled = 0;
const map = labels.map((l, i) => {
  if (i === 0 || l.startsWith('/')) return -1;
  let id = byLabel.get(l); if (id) named++;
  if (!id) { const r = RULES.find(([re]) => re.test(l)); if (r) { id = r[1]; ruled++; } }
  const k = foods.findIndex(f => f[0] === id);
  if (id && k < 0) problems.push(`label ${l} → unknown food ${id}`);
  return k;
});
const known = new Set(labels);
const typos = [...byLabel.keys()].filter(d => !known.has(d));

fs.writeFileSync(join(docs, 'js/foods-data.js'), '// Built by tools/build-foods.mjs from tools/foods.txt. Edit that file, not this one.\n// [id, name, search words, category, kcal, protein, carbs, fat (per 100 g), [[serving, grams]]]\nexport const FOODS = [\n' + foods.map(f => JSON.stringify(f)).join(',\n') + '\n];\n');
// keep the dish's own name so suggestions can show it
fs.writeFileSync(join(docs, 'model/labels.json'), JSON.stringify({ food: map, name: labels.map((l, i) => map[i] < 0 ? 0 : l) }));
console.log(`${foods.length} foods · ${named} dishes linked by name, ${ruled} by rule, ${labels.length - named - ruled} not linked`);
if (typos.length) console.log('Not in the model (harmless):', typos.join(', '));
if (problems.length) { console.log('PROBLEMS\n ' + problems.join('\n ')); process.exitCode = 1; }
