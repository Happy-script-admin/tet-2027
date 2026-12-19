// Tab "Thành viên": danh sách, thêm (một/hàng loạt), thẻ mã để chia sẻ/in, cấp lại mã, khóa/mở, đổi tên, xóa.
import { h, store } from '../util.js';
import { onStore, adminCreateMember, adminReissueCode, adminSetDisabled, adminRenameMember, adminSetLuck, adminDeleteMember } from '../db.js';
import { openSheet, confirmDialog, avatar, toast } from '../ui.js';
import { computeLeaderboard } from '../scoring.js';
import { act, copyText, errText, ago, head, empty, loading, chip, scheduler, typedConfirm } from './admin-lib.js';

const siteUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');

/** Thẻ phong bao có mã: dùng để xem, chia sẻ, in. */
export function codeCard(name, code, { copy = true } = {}) {
  return h('div.adm-cc',
    h('div.cc-top', h('span.seal', 'L'), h('div', h('b', 'HAPPY LỘC XUÂN'), h('small', 'Tết Đinh Mùi 2027'))),
    h('div.cc-name', name),
    h('div.cc-code', { 'aria-label': 'Mã đăng nhập' }, code || '—'),
    h('div.cc-foot', 'Vào trang và nhập mã này để mở phong bao.', h('br'), h('span', siteUrl())),
    copy && code && h('button.btn.small.gold.adm-noprint', { onclick: () => copyText(code, `Đã sao chép mã của ${name}`) }, 'Sao chép mã'));
}

export default function membersTab({ S }) {
  let mode = store.get('adm.mview', 'list');
  const stats = h('div.adm-stats');
  const listBox = h('div');
  const mkSeg = (id, label) => h('button', { type: 'button', role: 'tab', dataset: { seg: id }, onclick: () => { mode = id; store.set('adm.mview', id); draw(); } }, label);
  const seg = h('div.adm-seg.adm-noprint', { role: 'tablist' }, mkSeg('list', 'Danh sách'), mkSeg('cards', 'Thẻ mã'));

  // ───── Thêm một người ─────
  const nameIn = h('input.input', { type: 'text', maxlength: 40, placeholder: 'Tên hiển thị, ví dụ: Nguyễn An', autocomplete: 'off', 'aria-label': 'Tên thành viên mới' });
  const addBtn = h('button.btn', { type: 'submit', style: { flex: 'none' } }, 'Tạo mã');
  const addForm = h('form.adm-add', { onsubmit: async (e) => {
    e.preventDefault();
    const name = nameIn.value.trim();
    if (!name) { toast('Hãy nhập tên thành viên.', 'bad'); nameIn.focus(); return; }
    const r = await act(addBtn, () => adminCreateMember(name));
    if (r.ok) { nameIn.value = ''; resultSheet([{ name, code: r.value.code }], 'Đã tạo thành viên'); }
  } }, h('div.row', { style: { gap: '10px', alignItems: 'stretch' } }, h('div.grow', nameIn), addBtn));
  const addCard = h('div.card.adm-noprint', h('span.eyebrow', 'Thêm thành viên'),
    h('div', { style: { marginTop: '10px' } }, addForm),
    h('div.row.between', { style: { marginTop: '10px' } }, h('p.help', { style: { margin: 0 } }, 'Mỗi người một mã riêng, chỉ hiện ở đây.'),
      h('button.link-btn.small', { type: 'button', onclick: bulkSheet }, 'Thêm hàng loạt')));

  // ───── Danh sách / thẻ mã ─────
  const rows = () => {
    const lb = computeLeaderboard({ members: S.members, attempts: S.attempts, games: S.config.games, prizes: S.config.prizes });
    const tot = Object.fromEntries(lb.map((r) => [r.mid, r.total]));
    return Object.entries(S.members).map(([mid, m]) => ({ mid, m, total: tot[mid] ?? 0 })).sort((a, b) => a.mid.localeCompare(b.mid));
  };
  const code = (mid) => S.adminOnly?.codes?.[mid]?.code || '';

  function drawStats() {
    const ms = Object.keys(S.members);
    const online = ms.filter((mid) => S.presence?.[mid]?.online === true).length;
    const wished = ms.filter((mid) => S.wishes?.[mid]).length;
    stats.replaceChildren(chip('thành viên', ms.length), chip('đang online', online, online ? 'on' : ''), chip('đã viết lời chúc', wished));
  }

  function item({ mid, m, total }) {
    const online = S.presence?.[mid]?.online === true;
    const pr = S.presence?.[mid];
    const logins = m.loginCount || 0;
    const meta = [mid, logins ? `đăng nhập ${logins} lần` : 'chưa đăng nhập', m.lastLoginAt ? `gần nhất ${ago(m.lastLoginAt)}` : null].filter(Boolean).join(' · ');
    return h('li.adm-item' + (m.disabled ? '.off' : ''), { dataset: { mid } },
      avatar(m.name, mid),
      h('div.grow',
        h('div.adm-name', m.name, m.disabled && h('span.pill.closed', 'Đã khóa'), !m.disabled && online && h('span.pill.open', 'Online')),
        h('div.adm-meta', meta),
        h('div.adm-meta', S.wishes?.[mid] ? 'Đã có lời chúc' : h('span.warn', 'Chưa viết lời chúc'), ` · ${total} điểm`, !online && pr?.lastSeen ? ` · thấy lúc ${ago(pr.lastSeen)}` : '')),
      h('button.btn.small.paper', { onclick: () => memberSheet(mid) }, 'Mã & quản lý'));
  }

  function draw() {
    for (const b of seg.children) { const on = b.dataset.seg === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }
    drawStats();
    if (!S.loaded.members) { listBox.replaceChildren(loading('Đang tải danh sách…')); return; }
    const rs = rows();
    if (!rs.length) { listBox.replaceChildren(empty('Chưa có thành viên nào.', 'Nhập tên ở khung phía trên để tạo mã đầu tiên.')); return; }
    if (mode === 'cards') { listBox.replaceChildren(cardsView(rs)); return; }
    listBox.replaceChildren(h('ul.adm-list', rs.map(item)));
  }

  function cardsView(rs) {
    const withCode = rs.filter((r) => code(r.mid));
    const miss = rs.length - withCode.length;
    const all = withCode.map((r) => `${r.m.name}: ${code(r.mid)}`).join('\n');
    return h('div.adm-print-area',
      h('div.adm-noprint.stack', { style: { '--gap': '10px', marginBottom: '14px' } },
        h('p.muted.small', 'Mã đăng nhập là bí mật: chỉ gửi riêng cho từng người. Nút In sẽ in riêng các thẻ (ẩn mọi phần khác).'),
        h('div.row', { style: { flexWrap: 'wrap' } },
          h('button.btn.small', { onclick: () => copyText(all, `Đã sao chép ${withCode.length} mã`), disabled: !withCode.length }, 'Sao chép tất cả'),
          h('button.btn.small.paper', { onclick: () => window.print(), disabled: !withCode.length }, 'In thẻ')),
        miss > 0 && h('p.small.warn', `${miss} người chưa có mã trong hệ thống (bấm “Mã & quản lý” ở danh sách để cấp mã).`)),
      withCode.length ? h('div.adm-cards', withCode.map((r) => codeCard(r.m.name, code(r.mid)))) : empty('Chưa có mã nào để hiển thị.'));
  }

  // ───── Hộp thoại ─────
  function resultSheet(list, title) {
    const all = list.map((x) => `${x.name}: ${x.code}`).join('\n');
    const sh = openSheet(h('div.stack',
      h('span.eyebrow', 'Ghi lại ngay'), h('h3.title-l', title),
      h('p.muted.small', 'Mã này xem lại được trong tab Thành viên, nhưng hãy gửi riêng cho từng người.'),
      list.map((x) => codeCard(x.name, x.code)),
      list.length > 1 && h('button.btn.small', { onclick: () => copyText(all, 'Đã sao chép tất cả mã') }, 'Sao chép tất cả'),
      h('button.btn.paper.block', { onclick: () => sh.close() }, 'Xong')));
  }

  async function waitForMember(mid, ms = 5000) {
    if (S.members[mid]) return;
    await new Promise((res) => { const un = onStore(() => { if (S.members[mid]) { un(); res(); } }); setTimeout(() => { un(); res(); }, ms); });
  }

  function bulkSheet() {
    const ta = h('textarea.textarea', { rows: 8, placeholder: 'Mỗi dòng một tên\nNguyễn An\nTrần Bình\nLê Chi', 'aria-label': 'Danh sách tên' });
    const prog = h('p.small.muted', { 'aria-live': 'polite' });
    const out = h('div.stack');
    const go = h('button.btn.block', { type: 'button' }, 'Tạo mã cho tất cả');
    const names = () => [...new Set(ta.value.split(/\r?\n/).map((s) => s.trim().slice(0, 40)).filter(Boolean))];
    ta.addEventListener('input', () => { prog.textContent = names().length ? `${names().length} tên sẽ được tạo.` : ''; });
    go.addEventListener('click', async () => {
      const list = names();
      if (!list.length) { toast('Hãy dán ít nhất một tên.', 'bad'); return; }
      if (list.length > 60) { toast('Tối đa 60 tên mỗi lần.', 'bad'); return; }
      const done = [];
      await act(go, async () => {
        ta.disabled = true;
        for (let i = 0; i < list.length; i++) {
          prog.textContent = `Đang tạo ${i + 1}/${list.length}: ${list[i]}…`;
          try { const r = await adminCreateMember(list[i]); done.push({ name: list[i], code: r.code }); await waitForMember(r.mid); }
          catch (e) { prog.textContent = ''; out.replaceChildren(h('p.err', `Dừng ở “${list[i]}”: ${errText(e)}`)); break; }
        }
      });
      ta.disabled = false;
      if (done.length) {
        prog.textContent = `Đã tạo ${done.length}/${list.length}.`;
        out.append(h('button.btn.small', { onclick: () => copyText(done.map((x) => `${x.name}: ${x.code}`).join('\n'), 'Đã sao chép tất cả mã') }, 'Sao chép tất cả'),
          h('div.adm-cards', done.map((x) => codeCard(x.name, x.code))));
        ta.value = '';
      }
    });
    openSheet(h('div.stack', h('span.eyebrow', 'Thêm hàng loạt'), h('h3.title-l', 'Dán danh sách tên'), ta, prog, go, out));
  }

  function memberSheet(mid) {
    const m0 = S.members[mid]; if (!m0) return;
    const title = h('h3.title-l', m0.name);
    const status = h('div.adm-meta');
    const cardBox = h('div');
    const nameIn = h('input.input', { type: 'text', maxlength: 40, value: m0.name, 'aria-label': 'Tên mới' });
    const luckIn = h('input.input', { type: 'number', min: -100, max: 100, step: 1, value: String(S.memberLuck?.[mid] ?? 0), inputmode: 'numeric', 'aria-label': 'Lucky phần trăm' });
    const luckStatus = h('p.small.muted', '0% = xác suất gốc. Giá trị dương tăng may mắn, giá trị âm tăng độ khó.');
    const saveLuck = h('button.btn.small.gold', { type: 'button', onclick: async (e) => {
      const raw = luckIn.value.trim();
      const value = Number(raw);
      if (raw === '' || !Number.isInteger(value) || value < -100 || value > 100) {
        toast('Lucky phải là số nguyên từ -100 đến 100%.', 'bad'); luckIn.focus(); return;
      }
      const r = await act(e.currentTarget, () => adminSetLuck(mid, value), `Đã lưu Lucky ${value}%`);
      if (r.ok) {
        const member = S.members[mid];
        status.textContent = `${mid} · ${member?.disabled ? 'đang bị khóa' : 'đang hoạt động'} · Lucky ${value}%`;
        luckStatus.textContent = value === 0 ? 'Đã đặt về xác suất gốc (0%).' : `Lucky hiện tại: ${value}%. Mức này áp dụng cho lượt chơi tiếp theo.`;
      }
    } }, 'Lưu Lucky');
    const lockBtn = h('button.btn.paper.small');
    const drawMeta = () => {
      const m = S.members[mid]; if (!m) { sh.close(); return; }
      title.textContent = m.name;
      status.textContent = `${mid} · ${m.disabled ? 'đang bị khóa' : 'đang hoạt động'} · Lucky ${S.memberLuck?.[mid] ?? 0}%`;
      lockBtn.textContent = m.disabled ? 'Mở khóa' : 'Khóa tài khoản';
      cardBox.replaceChildren(code(mid) ? codeCard(m.name, code(mid)) : h('p.small.warn', 'Chưa có mã trong hệ thống cho người này. Hãy bấm “Cấp lại mã”.'));
    };
    const saveName = h('button.btn.small', { type: 'button', onclick: async (e) => {
      const v = nameIn.value.trim(); if (!v) { toast('Tên không được để trống.', 'bad'); return; }
      const r = await act(e.currentTarget, () => adminRenameMember(mid, v), 'Đã đổi tên');
      if (r.ok) setTimeout(drawMeta, 250);
    } }, 'Lưu tên');
    lockBtn.addEventListener('click', async () => {
      const m = S.members[mid]; const lock = !m.disabled;
      if (lock && !(await confirmDialog({ title: `Khóa ${m.name}?`, body: 'Người này sẽ không đọc/ghi được gì nữa và không còn trên bảng xếp hạng. Có thể mở khóa lại bất cứ lúc nào.', ok: 'Khóa', danger: true }))) return;
      const r = await act(lockBtn, () => adminSetDisabled(mid, lock), lock ? 'Đã khóa' : 'Đã mở khóa');
      if (r.ok) setTimeout(drawMeta, 250);
    });
    const reissue = h('button.btn.paper.small', { type: 'button', onclick: async (e) => {
      const m = S.members[mid];
      if (!(await confirmDialog({ title: `Cấp lại mã cho ${m.name}?`, body: 'Mã cũ sẽ MẤT HIỆU LỰC ngay: người này (nếu đang đăng nhập) sẽ bị mất quyền và phải dùng mã mới.', ok: 'Cấp mã mới', danger: true }))) return;
      const r = await act(e.currentTarget, () => adminReissueCode(mid));
      if (r.ok) { cardBox.replaceChildren(codeCard(m.name, r.value)); toast('Đã cấp mã mới. Mã cũ không còn dùng được.'); }
    } }, 'Cấp lại mã');
    const del = h('button.btn.small.danger', { type: 'button', onclick: async () => {
      const m = S.members[mid];
      const ok = await typedConfirm({ title: `Xóa ${m.name}?`, body: h('div', h('p', 'Sẽ xóa vĩnh viễn: hồ sơ, mã đăng nhập, lời chúc (kèm ảnh) và TOÀN BỘ lượt chơi/điểm của người này. Không hoàn tác được.'), h('p.small', 'Nếu chỉ muốn tạm ngừng, hãy dùng “Khóa tài khoản”.')), expect: m.name, ok: 'Xóa vĩnh viễn' });
      if (!ok) return;
      const r = await act(del, () => adminDeleteMember(mid), 'Đã xóa thành viên');
      if (r.ok) sh.close();
    } }, 'Xóa thành viên');
    const sh = openSheet(h('div.stack', { style: { '--gap': '16px' } },
      h('div.row', avatar(m0.name, mid), h('div.grow', title, status)),
      cardBox,
      h('div.stack', { style: { '--gap': '8px' } }, h('span.eyebrow', 'Đổi tên'), h('div.row', { style: { alignItems: 'stretch' } }, h('div.grow', nameIn), saveName)),
      h('div.stack', { style: { '--gap': '8px' } }, h('span.eyebrow', 'Lucky · tỷ lệ may mắn (%)'),
        h('div.row', { style: { alignItems: 'stretch' } }, h('div.grow', luckIn), saveLuck),
        luckStatus,
        h('p.help', '−100%: rất xui · 0%: mặc định · +100%: rất may. Áp dụng cho lượt chơi mới của tài khoản.')),
      h('div.row', { style: { flexWrap: 'wrap' } }, reissue, lockBtn),
      h('div.adm-danger', h('span.eyebrow', 'Vùng nguy hiểm'), del),
      h('button.btn.paper.block', { onclick: () => sh.close() }, 'Đóng')));
    drawMeta();
  }

  // ───── Lắp ráp ─────
  const el = h('div.adm-panel',
    head('Mời bạn bè', 'Thành viên', 'Mỗi người nhận một mã dạng LOC-XXXXX-XXXXX để vào xuân.'),
    stats, addCard, seg, listBox);
  const redraw = scheduler(draw, 150);
  draw();
  return { el, update: (keys) => { if (keys.some((k) => ['members', 'presence', 'adminOnly', 'luck', 'memberLuck', 'wishes', 'attempts', 'config', 'session'].includes(k))) redraw(); }, destroy: () => redraw.cancel() };
}
