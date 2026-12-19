// Đồng bộ thời gian thực giữa hai người chơi + ảnh chụp màn hình nhỏ (360x640) và máy tính (1100x800).
import { startEnv, sleep } from './lib.mjs';
import assert from 'node:assert/strict';
const OUT = process.env.OUT || '/tmp/shots';
const W = (page, sel, t = 15000) => page.waitForFunction((q) => !!document.querySelector(q), { timeout: t, polling: 150 }, sel);
const env = await startEnv(); let bad = 0;
try {
  const s = await env.seed({ names: ['An', 'Bình', 'Chi', 'Dũng'], wishes: 'all' });
  const A = await env.page(); await env.login(A, s.members[0].code); await W(A, '.hero');
  const B = await env.page(360, 640); await env.login(B, s.members[1].code); await W(B, '.hero');
  await B.evaluate(() => (location.hash = '#/rank')); await W(B, '.rk-list'); await sleep(500);
  const before = await B.$$eval('.rk-row', (r) => r.length); assert.equal(before, 0);
  await A.evaluate(async () => { const DB = await import('/js/db.js'); const a = await DB.beginAttempt('envelope'); await new Promise((r) => setTimeout(r, 2800)); await DB.finishAttempt(a, 180, 'realtime'); });
  await B.waitForFunction(() => document.querySelectorAll('.rk-row').length === 1, { timeout: 8000, polling: 150 });
  console.log('✓ bảng xếp hạng của B cập nhật ngay khi A nộp điểm:', await B.$eval('.rk-row', (e) => e.innerText.replace(/\n/g, ' ')));
  await B.screenshot({ path: OUT + '/s360-rank.png' });
  for (const [name, hash] of [['home', '#/home'], ['games', '#/games'], ['mailbox', '#/mailbox']]) { await B.evaluate((h) => (location.hash = h), hash); await sleep(1400); await B.screenshot({ path: `${OUT}/s360-${name}.png` }); }
  // chơi Tìm lộc ẩn trên máy nhỏ: mở giờ cho trò
  const D = await env.page(1100, 800, { mobile: false }); await env.login(D, s.members[2].code); await W(D, '.hero'); await sleep(1500);
  for (const [name, hash] of [['home', '#/home'], ['games', '#/games'], ['mailbox', '#/mailbox'], ['rank', '#/rank']]) { await D.evaluate((h) => (location.hash = h), hash); await sleep(1500); await D.screenshot({ path: `${OUT}/d1100-${name}.png` }); }
  console.log('lỗi:', A.errors, B.errors, D.errors);
} catch (e) { bad++; console.log('✗', e.stack || e.message); } finally { await env.close(); }
process.exit(bad ? 1 : 0);
