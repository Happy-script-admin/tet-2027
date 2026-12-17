// Hộp thư kiểu Locket: vuốt ngang qua lại giữa lời chúc của các thành viên.
import { h, clamp, store, prefersReducedMotion } from '../util.js';
import { S, onStore } from '../db.js';
import { avatar, icon } from '../ui.js';
import { createLetter, whenText } from './letter.js';

export default function mailbox() {
  const me = S.session.mid;
  const stage = h('div.mb-stage', { tabindex: 0, role: 'region', 'aria-roledescription': 'băng chuyền', 'aria-label': 'Hộp thư lời chúc. Dùng phím mũi tên để chuyển thư.' });
  const countEl = h('span.mb-count');
  const whoEl = h('div.who'); const subEl = h('div.sub');
  const strip = h('div.mb-strip', { role: 'tablist', 'aria-label': 'Chọn người gửi' });
  const prev = h('button.mb-nav.l', { 'aria-label': 'Thư trước', onclick: () => go(Math.round(pos) - 1) }, icon('back'));
  const next = h('button.mb-nav.r', { 'aria-label': 'Thư sau', onclick: () => go(Math.round(pos) + 1) }, icon('back'));
  const empty = h('div.mb-empty', h('div', h('h2.title-l', { style: { color: '#f6ead0' } }, 'Chưa có lời chúc nào'), h('p', 'Khi mọi người viết xong, thư sẽ về đây.')));
  const el = h('div.mailbox', h('div.mb-head', h('div', h('span.eyebrow', 'Lời chúc đầu xuân'), h('h1', 'Hộp thư')), countEl), stage, prev, next, h('div.mb-meta', { 'aria-live': 'polite' }, whoEl, subEl), strip);

  let items = [];           // { mid, name, wish, mine, letter, node, dim, sig }
  let pos = 0, raf = 0, drag = null, lw = 300, cache = new Map(), curMid = null, lastIdx = -1;
  const reduce = prefersReducedMotion();
  const stepPx = () => lw * 0.66;

  function collect() {
    const hidden = S.moderation.hidden || {};
    return Object.entries(S.wishes)
      .filter(([mid]) => S.members[mid] && !S.members[mid].disabled && (mid === me || !hidden[mid]))
      .map(([mid, w]) => ({ mid, name: S.members[mid].name || w.name, wish: w, mine: mid === me }))
      .sort((a, b) => b.wish.updatedAt - a.wish.updatedAt);
  }

  function rebuild() {
    const list = collect();
    const sig = list.map((x) => `${x.mid}:${x.wish.updatedAt}:${x.name}`).join('|');
    if (sig === rebuild.sig) return; rebuild.sig = sig;
    const keepMid = curMid ?? list[0]?.mid;
    const next = new Map();
    items = list.map((x) => {
      const k = `${x.mid}:${x.wish.updatedAt}:${x.name}:${x.wish.photo?.rev || 0}`;
      let it = cache.get(k);
      if (!it) {
        const letter = createLetter(x);
        const dim = h('div.mb-dim', { style: { position: 'absolute', inset: 0, background: '#2e1b14', pointerEvents: 'none', transform: 'translateZ(3px)', borderRadius: '4px' } });
        const node = h('div.mb-item', { dataset: { mid: x.mid } }, letter.el, dim);
        it = { ...x, letter, node, dim };
      }
      next.set(k, it); return it;
    });
    cache.forEach((it, k) => { if (!next.has(k)) it.node.remove(); });
    cache = next;
    stage.replaceChildren(...items.map((i) => i.node));
    const idx = Math.max(0, items.findIndex((i) => i.mid === keepMid));
    pos = idx; lastIdx = -1;
    drawStrip(); layout(); settled();
    empty.hidden = items.length > 0; stage.hidden = !items.length;
  }

  function layout() {
    const step = stepPx();
    items.forEach((it, i) => {
      const d = i - pos, ad = Math.abs(d);
      const x = Math.sign(d) * (Math.min(ad, 1) * step + Math.max(0, Math.min(ad, 2) - 1) * step * 0.42);
      const s = 1 - 0.13 * Math.min(ad, 2);
      it.node.style.transform = `translate3d(${x.toFixed(1)}px,0,${(-Math.min(ad, 2) * 100).toFixed(0)}px) rotateY(${(-clamp(d, -1.5, 1.5) * 24).toFixed(2)}deg) scale(${s.toFixed(3)})`;
      it.node.style.zIndex = String(100 - Math.round(ad * 10));
      it.dim.style.opacity = String(clamp(ad * 0.42, 0, 0.82).toFixed(3));
      if (ad > 2.4) it.node.setAttribute('data-far', ''); else it.node.removeAttribute('data-far');
    });
  }

  function settled() {
    const idx = clamp(Math.round(pos), 0, items.length - 1);
    const it = items[idx]; if (!it) { countEl.textContent = ''; whoEl.textContent = ''; subEl.textContent = ''; return; }
    if (idx !== lastIdx) {
      items.forEach((o, i) => { if (i !== idx) o.letter.reset(); });
      lastIdx = idx; curMid = it.mid;
      [idx - 1, idx, idx + 1].forEach((j) => items[j]?.letter.loadPhoto());
      for (const b of strip.children) { const on = b.dataset.mid === it.mid; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); if (on) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
    }
    countEl.textContent = `${idx + 1} / ${items.length}`;
    whoEl.textContent = it.mine ? `${it.name} (bạn)` : it.name;
    subEl.textContent = (it.letter.hasPhoto ? 'Có kèm ảnh · chạm vào thư để lật' : 'Chạm vào phong thư để mở') + ' · ' + whenText(it.wish.updatedAt);
    prev.disabled = idx <= 0; next.disabled = idx >= items.length - 1;
  }

  function drawStrip() {
    strip.replaceChildren(...items.map((it, i) => h('button', { role: 'tab', dataset: { mid: it.mid }, 'aria-label': `Thư của ${it.name}`, onclick: () => go(i) }, avatar(it.name, it.mid))));
  }

  function go(target, instant = false) {
    target = clamp(target, 0, items.length - 1);
    cancelAnimationFrame(raf);
    if (instant || reduce) { pos = target; layout(); settled(); return; }
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      pos += (target - pos) * (1 - Math.exp(-dt * 11));
      if (Math.abs(target - pos) < 0.002) { pos = target; layout(); settled(); return; }
      layout(); if (Math.abs(target - pos) < 0.5) settled(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  // ───── Cử chỉ ─────
  stage.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !items.length) return;
    cancelAnimationFrame(raf);
    drag = { x: e.clientX, y: e.clientY, pos, t: performance.now(), moved: false, vx: 0, lx: e.clientX, lt: performance.now(), target: e.target };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType === 'mouse') { const c = items[Math.round(pos)]; const r = stage.getBoundingClientRect(); c?.letter.tilt(((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2); }
      return;
    }
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) { drag.moved = true; try { stage.setPointerCapture(e.pointerId); } catch { /* */ } stage.classList.add('drag'); items[Math.round(drag.pos)]?.letter.untilt(); }
    if (!drag.moved) return;
    const now = performance.now(); drag.vx = (e.clientX - drag.lx) / Math.max(1, now - drag.lt); drag.lx = e.clientX; drag.lt = now;
    let p = drag.pos - dx / stepPx();
    const max = items.length - 1;
    if (p < 0) p = p * 0.35; else if (p > max) p = max + (p - max) * 0.35; // co giãn ở hai đầu
    pos = p; layout();
  });
  const end = (e) => {
    if (!drag) return; const d = drag; drag = null; stage.classList.remove('drag');
    if (d.moved) { go(Math.round(pos - (d.vx * 120) / stepPx())); return; }
    if (e.type === 'pointercancel') return;
    if (performance.now() - d.t > 500) return;
    const node = d.target.closest?.('.mb-item'); if (!node) return;
    const idx = items.findIndex((i) => i.node === node);
    if (idx === Math.round(pos)) items[idx].letter.toggle(); else if (idx >= 0) go(idx);
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('pointerleave', () => { if (!drag) items[Math.round(pos)]?.letter.untilt(); });
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(Math.round(pos) - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(Math.round(pos) + 1); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target === stage) { e.preventDefault(); items[Math.round(pos)]?.letter.toggle(); }
  });

  function size() {
    const r = stage.getBoundingClientRect();
    lw = Math.max(220, Math.min(r.width * 0.76, 340, (r.height - 40) / 1.3));
    stage.style.setProperty('--lw', lw.toFixed(0) + 'px'); el.style.setProperty('--lw', lw.toFixed(0) + 'px');
    layout();
  }
  const ro = new ResizeObserver(size);
  el.append(empty);
  rebuild.sig = null;
  requestAnimationFrame(() => { ro.observe(stage); size(); rebuild(); });
  const un = onStore((keys) => { if (keys.some((k) => ['wishes', 'members', 'moderation'].includes(k))) rebuild(); });
  if (!store.get('mbHint')) store.set('mbHint', 1);
  return { el, destroy: () => { un(); ro.disconnect(); cancelAnimationFrame(raf); } };
}
