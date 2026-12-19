// Máy chủ tĩnh tối giản để chạy thử trên máy: node scripts/serve.mjs [cổng]  → http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const ROOT = new URL('../', import.meta.url).pathname;
const PORT = Number(process.argv[2]) || 8080;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
createServer(async (q, r) => {
  try {
    let p = normalize(decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
    const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b);
  } catch { r.writeHead(404); r.end('404'); }
}).listen(PORT, () => console.log(`Chạy tại http://localhost:${PORT}`));
