// Kịch bản Admin ↔ người chơi, có áp Security Rules thật (targaryen) qua harness.
import { startEnv, sleep } from './lib.mjs';
import assert from 'node:assert/strict';
const OUT = process.env.OUT || '/tmp/shots';
const W = (page, sel, t = 15000) => page.waitForFunction((q) => !!document.querySelector(q), { timeout: t, polling: 150 }, sel);
const WF = (page, fn, arg, t = 15000) => page.waitForFunction(fn, { timeout: t, polling: 150 }, arg);
const confirmOk = async (page, label) => { await W(page, '.scrim button'); await sleep(350); await page.evaluate((l) => [...document.querySelectorAll('.scrim button')].find((b) => b.textContent.trim() === l)?.click(), label); await sleep(500); };
const env = await startEnv(); let bad = 0;
const step = async (n, fn) => { try { await fn(); console.log('✓', n); } catch (e) { bad++; console.log('✗', n, '-', String(e.message).split('\n')[0]); } };
const db = (page, fn, arg) => page.evaluate(async (src, arg) => { const DB = await import("/js/db.js"); const I = DB._internals(); return eval(`(async (DB, I, arg) => { ${src} })`)(DB, I, arg); }, fn, arg);
try {
  const s = await env.seed({ names: ['An', 'Bình', 'Chi'], wishes: 'all' });
  const adm = await env.page(412, 900, { mobile: false }); await adm.goto(env.base + '/#/admin'); await sleep(1200);
  await adm.type('input[type=email]', s.admin.email); await adm.type('input[type=password]', s.admin.password); await adm.click('.adm-gate-card button[type=submit]'); await W(adm, '.adm-tabs');
  const mem = await env.page(); await env.login(mem, s.members[0].code); await W(mem, '.hero');

  await step('Admin đặt Lucky cho tài khoản và người chơi chỉ đọc được Lucky của mình', async () => {
    await adm.click('.adm-tabs [data-tab=members]'); await sleep(600);
    await adm.click('li[data-mid="m01"] button'); await W(adm, '.scrim input[aria-label="Lucky phần trăm"]');
    await adm.$eval('.scrim input[aria-label="Lucky phần trăm"]', (e) => { e.value = '75'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await adm.evaluate(() => [...document.querySelectorAll('.scrim button')].find((b) => b.textContent.trim() === 'Lưu Lucky')?.click());
    let saved = 0;
    for (let i = 0; i < 30 && saved !== 75; i++) { await sleep(150); saved = await db(adm, 'return DB.S.memberLuck.m01'); }
    assert.equal(saved, 75, 'Lucky đã lưu = ' + saved);
    let own = 0;
    for (let i = 0; i < 30 && own !== 75; i++) { await sleep(150); own = await db(mem, 'return DB.S.luck'); }
    assert.equal(own, 75, 'người chơi nhận Lucky = ' + own);
    const other = await db(mem, `try { await I.F.get(I.R('luck/m02')); return 'allowed'; } catch { return 'denied'; }`);
    assert.equal(other, 'denied', 'thành viên không được đọc Lucky của người khác');
    await adm.keyboard.press('Escape'); await sleep(250);
  });

  // 1. Thêm thành viên bằng giao diện, người mới đăng nhập được bằng mã vừa cấp
  let newCode;
  await step('tạo thành viên mới và đăng nhập bằng mã', async () => {
    await adm.type('.adm-add input', 'Dũng'); await adm.click('.adm-add button[type=submit]');
    await WF(adm, () => !!document.querySelector('.scrim'));
    newCode = await db(adm, `return DB.S.adminOnly.codes.m04?.code`); assert.match(newCode, /^LOC-[A-Z0-9]{5}-[A-Z0-9]{5}$/);
    assert.ok((await adm.$eval('.scrim', (e) => e.innerText)).includes(newCode), 'thẻ mã hiển thị đúng mã');
    await adm.evaluate(() => document.querySelector('.scrim button.btn')?.click()); await sleep(500); await adm.keyboard.press('Escape'); await sleep(500);
    const p = await env.page(); await env.login(p, newCode); await W(p, '.wish-page', 12000);
    assert.match(await p.$eval('.wish-page', (e) => e.innerText), /Chào Dũng/); await p.close();
  });
  await step('thành viên không có đường vào dữ liệu quản trị', async () => {
    const r = await db(mem, `
      const out = {}; const t = async (k, f) => { try { await f(); out[k] = 'ĐƯỢC'; } catch (e) { out[k] = 'từ chối'; } };
      await t('đọc mã', () => I.F.get(I.R('adminOnly')));
      await t('đọc activity', () => I.F.get(I.R('activity')));
      await t('tự phong admin', () => I.F.set(I.R('admins/' + DB.S.session.uid), true));
      await t('sửa config', () => I.F.set(I.R('config/event/name'), 'hack'));
      await t('sửa lời chúc người khác', () => I.F.set(I.R('wishes/m02/text'), 'hack'));
      await t('chấm điểm trực tiếp', () => I.F.set(I.R('attempts/envelope/m01/a1'), { startedAt: Date.now() - 99999, finishedAt: Date.now(), score: 300 }));
      await t('ghi final', () => I.F.set(I.R('final'), { ranking: [] }));
      await t('ẩn lời chúc', () => I.F.set(I.R('moderation/hidden/m02'), true));
      await t('tạo ánh xạ authMap', () => I.F.set(I.R('authMap/xyz'), 'm01'));
      return out;`);
    for (const [k, v] of Object.entries(r)) assert.equal(v, 'từ chối', k + ' = ' + v);
  });
  // 2. Điểm: người chơi chơi hợp lệ, Admin thấy trong "Theo dõi", hủy lượt thì điểm biến mất
  await step('lượt chơi hợp lệ hiện cho Admin, hủy lượt làm mất điểm', async () => {
    await db(mem, `const a = await DB.beginAttempt('envelope'); await new Promise(r => setTimeout(r, 2800)); await DB.finishAttempt(a, 240, 'test'); return 1;`);
    await adm.click('.adm-tabs [data-tab=watch]'); await WF(adm, () => /240/.test(document.querySelector('.adm-body').innerText));
    await adm.screenshot({ path: OUT + '/admin-watch2.png' });
    // Hồi quy: chấm nhật ký phải nhỏ (từng bị class .login của trang đăng nhập kéo thành hình vuông khổng lồ) và không lộ chữ rác.
    const geo = await adm.evaluate(() => ({
      dots: [...document.querySelectorAll('.adm-feed i')].map((e) => Math.round(Math.max(e.getBoundingClientRect().width, e.getBoundingClientRect().height))),
      stray: /(^|\s)(false|undefined|null)(\s|$)/.test(document.querySelector('.adm-body').innerText),
    }));
    assert.ok(geo.dots.length > 0 && geo.dots.every((d) => d <= 16), 'chấm nhật ký quá lớn: ' + geo.dots);
    assert.equal(geo.stray, false, 'tab Theo dõi lộ chữ false/undefined/null');
    const before = await db(mem, `return DB.S.attempts.envelope?.m01?.a1?.score`); assert.equal(before, 240);
    await adm.click('[data-act=void]'); await confirmOk(adm, 'Hủy lượt'); await sleep(900);
    const lb = await db(mem, `const { computeLeaderboard } = await import('/js/scoring.js'); const r = computeLeaderboard({ members: DB.S.members, attempts: DB.S.attempts, games: DB.S.config.games, prizes: DB.S.config.prizes }).find(x => x.mid === 'm01'); return r.total;`);
    assert.equal(lb, 0, 'tổng sau hủy = ' + lb);
  });
  // 3. Lời chúc: ẩn khỏi hộp thư
  await step('ẩn lời chúc khỏi hộp thư', async () => {
    await adm.click('.adm-tabs [data-tab=wishes]'); await sleep(700);
    await adm.click('[data-act=hide]'); await sleep(900);
    const hidden = await db(mem, `return Object.keys(DB.S.moderation.hidden || {})`); assert.equal(hidden.length, 1);
  });
  // 4. Sửa tên sự kiện: người chơi thấy ngay (đồng bộ thời gian thực)
  await step('đổi tên sự kiện → trang chủ cập nhật thời gian thực', async () => {
    await adm.click('.adm-tabs [data-tab=schedule]'); await sleep(700);
    await adm.evaluate(() => { const i = document.querySelector('input[aria-label="Tên sự kiện"]'); i.value = 'LỘC XUÂN THỬ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    const saveBtn = await adm.evaluateHandle(() => [...document.querySelectorAll('.adm-body button')].find((b) => /Lưu sự kiện/.test(b.textContent)));
    await adm.evaluate((b) => b.scrollIntoView({ block: 'center' }), saveBtn); await sleep(300);
    await saveBtn.click(); await WF(mem, () => /LỘC XUÂN THỬ/.test(document.body.innerText), null, 8000);
  });
  await step('bộ kiểm tra bảo mật tích hợp chạy được', async () => {
    await adm.click('.adm-tabs [data-tab=security]'); await sleep(500); await adm.click('[data-act=runsec]');
    await sleep(1500); await WF(adm, () => !/Đang chạy/.test(document.querySelector('.adm-body').innerText), null, 120000);
    const t = await adm.$eval('.adm-body', (e) => e.innerText); const L = t.split('\n'); L.forEach((l, i) => { if (l === '✕') console.log('    ✕', L[i + 1], '→', L[i + 2]); }); console.log('   ', L.find((l) => /phép thử/.test(l) && /đạt/.test(l))); const real = L.map((l, i) => (l === '✕' ? L[i + 2] : null)).filter((x) => x && !/Failed to fetch/.test(x)); assert.deepEqual(real, [], 'phép thử bảo mật thất bại'); console.log('    (5 phép thử REST không token chỉ chạy được với Firebase thật; sandbox chặn mạng nên bỏ qua)');
    await adm.screenshot({ path: OUT + '/admin-security2.png' });
  });
  // 5. Khóa → người chơi không bắt đầu thêm lượt được; chốt → người chơi thấy kết quả cuối
  await step('khóa sự kiện chặn lượt mới ở tầng Rules', async () => {
    await adm.click('.adm-tabs [data-tab=finish]'); await sleep(700); await adm.click('[data-act=lock]'); await confirmOk(adm, 'Khóa'); await sleep(1200);
    const locked = await db(mem, `return DB.S.state.locked`); assert.equal(locked, true, 'locked=' + locked + ' ' + (await adm.evaluate(() => document.querySelector('.toast')?.textContent)));
    const r = await db(mem, `try { await DB.beginAttempt('memory'); return 'ĐƯỢC'; } catch (e) { return 'từ chối'; }`); assert.equal(r, 'từ chối');
    const w = await db(mem, `try { await DB.saveWish('Sửa sau khi khóa'); return 'ĐƯỢC'; } catch (e) { return 'từ chối'; }`); assert.equal(w, 'từ chối');
  });
  await step('chốt bảng xếp hạng → người chơi thấy kết quả', async () => {
    await db(mem, `return 1`);
    // cần có người có điểm: mở lại lượt cho An? An đã bị hủy lượt; cho Bình có điểm trực tiếp bằng quyền admin
    await db(adm, `await I.F.set(I.R('attempts/envelope/m02/a1'), { startedAt: Date.now() - 5000, finishedAt: Date.now(), score: 120, detail: 'seed' }); return 1`);
    await W(adm, '[data-act=finalize]'); await sleep(800); await adm.click('[data-act=finalize]');
    await confirmOk(adm, 'Tiếp tục'); await W(adm, '.scrim input'); await adm.type('.scrim input', 'CHỐT'); await sleep(300);
    await adm.evaluate(() => [...document.querySelectorAll('.scrim button')].find((b) => /Chốt kết quả/.test(b.textContent))?.click());
    await WF(mem, () => true); await sleep(1500);
    await mem.evaluate(() => (location.hash = '#/rank')); await W(mem, '.rk-final'); assert.match(await mem.$eval('.rk-final', (e) => e.innerText), /đã chốt/i);
    await mem.screenshot({ path: OUT + '/rank-final.png' });
  });
  console.log('lỗi admin:', adm.errors, 'lỗi member:', mem.errors);
} catch (e) { bad++; console.log('✗ NGHIÊM TRỌNG', e.stack || e.message); } finally { await env.close(); }
process.exit(bad ? 1 : 0);
