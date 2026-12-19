// Cài đặt: sửa lời chúc, tùy chọn giao diện, đăng xuất.
import { h, store, fmtZoned } from '../util.js';
import { S, myWish, logout, setMyAvatar, clearMyAvatar } from '../db.js';
import { ev } from '../event.js';
import { wishForm } from './wishform.js';
import { toast, confirmDialog, avatar, icon, withBusy, capturePhoto } from '../ui.js';

export default function settings({ nav }) {
  const me = S.members[S.session.mid] || {};
  const toggle = (key, label, hint, def, onChange) => {
    const input = h('input', { type: 'checkbox', checked: !!store.get(key, def), onchange: () => { store.set(key, input.checked); onChange?.(input.checked); } });
    return h('label.set-row', h('span', h('b', label), h('small', hint)), h('span.switch', input, h('i')));
  };
  const form = h('div');
  const mount = () => form.replaceChildren(wishForm({ initial: { ...myWish(), mid: S.session.mid }, submitLabel: 'Lưu lời chúc', onDone: () => toast('Đã lưu lời chúc của bạn.') }));
  mount();
  const avatarUploadBtn = h('button.btn.paper', { type: 'button', onclick: () => avatarFileInput.click() }, 'Tải ảnh lên');
  const avatarCameraBtn = h('button.btn.paper', { type: 'button', onclick: async () => { const file = await capturePhoto({ facingMode: 'user' }); if (file) await saveAvatar(file, avatarCameraBtn); } }, 'Chụp bằng camera');
  const avatarRemoveBtn = h('button.btn.paper', { type: 'button', onclick: async () => {
    if (!(await confirmDialog({ title: 'Xóa avatar?', body: 'Avatar sẽ trở về hình mặc định theo tên của bạn.', ok: 'Xóa avatar', danger: true }))) return;
    await withBusy(avatarRemoveBtn, async () => { try { await clearMyAvatar(); toast('Đã xóa avatar.'); } catch (error) { toast(error.message || 'Không xóa được avatar.', 'bad'); } });
  } }, 'Xóa avatar');
  const avatarFileInput = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) saveAvatar(file, avatarUploadBtn); } });
  async function saveAvatar(file, button) {
    await withBusy(button, async () => { try { await setMyAvatar(file); toast('Đã cập nhật avatar.'); } catch (error) { toast(error.message || 'Không cập nhật được avatar.', 'bad'); } });
  }
  const avatarSection = h('section.st-sec', h('span.eyebrow', 'Ảnh đại diện'),
    h('p.muted.small', 'Chụp ảnh trực tiếp bằng camera hoặc tải ảnh từ thiết bị. Xóa avatar để dùng hình mặc định của hệ thống.'),
    h('div.avatar-actions', avatarCameraBtn, avatarUploadBtn, avatarRemoveBtn), avatarFileInput);
  const el = h('div.page.st',
    h('div.st-me', avatar(me.name, S.session.mid), h('div', h('h1.title-l', me.name || 'Bạn'), h('p.muted.small', me.lastLoginAt ? `Đăng nhập gần nhất: ${fmtZoned(me.lastLoginAt, ev().tz)}` : 'Chào mừng bạn!'))),
    avatarSection,
    h('section.st-sec', h('span.eyebrow', 'Lời chúc của bạn'), h('p.muted.small', 'Mọi người đọc lời chúc này trong hộp thư. Bạn có thể sửa bất cứ lúc nào.'), form),
    h('section.st-sec', h('span.eyebrow', 'Giao diện và cảm giác'),
      toggle('reduceMotion', 'Giảm chuyển động', 'Bớt hiệu ứng lật, trượt và bầu trời chuyển động.', false, (v) => document.documentElement.classList.toggle('reduce-motion', v)),
      toggle('haptics', 'Rung nhẹ khi chơi', 'Chỉ hoạt động trên điện thoại có hỗ trợ rung.', true)),
    h('section.st-sec', h('span.eyebrow', 'Khác'),
      h('a.set-row.link', { href: '#/rules' }, h('span', h('b', 'Luật chơi và cách tính điểm'), h('small', 'Quy tắc, thưởng, chống gian lận.')), icon('back', 'flipx')),
      h('button.btn.paper.block', { type: 'button', style: { marginTop: '14px' }, onclick: async () => {
        if (!(await confirmDialog({ title: 'Đăng xuất?', body: 'Bạn cần nhập lại mã cá nhân để vào lần sau.', ok: 'Đăng xuất' }))) return;
        await logout(); nav('login');
      } }, 'Đăng xuất')),
    h('p.center.small.muted', { style: { marginTop: '26px' } }, 'HAPPY LỘC XUÂN · Tết Đinh Mùi 2027'));
  return { el };
}
