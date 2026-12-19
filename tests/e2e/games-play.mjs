// Chơi tự động từng trò trong sandbox và đối chiếu điểm với công thức.
import { open, close } from './games-sandbox.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const result = (page, t = 30000) => page.waitForFunction('window.__result', { timeout: t }).then(() => page.evaluate('window.__result'));
const only = process.argv[2];
const run = async (name, fn) => { if (only && only !== name) return; const { page, errs } = await open(name); try { await fn(page); console.log('✓', name); } catch (e) { console.log('✗', name, e.message); process.exitCode = 1; } if (errs.length) { console.log('  lỗi console:', errs); process.exitCode = 1; } await page.close(); };

await run('envelope', async (page) => {
  const layout = await page.evaluate("window.__lib.deal('t1')");
  const order = layout.map((v, i) => [v, i]).filter(([v]) => v > 0).sort((a, b) => b[0] - a[0]).slice(0, 3);
  for (const [, i] of order) { await page.evaluate((i) => document.querySelectorAll('.g-envelope-cell')[i].click(), i); await sleep(250); }
  await page.evaluate(() => [...document.querySelectorAll('.g-envelope-actions button')][0].click());
  const r = await result(page); const want = order.reduce((s, [v]) => s + v, 0);
  assert.equal(r.score, want, 'điểm giữ lộc ' + JSON.stringify(r));
  // trúng pháo: mở 2 rồi pháo
});
await run('envelope', async (page) => {
  const layout = await page.evaluate("window.__lib.deal('t1')");
  const a = layout.findIndex((v) => v === 60); const b = layout.indexOf(0);
  for (const i of [a, b]) { await page.evaluate((i) => document.querySelectorAll('.g-envelope-cell')[i].click(), i); await sleep(300); }
  const r = await result(page); assert.equal(r.score, 30, JSON.stringify(r));
});
await run('envelope', async (page) => {
  const layout = await page.evaluate("window.__lib.deal('t1')");
  const safe = layout.map((v, i) => v > 0 ? i : -1).filter((i) => i >= 0);
  assert.equal(safe.length, 14);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.g-envelope-cell').length), 16);
  for (const i of safe) { await page.evaluate((i) => document.querySelectorAll('.g-envelope-cell')[i].click(), i); await sleep(80); }
  const r = await result(page, 10000);
  assert.equal(r.score, 570, JSON.stringify(r));
  assert.match(r.detail, /14 phong bao/);
});
await run('memory', async (page) => {
  const layout = await page.evaluate("window.__lib.deal('t1')");
  const pos = {}; layout.forEach((k, i) => (pos[k] ||= []).push(i));
  for (const pair of Object.values(pos)) for (const i of pair) { await page.evaluate((i) => document.querySelectorAll('.g-memory-card')[i].click(), i); await sleep(120); }
  const r = await result(page); assert.ok(r.score > 120 && r.score <= 300, JSON.stringify(r)); assert.match(r.detail, /8\/8 cặp · 8 lượt/);
  console.log('   ', r.score, r.detail);
});
await run('memory', async (page) => { // lật sai liên tục rồi để hết giờ rất ngắn? chỉ kiểm tra lật 2 thẻ khác nhau úp lại
  const layout = await page.evaluate("window.__lib.deal('t1')");
  const j = layout.findIndex((k, i) => i > 0 && k !== layout[0]);
  for (const i of [0, j]) { await page.evaluate((i) => document.querySelectorAll('.g-memory-card')[i].click(), i); await sleep(100); }
  await sleep(1300);
  const up = await page.evaluate("document.querySelectorAll('.g-memory-card.up').length"); assert.equal(up, 0);
});
await run('guess', async (page) => {
  const src = JSON.parse(readFileSync(new URL('../../data/puzzles.source.json', import.meta.url)));
  const ids = await page.evaluate("window.__lib.pick('t1').map(p=>p.id)");
  let want = 0;
  for (let n = 0; n < ids.length; n++) {
    const ans = src.find((p) => p.id === ids[n]).answers[0];
    await page.waitForSelector('.g-guess-input:not([disabled])'); await sleep(150);
    if (n === 0) { await page.type('.g-guess-input', 'sai bet'); await page.keyboard.press('Enter'); await sleep(300); assert.match(await page.$eval('.g-guess-fb', (e) => e.textContent), /Chưa đúng/); await page.$eval('.g-guess-input', (e) => { e.value = ''; }); }
    if (n === 1) { await page.click('.g-guess-hintbtn'); }
    await page.type('.g-guess-input', ans); await page.keyboard.press('Enter');
    await sleep(1400);
  }
  const r = await result(page, 20000);
  assert.match(r.detail, /^8\/8 câu đúng · 1 gợi ý/); assert.ok(r.score > 8 * 30 + 8 * 15 && r.score <= 390, JSON.stringify(r)); console.log('   ', r.score, r.detail);
});
await run('hunt', async (page) => {
  const spots = await page.evaluate("window.__lib.place('t1')"); assert.equal(spots.length, 12);
  const box = await page.$eval('.g-hunt-stage', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.click(box.x + 5, box.y + 5); await sleep(300); // chạm nhầm −5
  for (const p of spots) { await page.mouse.click(box.x + p.x * box.w, box.y + p.y * box.h); await sleep(120); }
  const r = await result(page, 8000); assert.match(r.detail, /^12\/12 tìm thấy · 1 chạm nhầm · 0 ra-đa/);
  assert.ok(r.score > 12 * 35 - 5 && r.score <= 12 * 50, JSON.stringify(r)); console.log('   ', r.score, r.detail);
});
await run('catch', async (page) => {
  await page.evaluate(() => {
    const { bag } = window.__lib; const plan = bag(window.__ctx.seed); const field = document.querySelector('.g-catch-field'); const fw = field.clientWidth;
    setInterval(() => {
      const el = window.__ctx.elapsed(); // chọn vật tốt sắp rơi tới mâm
      const cand = plan.filter((p) => p.kind !== 'cracker' && p.at + p.fall * 0.97 > el && p.at < el + 2500).sort((a, b) => (a.at + a.fall) - (b.at + b.fall))[0];
      if (!cand) return; const size = cand.kind === 'gold' ? 54 : 58; const x = Math.max(0, Math.min(fw - size, cand.x * (fw - size))) + size / 2;
      field.dispatchEvent(new PointerEvent('pointerdown', { clientX: field.getBoundingClientRect().left + x, clientY: 600, bubbles: true }));
    }, 30);
  });
  const r = await result(page, 60000); console.log('   ', r.score, r.detail);
  assert.ok(r.score > 250 && r.score <= 450, JSON.stringify(r));
});
await close();
