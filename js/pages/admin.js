// Khu vực Admin (#/admin): cổng đăng nhập + các tab quản trị. Quyền thật do Firebase Rules quyết định.
import { h, store } from '../util.js';
import { S, onStore, loginAdmin, logout } from '../db.js';
import { withBusy } from '../ui.js';
import { scheduler } from './admin-lib.js';
import membersTab from './admin-members.js';
import scheduleTab from './admin-schedule.js';
import watchTab from './admin-watch.js';
import wishesTab from './admin-wishes.js';
import assetsTab from './admin-assets.js';
import finishTab from './admin-finish.js';
import securityTab from './admin-security.js';

const TABS = [
  ['members', 'Thành viên', membersTab], ['schedule', 'Lịch & sự kiện', scheduleTab], ['watch', 'Theo dõi', watchTab], ['wishes', 'Lời chúc', wishesTab],
  ['assets', 'Tài nguyên', assetsTab], ['finish', 'Kết thúc', finishTab], ['security', 'Bảo mật', securityTab],
];

export default function admin({ nav }) {
  const root = h('div.adm');
  let shell = null, mode = null;        // mode: 'gate' | 'shell'
  let unsub = null;

  // ───────── Cổng đăng nhập ─────────
  function gate(notAdmin) {
    const email = h('input.input', { type: 'email', autocomplete: 'username', placeholder: 'admin@example.com', 'aria-label': 'Email Admin', required: true });
    const pass = h('input.input', { type: 'password', autocomplete: 'current-password', placeholder: 'Mật khẩu', 'aria-label': 'Mật khẩu', required: true });
    const err = h('p.err', { role: 'alert' });
    const btn = h('button.btn.block', { type: 'submit' }, 'Vào khu quản trị');
    const note = h('div');
    const showNotAdmin = () => note.replaceChildren(h('div.card.flat.adm-notice', h('b', 'Đăng nhập được, nhưng tài khoản chưa nằm trong /admins.'),
      h('ol.small', h('li', 'Mở Firebase Console → Authentication → Users và sao chép “User UID” của tài khoản này.'), h('li', 'Vào Realtime Database, thêm nút admins/<UID> với giá trị true (kiểu boolean).'), h('li', 'Quay lại đây và đăng nhập lại.')),
      h('p.small.muted', 'Mục /admins chỉ sửa được thủ công trong Console, không có đường tắt nào trong ứng dụng, để người lạ không tự phong quyền được.')));
    if (notAdmin) showNotAdmin();
    const form = h('form.adm-gate-card', { onsubmit: async (e) => {
      e.preventDefault(); err.textContent = ''; note.replaceChildren();
      await withBusy(btn, async () => {
        try { const s = await loginAdmin(email.value.trim(), pass.value); if (s && !s.isAdmin) { showNotAdmin(); await logout(); } }
        catch (ex) { if (!ex.code) showNotAdmin(); else err.textContent = ['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password', 'auth/invalid-email'].includes(ex.code) ? 'Email hoặc mật khẩu chưa đúng.' : ex.message; }
      });
    } }, h('span.eyebrow', 'Khu vực chủ xị'), h('h1.title-l', { style: { margin: '8px 0 4px' } }, 'Đăng nhập quản trị'),
      h('p.muted.small', 'Dùng tài khoản Email/Mật khẩu bạn đã tạo trong Firebase Console.'),
      h('div.stack', { style: { '--gap': '12px' } }, h('label.field', h('span', 'Email'), email), h('label.field', h('span', 'Mật khẩu'), pass), err, note, btn),
      S.session && !S.session.isAdmin && h('p.small.muted', { style: { marginTop: '14px' } }, 'Bạn đang đăng nhập bằng mã thành viên; đăng nhập Admin sẽ thay thế phiên này. ', h('a.link-btn', { href: '#/home' }, 'Về trang chủ')));
    return h('div.adm-gate', h('span.seal', 'L'), form, h('p.center.small.muted', h('a.link-btn', { href: '#/home' }, 'Quay về trang người chơi')));
  }

  // ───────── Khung quản trị ─────────
  function buildShell() {
    const panels = new Map(); const stale = new Set(); let active = store.get('adm.tab', 'members');
    if (!TABS.some((t) => t[0] === active)) active = 'members';
    const tabBtns = TABS.map(([id, label]) => h('button', { role: 'tab', id: 'admtab-' + id, dataset: { tab: id }, onclick: () => select(id) }, label));
    const tabs = h('div.adm-tabs', { role: 'tablist', 'aria-label': 'Các mục quản trị' }, tabBtns);
    const body = h('div.adm-body');
    const banner = h('div');
    const head = h('header.adm-top',
      h('div.row', h('span.seal', 'L'), h('div.grow', h('span.eyebrow', 'Khu vực chủ xị'), h('h1.adm-title', 'Quản lý Lộc Xuân')),
        h('button.btn.small.paper.adm-noprint', { dataset: { act: 'logout' }, onclick: async () => { await logout(); } }, 'Đăng xuất')),
      h('p.small.muted', { style: { margin: '6px 0 0' } }, S.session?.email || ''));
    const ctx = { nav, S };

    function select(id) {
      active = id; store.set('adm.tab', id);
      tabBtns.forEach((b) => { const on = b.dataset.tab === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); if (on) b.scrollIntoView?.({ inline: 'center', block: 'nearest' }); });
      for (const [tid, , make] of TABS) {
        if (tid === id && !panels.has(tid)) { const p = make(ctx); p.wrap = h('section.adm-pane', { role: 'tabpanel', 'aria-labelledby': 'admtab-' + tid }, p.el); panels.set(tid, p); body.append(p.wrap); }
        const p = panels.get(tid); if (p) p.wrap.hidden = tid !== id;
      }
      if (stale.has(id)) { stale.delete(id); panels.get(id)?.update?.(['members', 'wishes', 'config', 'state', 'attempts', 'moderation', 'presence', 'final', 'activity', 'adminOnly', 'luck', 'memberLuck', 'session']); }
    }
    const drawBanner = () => {
      const e = S.syncError;
      banner.replaceChildren(...(e ? [h('div.card.flat.adm-notice', h('b', 'Không đọc được một phần dữ liệu'), h('p.small', `Firebase từ chối đọc “${e.path}”. Nếu bạn vừa tạo tài khoản Admin, hãy chắc chắn /admins/<UID> = true và Rules đã được dán đúng.`))] : []));
    };
    drawBanner();
    const flush = scheduler(() => drawBanner(), 200);
    const onKeys = (keys) => {
      if (keys.includes('error')) flush();
      for (const [id, p] of panels) { if (id === active) p.update?.(keys); else stale.add(id); }
    };
    root.replaceChildren(head, tabs, banner, body);
    select(active);
    return { onKeys, destroy: () => { flush.cancel(); for (const p of panels.values()) { try { p.destroy?.(); } catch (e) { console.error(e); } } } };
  }

  function sync() {
    const isAdmin = !!S.session?.isAdmin;
    const want = isAdmin ? 'shell' : 'gate';
    if (want === mode) return;
    shell?.destroy(); shell = null; mode = want;
    if (isAdmin) shell = buildShell(); else root.replaceChildren(gate(false));
    window.scrollTo?.(0, 0);
  }
  sync();
  unsub = onStore((keys) => { if (keys.includes('session')) sync(); if (shell) shell.onKeys(keys); });
  return { el: root, destroy: () => { unsub?.(); shell?.destroy(); } };
}
