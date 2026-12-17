// Hiện khi js/config.js chưa có apiKey/appId – hướng dẫn ngắn gọn thay vì trang trắng.
import { h } from '../util.js';
export default function setup() {
  const li = (t) => h('li', t);
  return { el: h('div.page.bare', { style: { paddingTop: '9vh' } },
    h('span.seal', 'L'),
    h('h1.title-xl', { style: { margin: '18px 0 6px' } }, 'Gần xong rồi'),
    h('p.muted', 'Trang chưa được nối với Firebase. Làm theo vài bước sau (chi tiết trong docs/FIREBASE_SETUP.md):'),
    h('ol.setup-steps',
      li('Firebase Console → Project settings → Your apps → Web app → sao chép apiKey và appId.'),
      li('Dán vào js/config.js (mục FIREBASE), commit rồi chờ GitHub Pages cập nhật.'),
      li('Bật Authentication → Email/Password; dán Rules vào Realtime Database → Rules.'),
      li('Tạo tài khoản Admin và thêm uid vào /admins; mở #/admin để cấp mã cho bạn bè.')),
    h('a.btn.paper', { href: 'docs/FIREBASE_SETUP.md' }, 'Mở hướng dẫn')) };
}
