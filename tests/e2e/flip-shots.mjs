import { startEnv, sleep } from './lib.mjs';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const env = await startEnv();
try {
  const s = await env.seed({ names: ['Nguyễn An', 'Trần Bình', 'Lê Chi', 'Phạm Dũng'], wishes: 'all' });
  const page = await env.page(); await sleep(400); await env.login(page, s.members[0].code); await sleep(2500);
  await page.goto(env.base + '/#/mailbox'); await sleep(1200);
  await page.click('.mb-strip button:nth-child(3)'); await sleep(1200);
  const box = await (await page.$('.mb-stage')).boundingBox(); const cx = box.x + box.width / 2, cy = box.y + box.height * 0.46;
  await page.screenshot({ path: out + '/f1-front.png' });
  await page.mouse.click(cx, cy); await sleep(420);
  await page.screenshot({ path: out + '/f2-mid.png' });
  await sleep(1100);
  await page.screenshot({ path: out + '/f3-back.png' });
  const st = await page.evaluate(() => document.querySelector('.mb-item:not([data-far]) .letter').className);
  console.log('lớp sau lật:', st);
  await page.mouse.click(cx, cy); await sleep(1300);
  console.log('lớp sau lật lại:', await page.evaluate(() => [...document.querySelectorAll('.letter')].map((l) => l.className).join(' | ')));
  console.log('lỗi:', page.errors.length ? page.errors : 'không');
} finally { await env.close(); }
