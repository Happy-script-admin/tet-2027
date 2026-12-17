import { h, $ } from '../util.js';
import { createSky } from '../sky.js';
import { place, skyNow } from '../event.js';
import { loginWithCode, isValidCodeShape } from '../db.js';
import { withBusy } from '../ui.js';
import { describeLunar } from '../lunar.js';
import { zonedParts } from '../util.js';

/** Định dạng khi gõ. Bảng chữ của mã không có L/O/I nên tiền tố "LOC" luôn tách được khỏi phần mã. */
function formatCode(raw) {
  const up = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^(L|LO|LOC)?$/.test(up)) return up;                 // đang gõ dở tiền tố
  const body = (up.startsWith('LOC') ? up.slice(3) : up).slice(0, 10);
  return 'LOC-' + (body.length > 5 ? body.slice(0, 5) + '-' + body.slice(5) : body);
}

export default function login({ nav }) {
  const sky = createSky({ getTime: skyNow, getPlace: place });
  const input = h('input.input.code', { type: 'text', inputmode: 'text', autocapitalize: 'characters', autocomplete: 'one-time-code', autocorrect: 'off', spellcheck: 'false', placeholder: 'LOC-XXXXX-XXXXX', 'aria-label': 'Mã đăng nhập', maxlength: 16, enterkeyhint: 'go' });
  const err = h('p.err', { role: 'alert' });
  const btn = h('button.btn.block', { type: 'submit' }, 'Vào xuân');
  const label = h('span');
  input.addEventListener('input', () => {
    input.value = formatCode(input.value);
    err.textContent = '';
  });
  const form = h('form.login-card', { autocomplete: 'off', onsubmit: async (e) => {
    e.preventDefault();
    err.textContent = ''; err.classList.remove('shake');
    if (!isValidCodeShape(input.value)) { void err.offsetWidth; err.textContent = 'Mã gồm 10 ký tự, dạng LOC-XXXXX-XXXXX.'; err.classList.add('shake'); return; }
    await withBusy(btn, async () => {
      try { await loginWithCode(input.value); }
      catch (ex) { void err.offsetWidth; err.textContent = ex.message; err.classList.add('shake'); }
    });
  } },
    h('span.eyebrow', 'Mã của riêng bạn'),
    input, err, btn,
    h('p.help', 'Mã do chủ xị gửi riêng cho từng người. Chưa có mã? Nhắn cho chủ xị nhé.'));

  const el = h('div.login', sky.el,
    h('div.login-top',
      h('span.eyebrow.on-sky', 'Tết Đinh Mùi · 2027'),
      h('h1.login-title', h('span', 'Happy'), h('em', 'Lộc'), h('span', 'Xuân')),
      h('p.login-sub', label)),
    form);

  const tick = () => {
    const p = place(); const t = skyNow(); const st = sky.state;
    const z = zonedParts(t, p.tz); const l = describeLunar(z.day, z.month, z.year);
    label.textContent = `${l.text.split(' · ')[0]} · ${p.name}${st ? ' · ' + st.label.toLowerCase() : ''}`;
  };
  setTimeout(() => { sky.start(); tick(); input.focus({ preventScroll: true }); }, 30);
  const iv = setInterval(tick, 20000);
  return { el, destroy: () => { sky.destroy(); clearInterval(iv); } };
}
void $;
