// Kiểm thử đầu-cuối khu vực Admin trên trình duyệt thật + máy chủ mô phỏng Firebase áp Rules thật.
// Chạy: node tests/e2e/admin.mjs [thư-mục-ảnh]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { startEnv, sleep, credsFor } from './lib.mjs';
import { FIREBASE } from '../../js/config.js';
import { ASSETS } from '../../js/assets.js';

const out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const shot = async (page, name) => { if (out) await page.screenshot({ path: `${out}/${name}.png` }); };
const log = (m) => console.log('  ✓ ' + m);
const dbHost = new URL(FIREBASE.databaseURL).host;

const env = await startEnv();
const rpc = async (o) => (await fetch(env.base + '/__rtdb/rpc', { method: 'POST', body: JSON.stringify(o) })).json();
const raw = async () => (await env.api('raw')).data;

/** Cho trang đóng vai REST của Firebase: chuyển GET/PUT .json không token thành RPC không token (vẫn áp Rules thật). */
async function installRest(page) {
  page.removeAllListeners('request');
  page.on('request', async (rq) => {
    const u = new URL(rq.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,PUT,DELETE,OPTIONS', 'access-control-allow-headers': '*' };
    if (u.host === dbHost) {
      if (rq.method() === 'OPTIONS') return rq.respond({ status: 204, headers: cors });
      const path = decodeURIComponent(u.pathname).replace(/\.json$/, '');
      const op = rq.method() === 'GET' ? { op: 'get', path } : { op: 'set', path, value: JSON.parse(rq.postData() || 'null') };
      const r = await rpc(op);
      return rq.respond({ status: r.error ? 401 : 200, contentType: 'application/json', headers: cors, body: JSON.stringify(r.error ? { error: 'Permission denied' } : (r.value ?? null)) });
    }
    if (u.hostname === 'firebasestorage.googleapis.com') return rq.respond({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#a3281f"/></svg>' });
    if (/^https?:\/\/(?!localhost)/.test(rq.url())) return rq.abort();
    return rq.continue();
  });
}
const clickText = async (page, sel, text, { exact = false } = {}) => {
  const ok = await page.evaluate((sel, text, exact) => {
    const el = [...document.querySelectorAll(sel)].find((e) => !e.closest('[hidden]') && (exact ? e.textContent.trim() === text : e.textContent.includes(text)));
    if (!el) return false; el.click(); return true;
  }, sel, text, exact);
  assert.ok(ok, `không thấy nút "${text}" (${sel})`);
};
const tab = async (page, id) => { await page.click(`.adm-tabs [data-tab=${id}]`); await sleep(250); };
const typeIn = async (page, sel, text) => { await page.$eval(sel, (e) => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); }); if (text) await page.type(sel, text); };
const closeSheets = async (page) => { await page.keyboard.press('Escape'); await sleep(350); };
const stubClipboard = (page) => page.evaluate(() => { window.__clip = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__clip.push(t); } } }); });

try {
  const s = await env.seed({ names: ['Nguyễn An', 'Trần Bình', 'Lê Chi'], wishes: true });
  const page = await env.page(390, 844);
  await installRest(page);
  await stubClipboard(page);

  console.log('Cổng đăng nhập');
  await page.goto(env.base + '/#/admin'); await page.waitForSelector('.adm-gate-card');
  await shot(page, '01-gate');
  // tài khoản đăng nhập được nhưng không phải admin (thành viên có mã)
  const mc = credsFor(s.members[0].code);
  await page.type('.adm-gate input[type=email]', mc.email); await page.type('.adm-gate input[type=password]', mc.password);
  await page.click('.adm-gate button[type=submit]');
  await page.waitForFunction(() => document.querySelector('.adm-notice')?.textContent.includes('/admins'));
  await shot(page, '02-gate-notadmin');
  log('tài khoản không phải admin: báo rõ "chưa nằm trong /admins" kèm hướng dẫn');
  await typeIn(page, '.adm-gate input[type=email]', 'admin@test.vn'); await typeIn(page, '.adm-gate input[type=password]', 'sai-mat-khau');
  await page.click('.adm-gate button[type=submit]');
  await page.waitForFunction(() => document.querySelector('.adm-gate .err')?.textContent.length > 3);
  log('mật khẩu sai: hiện lỗi tiếng Việt: ' + await page.$eval('.adm-gate .err', (e) => e.textContent));
  await typeIn(page, '.adm-gate input[type=password]', s.admin.password);
  await page.click('.adm-gate button[type=submit]');
  await page.waitForSelector('.adm-tabs');
  assert.equal((await page.$$('.adm-tabs button')).length, 7);
  log('đăng nhập admin: có 7 tab');

  console.log('Tab Thành viên');
  await page.waitForSelector('.adm-item[data-mid=m03]');
  assert.equal((await page.$$('.adm-list > .adm-item')).length, 3);
  await shot(page, '10-members');
  await page.type('.adm-add input', 'Phạm Dũng');
  await page.click('.adm-add button[type=submit]');
  await page.waitForSelector('.sheet .cc-code');
  const code4 = await page.$eval('.sheet .cc-code', (e) => e.textContent);
  assert.match(code4, /^LOC-[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  await shot(page, '11-created');
  await page.click('.sheet .adm-cc button'); await sleep(100);
  assert.equal(await page.evaluate(() => window.__clip.at(-1)), code4);
  log('tạo thành viên: hiện mã và nút sao chép đúng mã');
  await closeSheets(page);
  let db = await raw();
  assert.equal(db.members.m04.name, 'Phạm Dũng'); assert.equal(db.adminOnly.codes.m04.code, code4);
  // mã dùng được ở phiên khác (ngữ cảnh ẩn danh để không chung localStorage)
  const ctx = await env.browser.createBrowserContext();
  const p2 = await ctx.newPage(); await p2.setViewport({ width: 390, height: 844 }); await p2.goto(env.base + '/');
  await env.login(p2, code4); await p2.waitForSelector('.wish-form', { timeout: 8000 });
  log('mã mới đăng nhập được ở trang người chơi (đến bước viết lời chúc)');
  await p2.close(); await ctx.close();
  // hàng loạt
  await page.click('.adm-add .link-btn');
  await page.type('.sheet textarea', 'Hoàng Em\nVũ Phong\n\nHoàng Em\nĐỗ Quyên');
  await page.click('.sheet .btn.block');
  await page.waitForFunction(() => document.querySelectorAll('.sheet .adm-cards .adm-cc').length === 3, { timeout: 30000 });
  await shot(page, '12-bulk');
  db = await raw();
  assert.deepEqual(Object.keys(db.members).sort(), ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07']);
  assert.equal(new Set(Object.values(db.adminOnly.codes).map((c) => c.code)).size, 7);
  log('thêm hàng loạt: 3 người (bỏ dòng trống/trùng), mid tuần tự không đè nhau');
  await closeSheets(page);
  // thẻ mã
  await clickText(page, '.adm-seg button', 'Thẻ mã'); await sleep(200);
  assert.equal((await page.$$('.adm-print-area .adm-cc')).length, 7);
  await clickText(page, '.adm-print-area button', 'Sao chép tất cả'); await sleep(100);
  const all = await page.evaluate(() => window.__clip.at(-1)).then((t) => t.split('\n'));
  assert.equal(all.length, 7); assert.ok(all.every((l) => /^.+: LOC-[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(l)));
  assert.ok(all.includes('Nguyễn An: ' + s.members[0].code));
  await shot(page, '13-cards');
  await page.emulateMediaType('print'); await sleep(200);
  assert.equal(await page.$eval('.adm-tabs', (e) => getComputedStyle(e).display), 'none');
  await shot(page, '14-print'); await page.emulateMediaType('screen');
  log('thẻ mã: 7 thẻ, sao chép toàn bộ "Tên: mã", CSS in ẩn phần điều hướng');
  await clickText(page, '.adm-seg button', 'Danh sách');
  // quản lý một thành viên
  await page.click('.adm-item[data-mid=m02] button'); await page.waitForSelector('.sheet .cc-code');
  const old2 = await page.$eval('.sheet .cc-code', (e) => e.textContent); assert.equal(old2, s.members[1].code);
  await clickText(page, '.sheet button', 'Cấp lại mã'); await page.waitForSelector('.sheet .sheet button.btn.danger, .scrim ~ .scrim .btn.danger, .modal-center .btn.danger');
  await shot(page, '15-reissue-confirm');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Cấp mã mới').click());
  await page.waitForFunction((o) => { const c = document.querySelector('.sheet .cc-code'); return c && c.textContent !== o && /^LOC-/.test(c.textContent); }, {}, old2);
  const new2 = await page.$eval('.sheet .cc-code', (e) => e.textContent);
  const oc = credsFor(old2); const si = await rpc({ op: 'signIn', email: oc.email, password: oc.password });
  assert.ok((await rpc({ op: 'get', token: si.token, path: 'members' })).error, 'mã cũ phải mất quyền');
  const nc = credsFor(new2); const si2 = await rpc({ op: 'signIn', email: nc.email, password: nc.password });
  assert.ok(!(await rpc({ op: 'get', token: si2.token, path: 'members' })).error, 'mã mới phải có quyền');
  log('cấp lại mã: mã cũ mất hiệu lực, mã mới đọc được dữ liệu');
  await clickText(page, '.sheet button', 'Khóa tài khoản'); await page.waitForSelector('.modal-center .btn.danger');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Khóa').click());
  await page.waitForFunction(() => document.querySelector('.sheet')?.textContent.includes('Mở khóa'));
  assert.equal((await raw()).members.m02.disabled, true);
  await clickText(page, '.sheet button', 'Mở khóa'); await sleep(500);
  assert.equal((await raw()).members.m02.disabled, undefined);
  await typeIn(page, '.sheet input[aria-label="Tên mới"]', 'Trần Bình Nguyên'); await clickText(page, '.sheet button', 'Lưu tên'); await sleep(500);
  assert.equal((await raw()).members.m02.name, 'Trần Bình Nguyên');
  log('khóa/mở khóa/đổi tên hoạt động');
  await closeSheets(page);
  // xóa m07 (xác nhận gõ tên)
  await page.click('.adm-item[data-mid=m07] button'); await page.waitForSelector('.sheet .cc-code');
  await clickText(page, '.sheet button', 'Xóa thành viên'); await page.waitForSelector('.modal-center input');
  const delBtn = async () => page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Xóa vĩnh viễn').disabled);
  assert.equal(await delBtn(), true);
  await page.type('.modal-center input', 'Đỗ Quyên'); assert.equal(await delBtn(), false);
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Xóa vĩnh viễn').click());
  await page.waitForFunction(() => !document.querySelector('.adm-item[data-mid=m07]'));
  db = await raw(); assert.ok(!db.members.m07 && !db.adminOnly.codes.m07);
  log('xóa thành viên: bắt buộc gõ đúng tên; dữ liệu/mã đã xóa');
  await sleep(400);

  console.log('Tab Lịch & sự kiện');
  await tab(page, 'schedule'); await page.waitForSelector('.adm-item[data-gid=memory]');
  await shot(page, '20-schedule');
  assert.equal((await page.$$('.adm-item[data-gid]')).length, 5);
  await typeIn(page, '.adm-form input[aria-label="Địa danh"]', 'Huế'); await typeIn(page, '.adm-form input[aria-label="Ngân sách"]', '600000');
  await clickText(page, '.adm-form button', 'Lưu sự kiện'); await sleep(500);
  db = await raw(); assert.equal(db.config.event.place, 'Huế'); assert.equal(db.config.event.budget, 600000);
  // sự kiện sai: kết thúc trước bắt đầu
  await page.$eval('input[aria-label="Giờ kết thúc"]', (e) => { e.value = '2020-01-01T00:00'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await clickText(page, '.adm-form button', 'Lưu sự kiện'); await sleep(200);
  assert.match(await page.$eval('.adm-form .err', (e) => e.textContent), /sau giờ bắt đầu/);
  assert.equal((await raw()).config.event.endAt, db.config.event.endAt);
  log('sự kiện: lưu đúng; chặn kết thúc trước bắt đầu (không ghi)');
  // trò chơi: sửa memory, đổi maxScore -> cảnh báo
  await page.click('.adm-item[data-gid=memory] [data-act=edit]'); await page.waitForSelector('.sheet form');
  await typeIn(page, '.sheet input[aria-label="Điểm tối đa"]', '250');
  assert.match(await page.$eval('.sheet .warn', (e) => e.textContent), /mặc định/);
  await shot(page, '21-game-sheet');
  await page.select('.sheet select', '4'); await clickText(page, '.sheet button[type=submit]', 'Lưu trò chơi'); await sleep(600);
  db = await raw(); assert.equal(db.config.games.memory.maxScore, 250); assert.equal(db.config.games.memory.maxAttempts, 4);
  // khôi phục lại 300
  await page.click('.adm-item[data-gid=memory] [data-act=edit]'); await page.waitForSelector('.sheet form');
  await typeIn(page, '.sheet input[aria-label="Điểm tối đa"]', '300'); await page.select('.sheet select', '3');
  await typeIn(page, '.sheet input[aria-label="Giờ đóng"]', ''); // xóa
  await page.$eval('.sheet input[aria-label="Giờ đóng"]', (e) => { e.value = '2001-01-01T00:00'; });
  await clickText(page, '.sheet button[type=submit]', 'Lưu trò chơi'); await sleep(200);
  assert.match(await page.$eval('.sheet .err', (e) => e.textContent), /Giờ đóng phải sau giờ mở/);
  await closeSheets(page);
  // bật/tắt
  await page.click('.adm-item[data-gid=catch] [data-act=toggle]'); await sleep(500);
  assert.equal((await raw()).config.games.catch.enabled, false);
  await page.click('.adm-item[data-gid=catch] [data-act=toggle]'); await sleep(500);
  assert.equal((await raw()).config.games.catch.enabled, true);
  log('trò chơi: sửa/cảnh báo điểm tối đa/kiểm tra giờ đóng/bật-tắt');
  // giải thưởng
  const rowsBefore = (await page.$$('.adm-prow')).length;
  await clickText(page, '.adm-block button', 'Thêm dòng');
  assert.equal((await page.$$('.adm-prow')).length, rowsBefore + 1);
  await page.$eval('.adm-prow:last-child input[aria-label^="Thưởng"]', (e) => { e.value = '500000'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.ok(await page.$eval('.adm-total', (e) => e.classList.contains('bad')), 'vượt ngân sách phải cảnh báo');
  await shot(page, '22-prizes-over');
  await clickText(page, 'button', 'Lưu giải thưởng'); await sleep(600);
  db = await raw(); assert.equal(Object.keys(db.config.prizes).length, rowsBefore + 1);
  await page.click('.adm-prow:last-child .adm-x'); await clickText(page, 'button', 'Lưu giải thưởng'); await sleep(600);
  assert.equal(Object.keys((await raw()).config.prizes).length, rowsBefore);
  log('giải thưởng: thêm/xóa/lưu, cảnh báo vượt ngân sách');
  // nạp mẫu
  await clickText(page, '.adm-seed button', 'Nạp cấu hình mẫu'); await page.waitForSelector('.modal-center .btn');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent.includes('Nạp mẫu')).click()); await sleep(700);
  db = await raw(); assert.equal(db.config.event.place, 'Hà Nội'); assert.equal(db.config.games.memory.maxScore, 300);
  log('nạp cấu hình mẫu (có xác nhận) ghi đè đúng');
  // dựng lại lịch "đang mở" cho các phần sau
  const now = Date.now(); const H = 3600000; db = await raw();
  for (const id of Object.keys(db.config.games)) { db.config.games[id].openAt = now - H; db.config.games[id].closeAt = now + 30 * H; }
  db.config.event.startAt = now - 2 * H; db.config.event.endAt = now + 90 * H;
  // lượt chơi mẫu
  db.attempts = {
    memory: { m01: { a1: { startedAt: now - 3 * H, finishedAt: now - 3 * H + 60000, score: 290, detail: '8/8 cặp · 9 lượt · 60s' }, a2: { startedAt: now - 2 * H, finishedAt: now - 2 * H + 70000, score: 210, detail: '8/8 cặp' } }, m02: { a1: { startedAt: now - 2 * H, finishedAt: now - 2 * H + 90000, score: 180, detail: '7/8 cặp' } } },
    envelope: { m01: { a1: { startedAt: now - H, finishedAt: now - H + 1500, score: 120, detail: 'nhanh' } }, m03: { a1: { startedAt: now - H / 2 } } },
  };
  db.activity = { a1: { mid: 'm01', type: 'login', at: now - 5 * 60000 }, a2: { mid: 'm02', type: 'game_finish', game: 'memory', score: 180, at: now - 4 * 60000 }, a3: { mid: 'm03', type: 'wish', at: now - 3 * 60000 }, a4: { mid: 'm01', type: 'game_start', game: 'envelope', at: now - 2 * 60000 } };
  await env.api('raw', { data: db }); await sleep(600);

  console.log('Tab Theo dõi');
  await tab(page, 'watch'); await page.waitForSelector('.adm-item.lb');
  await shot(page, '30-watch');
  const order = await page.$$eval('.adm-item.lb .adm-name', (e) => e.slice(0, 2).map((x) => x.textContent));
  assert.equal(order[0], 'Nguyễn An'); // 290+120 điểm
  await page.click('.adm-item.lb[data-mid=m01] .lb-head'); await page.waitForSelector('.adm-item.lb.open .lb-games');
  await shot(page, '31-watch-open');
  assert.ok((await page.$eval('.adm-item.lb.open', (e) => e.textContent)).includes('a1: 1p00s'));
  assert.ok(await page.$('.adm-item.att.sus[data-key="memory/m01/a1"]'), 'lượt 290/300 phải bị tô nghi vấn');
  assert.ok(!(await page.$('.adm-item.att.sus[data-key="memory/m01/a2"]')));
  assert.ok(await page.$('.adm-item.att.sus[data-key="envelope/m01/a1"]'), 'xong 1,5s (minMs 2s) phải nghi vấn');
  log('xếp hạng trực tiếp, thời lượng từng lượt, cờ nghi vấn (điểm ≥95%, quá nhanh)');
  const feed = await page.$$eval('.adm-feed li span', (e) => e.map((x) => x.textContent));
  assert.ok(feed.includes('Nguyễn An vừa đăng nhập') && feed.includes('Trần Bình Nguyên hoàn thành Lật thẻ Tết: 180 điểm'), feed.join('|'));
  log('luồng hoạt động tiếng Việt: ' + feed.slice(0, 2).join(' / '));
  await page.click('.adm-item.att[data-key="memory/m01/a1"] [data-act=void]'); await page.waitForSelector('.modal-center .btn.danger');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Hủy lượt').click()); await sleep(600);
  assert.equal((await raw()).attempts.memory.m01.a1.voided, true);
  assert.ok(await page.$('.adm-item.att.voided[data-key="memory/m01/a1"]'));
  const best = await page.$eval('.adm-item.lb[data-mid=m01] .lb-score b', (e) => e.textContent.replace(/\D/g, ''));
  assert.equal(best, '330'); // 210 + 120 sau khi hủy a1 (290)
  await page.click('.adm-item.att[data-key="memory/m01/a1"] [data-act=void]'); await sleep(500);
  assert.equal((await raw()).attempts.memory.m01.a1.voided, undefined);
  log('hủy lượt (điểm xếp hạng cập nhật) và khôi phục');
  await page.click('.adm-item.att[data-key="memory/m02/a1"] [data-act=delete]'); await page.waitForSelector('.modal-center .btn.danger');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Xóa lượt').click()); await sleep(600);
  assert.ok(!(await raw()).attempts.memory.m02);
  log('xóa lượt để cấp lại');
  await page.select('.adm-filters select:first-child', 'envelope'); await sleep(150);
  assert.equal((await page.$$('.adm-item.att')).length, 2);

  console.log('Tab Lời chúc');
  await tab(page, 'wishes'); await page.waitForSelector('.adm-item.wish');
  await shot(page, '40-wishes');
  const nW = (await page.$$('.adm-item.wish')).length; assert.ok(nW >= 2);
  assert.ok(await page.$('.adm-item.wish .adm-photo img'));
  await page.click('.adm-item.wish[data-mid=m02] [data-act=hide]'); await sleep(500);
  assert.equal((await raw()).moderation.hidden.m02, true); assert.ok(await page.$('.adm-item.wish.hidden[data-mid=m02]'));
  await page.click('.adm-item.wish[data-mid=m02] [data-act=hide]'); await sleep(500);
  assert.ok(!(await raw()).moderation?.hidden?.m02);
  await page.click('.adm-item.wish[data-mid=m03] [data-act=delete]'); await page.waitForSelector('.modal-center .btn.danger');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Xóa').click()); await sleep(600);
  assert.ok(!(await raw()).wishes.m03);
  log('lời chúc: ẩn/hiện, xóa có xác nhận');

  console.log('Tab Tài nguyên');
  await tab(page, 'assets'); await page.waitForSelector('.adm-item.as');
  assert.equal((await page.$$('.adm-item.as')).length, Object.keys(ASSETS).length);
  await sleep(600); await shot(page, '50-assets');
  assert.equal((await page.$$('.adm-item.as.miss')).length, Object.values(ASSETS).filter((a) => !a.path).length);
  log(`tài nguyên: ${Object.keys(ASSETS).length} khóa, đánh dấu khóa chưa có ảnh`);

  console.log('Tab Kết thúc');
  await tab(page, 'finish'); await page.waitForSelector('[data-act=finalize]');
  await shot(page, '60-finish');
  await page.type('.adm-panel input[aria-label="Lời nhắn khi khóa"]', 'Hẹn gặp lại năm sau'); await page.click('[data-act=lock]');
  await page.waitForSelector('.modal-center .btn.danger'); await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Khóa').click()); await sleep(600);
  db = await raw(); assert.equal(db.state.locked, true); assert.equal(db.state.message, 'Hẹn gặp lại năm sau');
  await page.click('[data-act=lock]'); await sleep(600); assert.equal((await raw()).state.locked, false);
  log('khóa/mở khóa kèm lời nhắn');
  await page.click('[data-act=finalize]'); await page.waitForSelector('.modal-center .btn.danger');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Tiếp tục').click());
  await page.waitForSelector('.modal-center input');
  await sleep(300); await shot(page, '61-finalize-step2');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Chốt kết quả').disabled), true);
  await page.type('.modal-center input', 'chốt');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Chốt kết quả').click());
  await page.waitForSelector('[data-act=copycsv]'); await sleep(300);
  db = await raw();
  assert.ok(db.final.ranking.length >= 2 && db.state.locked === true);
  assert.equal(db.final.ranking[0].name, 'Nguyễn An'); assert.equal(db.final.ranking[0].rank, 1);
  assert.ok(!/LOC-|code/.test(JSON.stringify(db.final)), 'snapshot không được chứa mã đăng nhập');
  assert.ok(db.final.ranking[0].perGame.memory > 0 && db.final.total > 0);
  await shot(page, '62-final');
  await page.click('[data-act=copycsv]'); await sleep(100);
  const csv = await page.evaluate(() => window.__clip.at(-1));
  assert.ok(csv.startsWith('Hạng,Tên,Điểm,Thưởng\n1,Nguyễn An,')); log('chốt xếp hạng 2 bước; CSV: ' + csv.split('\n').slice(0, 2).join(' | '));
  await page.click('[data-act=clear]'); await page.waitForSelector('.modal-center .btn.danger');
  await page.evaluate(() => [...document.querySelectorAll('.modal-center .btn')].find((b) => b.textContent === 'Xóa kết quả chốt').click()); await sleep(600);
  assert.ok(!(await raw()).final); log('mở lại (xóa kết quả chốt)');
  await page.click('[data-act=lock]'); await sleep(600); // mở khóa lại để chạy kiểm tra bảo mật

  console.log('Tab Kiểm tra bảo mật');
  await tab(page, 'security'); await shot(page, '70-security-idle');
  await page.click('[data-act=runsec]');
  await page.waitForFunction(() => ['pass', 'fail'].includes(document.querySelector('.sec-summary')?.dataset.state), { timeout: 120000 });
  const res = await page.$$eval('.sec-row', (rs) => rs.map((r) => [r.dataset.status, r.querySelector('.sec-name').textContent, r.querySelector('.sec-detail').textContent]));
  await shot(page, '71-security-done');
  const bad = res.filter((r) => r[0] === 'fail'); const skipped = res.filter((r) => r[0] === 'skip');
  console.log(`  ${res.length - skipped.length - bad.length} đạt, ${bad.length} không đạt, ${skipped.length} bỏ qua`);
  for (const b of bad) console.log('   ✕', b[1], '→', b[2]);
  for (const b of skipped) console.log('   –', b[1], '→', b[2]);
  assert.equal(bad.length, 0, 'bộ kiểm tra bảo mật phải đạt hết');
  assert.match(await page.$eval('.sec-summary', (e) => e.textContent), /Tất cả \d+\/\d+ đạt/);
  assert.ok(res.length >= 50, 'số phép thử: ' + res.length);
  db = await raw();
  assert.ok(!db.members.zz1 && !db.members.zz2 && !db.wishes.zz1 && !db.adminOnly.codes.zz1 && !db.attempts?.memory?.zz1 && !db.attempts?.envelope?.zz1 && !db.presence?.zz1);
  assert.ok(!Object.values(db.authMap).some((m) => /^zz/.test(m)) && !Object.values(db.activity || {}).some((a) => /^zz/.test(a.mid)) && !db.config.games.zzcheck);
  log('bảo mật: tất cả đạt và dữ liệu thử đã dọn sạch');

  // Bố cục desktop
  await page.close();
  const pd = await env.page(1100, 800, { mobile: false }); await installRest(pd);
  await pd.goto(env.base + '/#/admin'); await pd.waitForSelector('.adm-tabs');
  for (const t of ['members', 'watch', 'schedule']) { await tab(pd, t); await sleep(500); await shot(pd, `80-desktop-${t}`); }
  console.log('lỗi trình duyệt:', [...page.errors, ...pd.errors].length ? [...page.errors, ...pd.errors] : 'không');
  assert.equal([...page.errors, ...pd.errors].length, 0);
  console.log('ADMIN E2E: OK');
} catch (e) {
  console.error('THẤT BẠI:', e);
  for (const p of env.pages) if (p.errors?.length) console.error('lỗi trang:', p.errors);
  process.exitCode = 1;
  try { const p = env.pages[0]; if (out && p) await p.screenshot({ path: out + '/zz-failure.png' }); } catch { /* */ }
} finally { await env.close(); }
