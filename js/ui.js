// Thành phần giao diện dùng chung.
import { h, svgFromString, clear } from './util.js';

export const ICONS = {
  home: '<svg viewBox="0 0 24 24"><path d="M2.8 11.2 12 4l9.2 7.2"/><path d="M5 9.8V20h14V9.8"/><path d="M10 20v-5.5h4V20"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.2L20.5 7"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 3.5h10a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z"/><path d="M6 9.5h12"/><circle cx="12" cy="9.5" r="2.4" fill="currentColor" stroke="none" opacity=".9"/></svg>',
  rank: '<svg viewBox="0 0 24 24"><path d="M7.5 4h9v5.2a4.5 4.5 0 0 1-9 0V4Z"/><path d="M7.5 6H4.5a2.8 2.8 0 0 0 3.2 3.8M16.5 6h3a2.8 2.8 0 0 1-3.2 3.8"/><path d="M12 13.7V17M8.3 20h7.4M9.5 17h5"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m14.5 5-7 7 7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  photo: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.2"/><circle cx="8.5" cy="10" r="1.6"/><path d="m4 17 5-4.5 3.5 3L16 12l4 4.5"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  flip: '<svg viewBox="0 0 24 24"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
};
export const icon = (name, cls = '') => { const el = svgFromString(ICONS[name]); if (cls) el.setAttribute('class', cls); return el; };

/** Hoa mai năm cánh (dùng làm điểm nhấn nhỏ trong đường kẻ). */
export const lotus = () => svgFromString(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><g transform="translate(12 12)">${[0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a})" d="M0 -2.2C3.4 -4.6 3.6 -9.4 0 -10.6C-3.6 -9.4 -3.4 -4.6 0 -2.2Z"/>`).join('')}<circle r="1.6" fill="currentColor" stroke="none"/></g></svg>`);
export const divider = () => h('div.divider', lotus());

// ───────── Toast ─────────
let toastBox;
export function toast(msg, kind = '') {
  if (!toastBox) { toastBox = h('div.toasts', { 'aria-live': 'polite' }); document.body.append(toastBox); }
  const t = h('div.toast' + (kind ? '.' + kind : ''), msg);
  toastBox.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, kind === 'bad' ? 4200 : 2600);
}

// ───────── Sheet / modal ─────────
export function openSheet(content, { center = false, onClose } = {}) {
  const prevFocus = document.activeElement;
  const sheet = h('div.sheet', { role: 'dialog', 'aria-modal': 'true' }, !center && h('div.grab'), content);
  const scrim = h('div.scrim' + (center ? '.modal-center' : ''), { onclick: (e) => { if (e.target === scrim) close(); } }, sheet);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    document.removeEventListener('keydown', onKey);
    scrim.classList.add('out');
    setTimeout(() => { scrim.remove(); prevFocus?.focus?.(); onClose?.(); }, 240);
  }
  document.addEventListener('keydown', onKey);
  document.body.append(scrim);
  return { close, sheet };
}
export function confirmDialog({ title, body, ok = 'Đồng ý', cancel = 'Hủy', danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (done) return; done = true; dlg.close(); resolve(v); };
    const dlg = openSheet(h('div.stack',
      h('h3.title-l', title), body && h('p.muted', body),
      h('div.row', { style: { gap: '10px', marginTop: '18px' } },
        h('button.btn.paper.grow', { onclick: () => fin(false) }, cancel),
        h('button.btn.grow' + (danger ? '.danger' : ''), { onclick: () => fin(true) }, ok))), { center: true, onClose: () => fin(false) });
  });
}

/** Chạy tác vụ bất đồng bộ cho nút: hiện spinner, chặn bấm đúp. */
export async function withBusy(btn, fn) {
  if (!btn?.classList) return fn(); // e.currentTarget là null sau khi await: vẫn chạy tác vụ, chỉ không có spinner
  if (btn.classList.contains('busy')) return;
  btn.classList.add('busy');
  const old = [...btn.childNodes];
  btn.replaceChildren(h('span.spin'));
  try { return await fn(); }
  finally { btn.classList.remove('busy'); btn.replaceChildren(...old); }
}

export function avatar(name, mid) { return h('span.avatar', { style: { '--h': (parseInt(String(mid).replace(/\D/g, ''), 10) || 1) * 47 % 360 }, 'aria-hidden': 'true' }, (() => { const p = String(name || '?').trim().split(/\s+/); return (p.length > 1 ? p[0][0] + p[p.length - 1][0] : p[0].slice(0, 2)).toUpperCase(); })()); }

export function skeleton(lines = 3) { return h('div.card.flat', Array.from({ length: lines }, (_, i) => h('div', { style: { height: '14px', margin: '10px 0', width: 100 - i * 14 + '%', borderRadius: '7px', background: 'var(--paper-3)', opacity: '.6' } }))); }
export { h, clear };
