// Chạy từng trò trong tests/game-sandbox.html bằng Chrome thật, chụp ảnh, kiểm tra lỗi console.
import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const ROOT = new URL('../../', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = createServer(async (q, r) => { try { const p = join(ROOT, decodeURIComponent(q.url.split('?')[0])); const b = await readFile(p); r.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => srv.listen(0, ok));
export const base = `http://localhost:${srv.address().port}`;
export const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
export async function open(game, { w = 390, h = 760, q = '' } = {}) {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text() + ' ' + (m.location()?.url || '')); });
  await page.goto(`${base}/tests/game-sandbox.html?game=${game}&seed=t1${q}`); await page.waitForFunction('window.__ready', { timeout: 8000 });
  return { page, errs };
}
export const close = async () => { await browser.close(); srv.close(); };
if (process.argv[1].endsWith('games-sandbox.mjs')) {
  const out = process.env.OUT || '/tmp/shots'; const { mkdirSync } = await import('node:fs'); mkdirSync(out, { recursive: true });
  for (const g of ['envelope', 'memory', 'catch', 'guess', 'hunt']) {
    const { page, errs } = await open(g); await new Promise((r) => setTimeout(r, g === 'catch' ? 3200 : 900));
    await page.screenshot({ path: `${out}/${g}.png` }); console.log(g, errs.length ? errs : 'ok'); await page.close();
  }
  await close();
}
