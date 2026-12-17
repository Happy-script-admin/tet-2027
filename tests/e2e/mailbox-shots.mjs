import { startEnv, sleep } from './lib.mjs';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const env = await startEnv();
try {
  const s = await env.seed({ names: ['Nguyễn An', 'Trần Bình', 'Lê Chi', 'Phạm Dũng', 'Hoàng Em'], wishes: 'all' });
  const page = await env.page();
  await sleep(500); await env.login(page, s.members[0].code);
  await page.waitForSelector('.hero', { timeout: 8000 });
  await page.goto(env.base + '/#/mailbox'); await sleep(1500);
  await page.screenshot({ path: out + '/m1-closed.png' });
  // mở phong thư (lá đầu = mới nhất = Nguyễn An? kiểm tra loại)
  const kinds = await page.evaluate(() => [...document.querySelectorAll('.mb-item .letter')].map((l) => l.className));
  console.log(kinds);
  const box = await (await page.$('.mb-stage')).boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height * 0.46;
  await page.mouse.click(cx, cy); await sleep(450);
  await page.screenshot({ path: out + '/m2-opening.png' });
  await sleep(1400);
  await page.screenshot({ path: out + '/m3-open.png' });
  await page.mouse.click(cx, cy); await sleep(1500);
  // vuốt sang lá kế
  await page.mouse.move(cx + 80, cy); await page.mouse.down(); await page.mouse.move(cx - 20, cy, { steps: 6 }); await page.mouse.move(cx - 120, cy, { steps: 6 }); await page.mouse.up(); await sleep(900);
  await page.screenshot({ path: out + '/m4-next.png' });
  const idx = await page.evaluate(() => document.querySelector('.mb-count').textContent);
  console.log('sau vuốt:', idx);
  await page.mouse.click(cx, cy); await sleep(380);
  await page.screenshot({ path: out + '/m5-flipping.png' });
  await sleep(900);
  await page.screenshot({ path: out + '/m6-flipped.png' });
  console.log('lỗi:', page.errors.length ? page.errors : 'không');
} finally { await env.close(); }
