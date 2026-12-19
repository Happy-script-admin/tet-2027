// Tab "Tài nguyên": BẢNG TRA CỨU (không ghi Firebase) các ảnh trong repo.
import { h } from '../util.js';
import { ASSETS, asset, assetUrl } from '../assets.js';
import { head, chip, copyText } from './admin-lib.js';

export default function assetsTab() {
  const missing = new Set();          // khóa có đường dẫn nhưng tệp không tải được
  const groups = new Map();
  for (const [key, a] of Object.entries(ASSETS)) { if (!groups.has(a.group)) groups.set(a.group, []); groups.get(a.group).push(key); }
  const suggest = (key) => `assets/img/game/${key.replace(/_/g, '-')}.png`;
  const stats = h('div.adm-stats'); const list = h('div'); let q = '';
  const search = h('input.input', { type: 'search', placeholder: 'Tìm theo khóa, tên, nhóm…', 'aria-label': 'Tìm tài nguyên', oninput: (e) => { q = e.target.value.trim().toLowerCase(); draw(); } });

  function row(key) {
    const a = ASSETS[key]; const p = asset(key); const none = !p; const gone = !none && missing.has(key);
    const thumb = h('div.as-thumb' + (none || gone ? '.none' : ''));
    if (!none) {
      const isHuntArt = key === 'hunt_bg' || key === 'hunt_item';
      const img = h('img', {
        alt: a.label,
        loading: isHuntArt ? 'eager' : 'lazy',
        decoding: 'async',
        src: assetUrl(key) || p,
      });
      img.addEventListener('error', () => { if (!missing.has(key)) { missing.add(key); draw(); } });
      thumb.append(img);
    }
    else thumb.append(h('small', 'chưa có ảnh'));
    return h('li.adm-item.as' + (none || gone ? '.miss' : ''), { dataset: { key } }, thumb,
      h('div.grow', h('div.adm-name', a.label, none ? h('span.pill.soon', 'Chưa khai báo') : gone ? h('span.pill.red', 'Thiếu tệp') : h('span.pill.open', 'Đã khai báo')),
        h('div.adm-meta', h('code', key)),
        h('div.as-path', h('code', p || ('gợi ý: ' + suggest(key))), h('button.link-btn.small', { type: 'button', onclick: () => copyText(p || suggest(key), 'Đã sao chép đường dẫn') }, 'Chép')),
        h('div.adm-meta', 'Kích thước: ' + a.hint),
        none && h('div.adm-meta', 'Tùy chọn: thêm ảnh rồi khai báo path cho khóa này trong js/assets.js.')));
  }
  function draw() {
    const keys = Object.keys(ASSETS);
    const noneN = keys.filter((k) => !asset(k)).length;
    stats.replaceChildren(chip('khóa ảnh', keys.length), chip('chưa khai báo', noneN, noneN ? 'warn' : ''), chip('thiếu tệp', missing.size, missing.size ? 'warn' : ''));
    const out = [];
    for (const [g, ks] of groups) {
      const sel = ks.filter((k) => !q || (k + ' ' + ASSETS[k].label + ' ' + g).toLowerCase().includes(q));
      if (sel.length) out.push(h('section.adm-block', h('h3.adm-h2', g, h('small', ` · ${sel.length}`)), h('ul.adm-list', sel.map(row))));
    }
    list.replaceChildren(...(out.length ? out : [h('div.adm-empty', h('p', 'Không có khóa nào khớp.'))]));
  }
  const el = h('div.adm-panel', head('Hình ảnh', 'Tài nguyên', 'Bảng tra cứu ảnh giao diện và minigame nằm trong kho mã nguồn.'),
    h('div.card.flat.adm-how', h('b', 'Cách thay ảnh'), h('ol', h('li', 'Chuẩn bị ảnh theo kích thước gợi ý.'), h('li', 'Chép ảnh của bạn đè lên tệp có đường dẫn bên dưới (giữ nguyên tên và đuôi tệp).'), h('li', 'Commit và push; GitHub Pages cập nhật sau ít phút.')), h('p.small.muted', 'Trang này không lưu gì lên Firebase.')),
    stats, search, list);
  draw();
  return { el, update() {}, destroy() {} };
}
