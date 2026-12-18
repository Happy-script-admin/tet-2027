import { startEnv, sleep } from './lib.mjs';
const OUT = process.env.OUT || '/tmp/shots';
const W = (page, sel, t = 15000) => page.waitForFunction((q) => !!document.querySelector(q), { timeout: t, polling: 150 }, sel);
const env = await startEnv();
try {
  const s = await env.seed({ names: ['An', 'Bình', 'Chi'], wishes: 'all' });
  const page = await env.page(412, 900, { mobile: false });
  await page.goto(env.base + '/#/admin'); await sleep(1500);
  console.log('gate:', await page.evaluate(() => document.body.innerText.slice(0, 80).replace(/\n/g, ' | ')));
  await page.screenshot({ path: OUT + '/admin-gate.png' });
  await page.type('input[type=email]', s.admin.email); await page.type('input[type=password]', s.admin.password); await page.click('.adm-gate-card button[type=submit]');
  await W(page, '.adm-tabs');
  for (const t of ['members', 'schedule', 'watch', 'wishes', 'assets', 'finish', 'security']) {
    await page.click(`.adm-tabs [data-tab=${t}]`); await sleep(900);
    await page.screenshot({ path: `${OUT}/admin-${t}.png` });
    console.log(t, 'ok', (await page.evaluate(() => document.querySelector('.adm-body')?.innerText.length)));
  }
  console.log('lỗi:', page.errors);
} catch (e) { console.log('FAIL', e.stack || e.message); } finally { await env.close(); }
