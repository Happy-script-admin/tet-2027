// Một lá thư hai mặt.
//  • Có ảnh: mặt trước là lời chúc, mặt sau là ảnh – chạm để lật (xoay 3D, nhấc lên rồi đặt xuống, bóng đổ co giãn).
//  • Không ảnh: phong thư – chạm để mở nắp, lá thư trượt ra rồi phóng to để đọc; chạm lần nữa để cất lại.
import { h, fmtZoned, hashStr } from '../util.js';
import { asset } from '../assets.js';
import { icon } from '../ui.js';
import { loadInlinePhoto } from '../db.js';
import { serverNow } from '../db.js';
import { ev } from '../event.js';

const sizeClass = (n) => (n <= 110 ? '' : n <= 240 ? 's2' : n <= 380 ? 's3' : 's4');
export function whenText(ms) {
  const d = serverNow() - ms;
  if (d < 90_000) return 'vừa xong';
  if (d < 3_600_000) return `${Math.round(d / 60_000)} phút trước`;
  if (d < 86_400_000) return `${Math.round(d / 3_600_000)} giờ trước`;
  return fmtZoned(ms, ev().tz, 'short');
}

function paperFace({ wish, name, mine, hint }) {
  const text = wish.text || '';
  return h('div.paper', h('div.paper-body',
    h('p.wish-text' + (sizeClass(text.length) ? '.' + sizeClass(text.length) : ''), { tabindex: -1 }, text),
    h('div.sign', h('div', h('b', name), h('small', (mine ? 'Lời chúc của bạn · ' : '') + whenText(wish.updatedAt))), h('i.stamp'))),
    hint && h('span.flip-hint', icon('flip'), 'Chạm để xem ảnh'));
}

export function createLetter({ mid, name, wish, mine }) {
  const hasPhoto = !!wish.photo;
  const vars = { '--lw': 'var(--lw)', '--paper-img': `url("${asset('letter_paper')}")`, '--seal-img': `url("${asset('seal')}")`, '--env-img': `url("${asset('letter_envelope')}")` };
  const root = h('div.letter' + (hasPhoto ? '.photo' : '.env'), { style: vars, role: 'button', tabindex: 0, 'aria-pressed': 'false',
    'aria-label': hasPhoto ? `Lời chúc của ${name}, có ảnh. Nhấn để lật.` : `Lời chúc của ${name}. Nhấn để mở phong thư.` });
  const shadow = h('div.letter-shadow');
  let photoLoaded = false, img = null, busy = false, open = false;
  // Mỗi lá thư nghiêng nhẹ một góc riêng như đặt tay lên bàn
  const rest = ((hashStr(mid) % 7) - 3) * 0.45;

  if (hasPhoto) {
    img = h('img', { alt: `Ảnh do ${name} gửi`, decoding: 'async', draggable: 'false' });
    img.addEventListener('load', () => img.classList.add('ok'));
    const front = h('div.face.front', paperFace({ wish, name, mine, hint: true }), h('div.edge'));
    const back = h('div.face.back', h('div.photo-face', h('div.frame', img), h('div.cap', `${name} · ${whenText(wish.updatedAt)}`)), h('div.edge'));
    root.append(shadow, h('div.lifter', h('div.tilt', { style: { transform: `rotate(${rest}deg)` } }, h('div.flipper', front, back))));
  } else {
    const paper = h('div.paper-out', paperFace({ wish, name, mine }));
    const who = h('div.env-who', h('small', 'Thư gửi từ'), h('b', name));
    const body = h('div.env-body', who);
    const flap = h('div.env-flap', h('i.fr'), h('i.bk'));
    root.append(shadow, h('div.lifter', h('div.tilt', { style: { transform: `rotate(${rest}deg)` } }, paper, body, flap, h('div.env-seal'), h('div.env-tip', 'Chạm vào phong thư để mở'))));
  }

  const setBusy = (ms) => { busy = true; setTimeout(() => { busy = false; }, ms); };
  function toggle() {
    if (busy) return false;
    if (hasPhoto) {
      const flipped = !root.classList.contains('flipped');
      loadPhoto();
      root.classList.toggle('flipped', flipped); root.setAttribute('aria-pressed', String(flipped));
      root.classList.add('lifting'); setTimeout(() => root.classList.remove('lifting'), 1020); setBusy(700);
    } else if (!open) {
      open = true; root.classList.remove('closing'); root.classList.add('opening'); setBusy(1100);
      setTimeout(() => { if (open) { root.classList.remove('opening'); root.classList.add('open'); } }, 1250);
      root.setAttribute('aria-pressed', 'true');
    } else {
      open = false; root.classList.remove('open', 'opening'); root.classList.add('closing'); setBusy(1000);
      setTimeout(() => root.classList.remove('closing'), 1050);
      root.setAttribute('aria-pressed', 'false');
    }
    return true;
  }
  function reset() { // khi lá thư rời khỏi giữa sân khấu
    root.classList.remove('flipped', 'opening', 'open', 'closing', 'lifting'); open = false; busy = false; root.setAttribute('aria-pressed', 'false');
  }
  function loadPhoto() {
    if (!hasPhoto || photoLoaded) return; photoLoaded = true;
    if (wish.photo.kind === 'storage') img.src = wish.photo.url;
    else loadInlinePhoto(mid, wish.photo.rev).then((src) => { if (src) img.src = src; else photoLoaded = false; });
  }
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  return { el: root, hasPhoto, toggle, reset, loadPhoto, tilt: (x, y) => { const t = root.querySelector('.flipper') || root.querySelector('.tilt'); if (t && hasPhoto && !root.classList.contains('lifting')) root.querySelector('.tilt').style.transform = `rotate(${rest}deg) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`; }, untilt: () => { const t = root.querySelector('.tilt'); if (t) t.style.transform = `rotate(${rest}deg)`; } };
}
