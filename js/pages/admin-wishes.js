// Tab "Lời chúc": xem, ẩn/hiện khỏi hộp thư, xóa.
import { h } from '../util.js';
import { loadInlinePhoto, adminHideWish, adminDeleteWish } from '../db.js';
import { avatar, confirmDialog } from '../ui.js';
import { act, ago, head, empty, loading, chip, scheduler, memberName } from './admin-lib.js';

const safeHttps = (u) => { try { return new URL(u).protocol === 'https:' ? u : ''; } catch { return ''; } };

export default function wishesTab({ S }) {
  const stats = h('div.adm-stats'); const box = h('div'); const missing = h('p.small.muted');
  const photoCache = new Map(); // mid:rev -> phần tử ảnh đã dựng (giữ khi vẽ lại)

  function photoEl(mid, w) {
    const p = w.photo; if (!p) return null;
    const k = mid + ':' + (p.rev || 0);
    if (photoCache.has(k)) return photoCache.get(k);
    const wrap = h('div.adm-photo');
    const img = h('img', { alt: `Ảnh kèm lời chúc của ${memberName(S, mid)}`, loading: 'lazy' });
    wrap.append(img);
    if (p.kind === 'storage') { const u = safeHttps(p.url); if (u) img.src = u; else wrap.replaceChildren(h('small.muted', 'Ảnh có địa chỉ không hợp lệ.')); }
    else loadInlinePhoto(mid, p.rev).then((d) => { if (typeof d === 'string' && d.startsWith('data:image/jpeg;base64,')) img.src = d; else wrap.replaceChildren(h('small.muted', 'Không tải được ảnh.')); });
    photoCache.set(k, wrap);
    return wrap;
  }

  function draw() {
    if (!S.loaded.wishes || !S.loaded.members) { box.replaceChildren(loading()); return; }
    const hidden = S.moderation?.hidden || {};
    const list = Object.entries(S.wishes).map(([mid, w]) => ({ mid, w })).sort((a, b) => (b.w.updatedAt || 0) - (a.w.updatedAt || 0));
    const nHidden = list.filter((x) => hidden[x.mid]).length;
    stats.replaceChildren(chip('lời chúc', list.length), chip('đang ẩn', nHidden, nHidden ? 'warn' : ''), chip('chưa viết', Object.keys(S.members).filter((m) => !S.wishes[m] && !S.members[m].disabled).length));
    const miss = Object.entries(S.members).filter(([m, x]) => !S.wishes[m] && !x.disabled).map(([, x]) => x.name);
    missing.textContent = miss.length ? 'Chưa viết lời chúc: ' + miss.join(', ') : '';
    if (!list.length) { box.replaceChildren(empty('Chưa có lời chúc nào.')); return; }
    box.replaceChildren(h('ul.adm-list', list.map(({ mid, w }) => {
      const isHidden = !!hidden[mid];
      return h('li.adm-item.col.wish' + (isHidden ? '.hidden' : ''), { dataset: { mid } },
        h('div.row', avatar(memberName(S, mid), mid), h('div.grow', h('div.adm-name', memberName(S, mid), isHidden && h('span.pill.closed', 'Đang ẩn')), h('div.adm-meta', 'Cập nhật ' + ago(w.updatedAt)))),
        h('p.adm-wishtext', w.text), photoEl(mid, w),
        h('div.row', { style: { flexWrap: 'wrap' } },
          h('button.btn.small.paper', { dataset: { act: 'hide' }, onclick: (e) => act(e.currentTarget, () => adminHideWish(mid, !isHidden), isHidden ? 'Đã hiện lại trong hộp thư' : 'Đã ẩn khỏi hộp thư') }, isHidden ? 'Hiện lại' : 'Ẩn khỏi hộp thư'),
          h('button.btn.small.danger', { dataset: { act: 'delete' }, onclick: async (e) => {
            if (!(await confirmDialog({ title: 'Xóa lời chúc?', body: `Xóa lời chúc (và ảnh kèm) của ${memberName(S, mid)}. Người này sẽ phải viết lại. Không hoàn tác được.`, ok: 'Xóa', danger: true }))) return;
            await act(e.currentTarget, () => adminDeleteWish(mid), 'Đã xóa lời chúc');
          } }, 'Xóa')));
    })));
  }
  const el = h('div.adm-panel', head('Hộp thư', 'Lời chúc', 'Ẩn lời chúc không phù hợp khỏi hộp thư chung; người viết vẫn thấy thư của mình.'), stats, box, missing);
  const redraw = scheduler(draw, 150); draw();
  return { el, update: (keys) => { if (keys.some((k) => ['wishes', 'members', 'moderation', 'session'].includes(k))) redraw(); }, destroy: () => redraw.cancel() };
}
