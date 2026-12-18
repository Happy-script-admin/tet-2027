// Tiện ích dùng chung cho các tab của khu vực Admin.
import { h, fmtZoned, pad2 } from '../util.js';
import { toast, withBusy, openSheet } from '../ui.js';
import { serverNow } from '../db.js';
import { ev } from '../event.js';

export const isDenied = (e) => !!e && (e.code === 'PERMISSION_DENIED' || /permission[_ ]denied/i.test(String(e.message || '')));

/** Thông điệp lỗi tiếng Việt dễ hiểu cho người quản trị. */
export function errText(e) {
  if (isDenied(e)) return 'Firebase từ chối thao tác này: tài khoản chưa nằm trong /admins, hoặc dữ liệu chưa đúng ràng buộc của Rules.';
  const m = String(e?.message || '');
  if (/network|failed to fetch|offline/i.test(m) || e?.code === 'auth/network-request-failed') return 'Mất kết nối mạng. Hãy thử lại.';
  return m || 'Có lỗi xảy ra.';
}

/** Chạy một thao tác ghi cho nút: spinner, chặn bấm đúp, toast kết quả. Trả về { ok, value }. */
export function act(btn, fn, okMsg) {
  return withBusy(btn, async () => {
    try { const value = await fn(); if (okMsg) toast(okMsg); return { ok: true, value }; }
    catch (e) { toast(errText(e), 'bad'); return { ok: false, error: e }; }
  });
}

export async function copyText(text, msg = 'Đã sao chép') {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch { /* thử cách cũ */ }
  if (!ok) {
    const ta = h('textarea', { style: { position: 'fixed', top: '0', left: '0', opacity: '0' }, 'aria-hidden': 'true' });
    ta.value = text; document.body.append(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch { /* */ }
    ta.remove();
  }
  toast(ok ? msg : 'Không sao chép được. Hãy chọn và sao chép thủ công.', ok ? '' : 'bad');
  return ok;
}

export function downloadText(filename, text, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob(['\ufeff' + text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const tz = () => ev().tz || 'Asia/Ho_Chi_Minh';
export const when = (ms) => (ms ? fmtZoned(ms, tz(), 'short') : '—');
export const whenFull = (ms) => (ms ? fmtZoned(ms, tz(), 'full') : '—');

/** "vừa xong", "5 phút trước", "3 giờ trước", hoặc "14:05 · 06/02". */
export function ago(ms) {
  if (!ms) return '—';
  const d = Math.max(0, serverNow() - ms), s = Math.floor(d / 1000);
  if (s < 45) return 'vừa xong';
  const m = Math.floor(s / 60); if (m < 60) return `${Math.max(1, m)} phút trước`;
  const hr = Math.floor(m / 60); if (hr < 24) return `${hr} giờ trước`;
  return when(ms);
}

/** Thời lượng ngắn gọn: 42s, 1p12s. */
export function fmtSec(ms) {
  if (ms == null || isNaN(ms)) return '—';
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}p${pad2(s % 60)}s`;
}

export const gameTitle = (S, gid) => S.config.games?.[gid]?.title || gid;
export const memberName = (S, mid) => S.members?.[mid]?.name || mid;

/** Tiêu đề phần: nhãn nhỏ + tiêu đề chữ nghiêng + mô tả. */
export function head(eyebrow, title, sub) {
  return h('div.adm-sec-head', h('span.eyebrow', eyebrow), h('h2.adm-h', title), sub && h('p.muted.small', sub));
}
export const empty = (text, sub) => h('div.adm-empty', h('p', text), sub && h('p.small.muted', sub));
export const loading = (text = 'Đang tải…') => h('div.adm-empty.loading', h('span.spin-dark'), h('p', text));
export const field = (label, control, help) => h('label.field', h('span', label), control, help && h('p.help', help));
export const chip = (label, value, cls = '') => h('div.adm-chip' + (cls ? '.' + cls : ''), h('b', String(value)), h('small', label));

/** Bộ đệm vẽ lại: gộp nhiều thay đổi store trong một nhịp. */
export function scheduler(fn, ms = 120) {
  let t = 0;
  const run = () => { t = 0; try { fn(); } catch (e) { console.error(e); } };
  const f = () => { if (!t) t = setTimeout(run, ms); };
  f.now = () => { clearTimeout(t); run(); };
  f.cancel = () => { clearTimeout(t); t = 0; };
  return f;
}

/** Xác nhận bằng cách gõ lại một cụm từ (cho thao tác nguy hiểm). */
export function typedConfirm({ title, body, expect, ok = 'Xác nhận', hint }) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (done) return; done = true; dlg.close(); resolve(v); };
    const input = h('input.input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Gõ để xác nhận' });
    const okBtn = h('button.btn.grow.danger', { disabled: true, onclick: () => fin(true) }, ok);
    const match = () => input.value.trim().toLowerCase() === String(expect).trim().toLowerCase();
    input.addEventListener('input', () => { okBtn.disabled = !match(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && match()) fin(true); });
    const dlg = openSheet(h('div.stack',
      h('h3.title-l', title), body && h('div.muted', body),
      h('p.small', hint || 'Để chắc chắn, hãy gõ ', h('b', expect), ' vào ô dưới.'), input,
      h('div.row', { style: { gap: '10px', marginTop: '6px' } }, h('button.btn.paper.grow', { onclick: () => fin(false) }, 'Hủy'), okBtn)),
    { center: true, onClose: () => fin(false) });
    setTimeout(() => input.focus(), 60);
  });
}

/** Chuỗi CSV an toàn (chống chèn công thức bảng tính). */
export function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
