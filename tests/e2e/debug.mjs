import { startEnv, sleep } from './lib.mjs';
const env = await startEnv();
try {
  const s = await env.seed({ names: ['An', 'Bình', 'Chi'], wishes: 'all' });
  const page = await env.page(); await sleep(400); await env.login(page, s.members[0].code); await sleep(2500);
  await page.goto(env.base + '/#/mailbox'); await sleep(1500);
  console.log(await page.evaluate(() => { const l = document.querySelector('.letter'); const p = document.querySelector('.paper'); return JSON.stringify({ varPaper: l.style.getPropertyValue('--paper-img'), bg: p && getComputedStyle(p).backgroundImage.slice(0, 80), n: document.querySelectorAll('.mb-item').length }); }));
  console.log('errors', page.errors);
} finally { await env.close(); }
