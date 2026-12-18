// Tab "Kiểm tra bảo mật": chạy bộ phép thử thật và in bảng đạt/không đạt.
import { h } from '../util.js';
import { head } from './admin-lib.js';
import { runSecurityChecks } from './admin-secchecks.js';

const ICON = { pass: '✓', fail: '✕', skip: '–' };
const LABEL = { pass: 'Đạt', fail: 'Không đạt', skip: 'Bỏ qua' };

export default function securityTab() {
  let running = false, results = [], progress = '', alive = true, raf = 0;
  const useTemp = h('input', { type: 'checkbox', 'aria-label': 'Tạo trò thử tạm thời' });
  const runBtn = h('button.btn.block', { dataset: { act: 'runsec' }, onclick: run }, 'Chạy kiểm tra');
  const summary = h('div.sec-summary', { role: 'status', 'aria-live': 'polite' });
  const box = h('div');

  function draw() {
    raf = 0; if (!alive) return;
    const done = results.filter((r) => r.status !== 'skip'); const pass = done.filter((r) => r.status === 'pass').length; const fail = done.length - pass;
    const skips = results.length - done.length;
    summary.className = 'sec-summary' + (running ? ' run' : results.length ? (fail ? ' bad' : ' ok') : '');
    summary.dataset.state = running ? 'running' : results.length ? (fail ? 'fail' : 'pass') : 'idle';
    summary.replaceChildren(...(running ? [h('b', 'Đang chạy…'), h('span', ` ${done.length} phép thử xong · ${progress}`)]
      : results.length ? [h('b', fail ? `${fail} phép thử KHÔNG đạt` : `Tất cả ${done.length}/${done.length} đạt`), h('span', fail ? ` · ${pass}/${done.length} đạt` : ' · Rules đang chặn đúng như thiết kế'), skips ? h('small', ` · ${skips} bỏ qua`) : null]
        : [h('span.muted', 'Chưa chạy. Phép thử mất khoảng 10–30 giây.')]));
    const groups = []; const map = new Map();
    for (const r of results) { if (!map.has(r.group)) { const g = { name: r.group, rows: [] }; map.set(r.group, g); groups.push(g); } map.get(r.group).rows.push(r); }
    box.replaceChildren(...groups.map((g) => h('section.adm-block', h('h3.adm-h2', g.name),
      h('ul.sec-list', g.rows.map((r) => h('li.sec-row.' + r.status, { dataset: { status: r.status } }, h('span.sec-ic', { 'aria-label': LABEL[r.status] }, ICON[r.status]), h('div.grow', h('div.sec-name', r.name), h('div.sec-detail', r.detail)), h('span.sec-tag', LABEL[r.status])))))));
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };

  async function run() {
    if (running) return;
    running = true; results = []; progress = ''; runBtn.disabled = true; runBtn.classList.add('busy'); draw();
    try { results = await runSecurityChecks({ useTempGame: useTemp.checked, onUpdate: (r, p) => { results = r.slice(); progress = p; schedule(); } }); }
    catch (e) { results.push({ group: 'Lỗi', name: 'Không chạy được bộ kiểm tra', status: 'fail', detail: String(e.message || e) }); }
    running = false; runBtn.disabled = false; runBtn.classList.remove('busy'); draw();
  }

  const el = h('div.adm-panel', head('An toàn', 'Kiểm tra bảo mật', 'Chạy các phép thử THẬT lên Firebase đang cấu hình để chắc chắn Rules chặn đúng.'),
    h('div.card.flat.adm-how', h('p.small', 'Bộ kiểm tra tạo hai thành viên thử (zz1, zz2) và một “người lạ” trên phiên Firebase riêng, thử đọc/ghi những thứ họ KHÔNG được phép, rồi xóa sạch dữ liệu thử. Dữ liệu thật không bị đụng tới; mã thử chỉ nằm trong bộ nhớ.'),
      h('label.adm-check', useTemp, h('span', 'Tạo một trò thử tạm thời (hiện vài giây ở trang người chơi) để thử luật lượt chơi khi chưa có trò nào đang mở.'))),
    runBtn, summary, box);
  draw();
  return { el, update() {}, destroy() { alive = false; cancelAnimationFrame(raf); } };
}
