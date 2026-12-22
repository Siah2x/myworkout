// Local preview:  node tools/serve.mjs [port] -> http://localhost:8799/docs/
import http from 'node:http'; import fs from 'node:fs'; import { join, dirname, extname, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), port = Number(process.argv[2]) || 8799;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.bin': 'application/octet-stream' };
http.createServer((q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let f = join(root, p); if (!f.startsWith(root)) { r.writeHead(403).end(); return; }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { if (!p.endsWith('/')) { r.writeHead(302, { location: p + '/' }).end(); return; } f = join(f, 'index.html'); }
  if (!fs.existsSync(f)) { r.writeHead(404).end('not found'); return; }
  r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/docs/`));
