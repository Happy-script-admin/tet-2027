// Biểu mẫu viết lời chúc – dùng ở trang lần đầu và trong Cài đặt.
import { h, fmtNum } from '../util.js';
import { OPTIONS } from '../config.js';
import { icon, toast, withBusy } from '../ui.js';
import { saveWish, loadInlinePhoto } from '../db.js';

export function wishForm({ initial, onDone, submitLabel = 'Gửi lời chúc' }) {
  let file = null;          // File mới chọn
  let removed = false;      // người dùng gỡ ảnh cũ
  const max = OPTIONS.maxWishLength;
  const ta = h('textarea.textarea.wish-ta', { rows: 7, maxlength: max, placeholder: 'Năm mới bình an, mọi điều tốt lành…', 'aria-label': 'Lời chúc', value: initial?.text || '' });
  ta.value = initial?.text || '';
  const count = h('span.small.muted');
  const err = h('p.err', { role: 'alert' });
  const preview = h('div.photo-preview');
  const fileInput = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => { const f = e.target.files?.[0]; if (f) { file = f; removed = false; drawPhoto(); } e.target.value = ''; } });

  const upd = () => { count.textContent = `${fmtNum(ta.value.length)}/${max}`; };
  ta.addEventListener('input', () => { upd(); err.textContent = ''; });
  upd();

  async function drawPhoto() {
    preview.replaceChildren();
    let src = null;
    if (file) src = URL.createObjectURL(file);
    else if (!removed && initial?.photo) src = initial.photo.kind === 'storage' ? initial.photo.url : await loadInlinePhoto(initial.mid, initial.photo.rev);
    if (!src) {
      preview.append(h('button.photo-add', { type: 'button', onclick: () => fileInput.click() }, icon('photo'), h('span', 'Thêm một bức ảnh'), h('small', 'Không bắt buộc')));
      return;
    }
    preview.append(
      h('div.photo-thumb', h('img', { src, alt: 'Ảnh đính kèm' }),
        h('div.photo-actions',
          h('button.btn.small.paper', { type: 'button', onclick: () => fileInput.click() }, 'Đổi ảnh'),
          h('button.btn.small.paper', { type: 'button', onclick: () => { file = null; removed = true; drawPhoto(); } }, 'Gỡ ảnh'))));
  }
  drawPhoto();

  const btn = h('button.btn.block', { type: 'submit' }, submitLabel);
  const el = h('form.wish-form', { onsubmit: async (e) => {
    e.preventDefault(); err.textContent = '';
    await withBusy(btn, async () => {
      try {
        await saveWish(ta.value, file ? file : removed ? null : undefined);
        onDone?.();
      } catch (ex) { err.textContent = ex.message || 'Không gửi được, thử lại nhé.'; toast(err.textContent, 'bad'); }
    });
  } },
    h('div.paper-sheet', ta, h('div.row.between', { style: { marginTop: '8px' } }, h('span.small.muted', 'Hiển thị công khai với cả nhóm'), count)),
    preview, fileInput, err, btn);
  return el;
}
