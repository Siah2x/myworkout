// Run after changing docs/. Updates the version and file list in sw.js.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const docs = join(dirname(fileURLToPath(import.meta.url)), '../docs'), files = [], walk = d => { for (const f of readdirSync(join(docs, d)).sort()) { const p = d ? `${d}/${f}` : f; if (f.startsWith('.')) continue; if (statSync(join(docs, p)).isDirectory()) walk(p); else files.push(p); } };
walk('');
const keep = files.filter(f => !['sw.js', 'model/food.bin'].includes(f) && !f.endsWith('.txt')), h = createHash('sha256');
for (const f of keep) h.update(f).update(readFileSync(join(docs, f)));
const v = h.digest('hex').slice(0, 10), sw = join(docs, 'sw.js'), list = ['./', ...keep.filter(f => f !== 'index.html')];
writeFileSync(sw, readFileSync(sw, 'utf8').replace(/const VERSION = .*;/, `const VERSION = '${v}', FILES = ${JSON.stringify(list)};`));
console.log(`version ${v}: ${list.length} files, ${(keep.reduce((a, f) => a + statSync(join(docs, f)).size, 0) / 1024).toFixed(0)} KB plus the food model (${(statSync(join(docs, 'model/food.bin')).size / 1048576).toFixed(1)} MB)`);
