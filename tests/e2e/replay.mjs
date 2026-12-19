// Nút "Chơi lại" ở màn kết quả phải mở lại trò ngay trong cùng trang khi còn lượt.
import { startEnv, sleep } from './lib.mjs';
import assert from 'node:assert/strict';
const W = (page, sel, t = 15000) => page.waitForFunction((q) => !!document.querySelector(q), { timeout: t, polling: 150 }, sel);
const env = await startEnv(); let bad = 0;
const step = async (n, fn) => { try { await fn(); console.log('✓', n); } catch (e) { bad++; console.log('✗', n, '-', e.message); } };
try {
  const s = await env.seed({ names: ['An', 'Bình'], wishes: 'all' });
  const page = await env.page(); await env.login(page, s.members[0].code);
  await W(page, '.hero', 10000);
  const GAMES = { envelope: 2, catch: 3 };
  for (const [id, attempts] of Object.entries(GAMES)) {
    await page.evaluate((x) => (location.hash = '#/game/' + x), id); await W(page, '.gh-intro');
    for (let n = 1; n <= attempts; n++) {
      await step(`${id}: lượt ${n} bắt đầu được`, async () => {
        await page.click('.gh-intro .btn.gold');
        await W(page, '.gh-stage', 10000);
      });
      // kết thúc sớm: ép trò báo kết quả qua watchdog bằng cách thoát nhanh? dùng hàm finish của trò thật
      await page.evaluate(async (gid) => {
        // đợi tới khi trò chơi tự kết thúc: dùng nút/ô tương ứng
        const click = (q) => document.querySelector(q)?.click();
        if (gid === 'envelope') { await new Promise((r) => setTimeout(r, 500)); document.querySelectorAll('.g-envelope-cell')[3].click(); await new Promise((r) => setTimeout(r, 600)); const b = document.querySelector('.g-envelope-actions button'); if (b && !b.disabled) b.click(); }
      }, id);
      if (id !== 'envelope') { await W(page, '.gh-result', 90000); } else { await W(page, '.gh-result', 20000); }
      const last = n === attempts;
      await step(`${id}: sau lượt ${n} ${last ? 'không còn nút Chơi lại' : 'có nút Chơi lại'}`, async () => {
        await sleep(500);
        const has = await page.evaluate(() => [...document.querySelectorAll('.gh-result button')].some((b) => /Chơi lại/.test(b.textContent)));
        assert.equal(has, !last);
      });
      if (!last) {
        await step(`${id}: bấm Chơi lại → vào lại trò`, async () => {
          await page.evaluate(() => [...document.querySelectorAll('.gh-result button')].find((b) => /Chơi lại/.test(b.textContent)).click());
          await W(page, '.gh-intro', 6000);
          const badge = await page.$eval('.gh-bar', (e) => e.textContent); assert.match(badge, new RegExp(`Lượt ${n + 1}/${attempts}`));
        });
      }
    }
    await page.evaluate(() => (location.hash = '#/games')); await W(page, '.gl-card');
  }
  assert.deepEqual(page.errors, [], 'lỗi trình duyệt: ' + page.errors.join(' | '));
} catch (e) { bad++; console.log('✗ NGHIÊM TRỌNG', e.stack || e.message); } finally { await env.close(); }
process.exit(bad ? 1 : 0);
