import { startEnv, sleep } from './lib.mjs';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || '/tmp/shots'; mkdirSync(out, { recursive: true });
const env = await startEnv();
try {
  const s = await env.seed({ names: ['Nguyễn An', 'Bình', 'Chi'], wishes: false });
  const page = await env.page();
  await sleep(800);
  await page.screenshot({ path: out + '/01-login.png' });
  await env.login(page, s.members[0].code);
  await page.waitForSelector('.wish-form', { timeout: 8000 });
  await sleep(500);
  await page.screenshot({ path: out + '/02-wish.png' });
  await page.type('.wish-ta', 'Chúc cả nhóm năm Đinh Mùi sức khỏe dồi dào, vạn sự hanh thông, tiền vào như nước!');
  await page.click('.wish-form button[type=submit]');
  await page.waitForSelector('.hero', { timeout: 8000 });
  await sleep(1500);
  await page.screenshot({ path: out + '/03-home.png' });
  console.log('lỗi trình duyệt:', page.errors.length ? page.errors : 'không');
} finally { await env.close(); }
