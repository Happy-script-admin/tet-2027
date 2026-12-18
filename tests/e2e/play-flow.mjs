// Luồng thật: đăng nhập → danh sách trò → chơi Bóc phong bao → ghi điểm (Rules thật) → xếp hạng → hết lượt.
import { startEnv, sleep } from './lib.mjs';
import assert from 'node:assert/strict';
const OUT = process.env.OUT || '/tmp/shots';
const W = (page, sel, t = 15000) => page.waitForFunction((q) => !!document.querySelector(q), { timeout: t, polling: 150 }, sel);
const env = await startEnv(); let bad = 0;
const step = async (n, fn) => { try { await fn(); console.log('✓', n); } catch (e) { bad++; console.log('✗', n, '-', e.message); } };
try {
  const s = await env.seed({ names: ['An', 'Bình', 'Chi'], wishes: 'all' });
  const page = await env.page(); await env.login(page, s.members[0].code);
  await W(page, '.hero', 10000);
  await page.evaluate(() => (location.hash = '#/games')); await W(page, '.gl-card');
  await sleep(900); await page.screenshot({ path: OUT + '/games-list.png' });
  await step('danh sách: 3 trò mở, 2 trò sắp mở', async () => {
    const t = await page.$$eval('.gl-card', (cs) => cs.map((c) => [c.querySelector('.gl-title').textContent, c.querySelector('.pill').textContent.split(' ·')[0], !!c.querySelector('a.btn')]));
    assert.deepEqual(t.map((x) => x[1]), ['Đang mở', 'Đang mở', 'Đang mở', 'Sắp mở', 'Sắp mở']); assert.deepEqual(t.map((x) => x[2]), [true, true, true, false, false]);
  });
  await step('không vào được trò chưa mở', async () => { await page.evaluate(() => (location.hash = '#/game/hunt')); await W(page, '.gh-msg'); assert.match(await page.$eval('.gh-msg', (e) => e.textContent), /chưa mở/); });
  for (let round = 1; round <= 2; round++) {
    await page.evaluate(() => (location.hash = '#/games')); await W(page, '.gl-card');
    await page.evaluate(() => (location.hash = '#/game/envelope')); await W(page, '.gh-intro');
    if (round === 1) await page.screenshot({ path: OUT + '/game-intro.png' });
    await page.click('.gh-intro .btn.gold'); await W(page, '.g-envelope-cell', 8000);
    await sleep(400); if (round === 1) await page.screenshot({ path: OUT + '/game-envelope.png' });
    await page.evaluate(() => document.querySelectorAll('.g-envelope-cell')[3].click());
    await sleep(500);
    const canKeep = await page.$eval('.g-envelope-actions button', (b) => !b.disabled);
    if (canKeep) await page.click('.g-envelope-actions button'); else await sleep(2500);
    await W(page, '.gh-result', 15000); await sleep(1200);
    if (round === 1) await page.screenshot({ path: OUT + '/game-result.png' });
    const facts = await page.$$eval('.gh-facts b', (b) => b.map((x) => x.textContent)); console.log('   lượt', round, 'điểm', await page.$eval('.gh-score-n', (e) => e.textContent), facts);
    await step('kết quả lượt ' + round + ' ghi vào bảng', async () => { assert.ok(Number(facts[1]) >= 0); });
  }
  await step('hết lượt thì chặn', async () => { await page.evaluate(() => (location.hash = '#/games')); await W(page, '.gl-card'); await page.evaluate(() => (location.hash = '#/game/envelope')); await W(page, '.gh-msg'); assert.match(await page.$eval('.gh-msg', (e) => e.textContent), /hết lượt/); });
  await page.evaluate(() => (location.hash = '#/rank')); await W(page, '.rk-row', 6000); await sleep(900); await page.screenshot({ path: OUT + '/rank.png' });
  await step('xếp hạng có tôi', async () => assert.ok(await page.$('.rk-row.me')));
  await step('Admin/Rules không cho lượt thứ 3 (ghi thẳng)', async () => {
    const r = await page.evaluate(async () => { const DB = await import('/js/db.js'); try { await DB.beginAttempt('envelope'); return 'ĐƯỢC'; } catch (e) { return 'từ chối: ' + (e.code || e.message); } });
    assert.match(r, /từ chối/, r);
  });
  await page.evaluate(() => (location.hash = '#/settings')); await W(page, '.st-me'); await sleep(500); await page.screenshot({ path: OUT + '/settings.png' });
  await page.evaluate(() => (location.hash = '#/rules')); await W(page, '.rl-game'); await sleep(900); await page.screenshot({ path: OUT + '/rules.png', fullPage: false });
  assert.deepEqual(page.errors, [], 'lỗi trình duyệt: ' + page.errors.join(' | '));
  console.log('lỗi trình duyệt:', page.errors.length);
} catch (e) { bad++; console.log('✗ NGHIÊM TRỌNG', e.stack || e.message); } finally { await env.close(); }
process.exit(bad ? 1 : 0);
