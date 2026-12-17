import { startEnv, sleep } from './lib.mjs';
const env = await startEnv();
try {
  const s = await env.seed({ names: ['Nguyễn An', 'Bình'], wishes: false });
  const page = await env.page(); page.on('console', (m) => console.log('  [page]', m.text()));
  await sleep(600);
  await env.login(page, s.members[0].code); await sleep(2500);
  console.log(await page.evaluate(async () => {
    const DB = await import('/js/db.js'); const { _internals } = DB; const i = _internals();
    const u = i.auth.currentUser; let out = { user: u };
    try { out.authMap = (await i.F.get(i.R('authMap/' + u.uid))).val(); } catch (e) { out.authMapErr = e.code + e.message; }
    try { out.admin = (await i.F.get(i.R('admins/' + u.uid))).val(); } catch (e) { out.adminErr = e.code; }
    return JSON.stringify(out);
  }));
  console.log('expect uid', s.members[0].uid, 'errors:', page.errors);
} finally { await env.close(); }
