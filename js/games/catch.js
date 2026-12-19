// Hứng lộc – kéo chiếc mâm hứng lì xì, vàng, bánh chưng; tránh pháo. 45 giây.
// Mọi thứ đều tính theo đồng hồ (không theo số khung hình) và theo seed, nên máy nhanh/chậm công bằng như nhau.
import { h, rng, shuffle, clamp } from '../util.js';
import { clampLuck } from '../luck.js';

export const DURATION = 45000;
export const SPAWN_MS = 560;
export const FALL_SPEEDUP = 0.10;
export const KINDS = { red: { pts: 6, n: 40, asset: 'catch_red' }, gold: { pts: 15, n: 10, asset: 'catch_gold' }, banh: { pts: 10, n: 5, asset: 'catch_banh' }, cracker: { pts: -10, n: 20, asset: 'catch_cracker' } };
// Mỗi chặng có nhiều pháo hơn chặng trước: tổng số vật phẩm và pháo vẫn giữ nguyên.
export const WAVE_COUNTS = [
  { red: 11, gold: 3, banh: 2, cracker: 3 },
  { red: 10, gold: 3, banh: 1, cracker: 4 },
  { red: 10, gold: 2, banh: 1, cracker: 6 },
  { red: 9, gold: 2, banh: 1, cracker: 7 },
];
export const fallDuration = (baseFall, progress) =>
  Math.round(baseFall * (1 - FALL_SPEEDUP * clamp(progress, 0, 1)));

/** Phân bổ vật phẩm theo Lucky, giữ nguyên 75 lượt rơi và cấu trúc 4 chặng. */
export function waveCounts(luck = 0) {
  const l = clampLuck(luck);
  return WAVE_COUNTS.map((base) => {
    if (!l) return { ...base };
    const size = Object.values(base).reduce((sum, n) => sum + n, 0);
    const baseRewards = base.red + base.gold + base.banh;
    const t = Math.abs(l) / 100;
    const crackers = l > 0
      ? Math.round(base.cracker * (1 - t))
      : Math.round(base.cracker + (size - base.cracker) * t);
    const rewards = size - crackers;
    const keys = ['red', 'gold', 'banh'];
    const exact = keys.map((key) => rewards * base[key] / baseRewards);
    const counts = exact.map(Math.floor);
    let left = rewards - counts.reduce((sum, n) => sum + n, 0);
    const order = exact.map((v, i) => ({ i, frac: v - counts[i] })).sort((a, b) => b.frac - a.frac || a.i - b.i);
    for (let i = 0; i < left; i++) counts[order[i].i]++;
    return { red: counts[0], gold: counts[1], banh: counts[2], cracker: crackers };
  });
}

/** Túi 75 vật phẩm chia 4 chặng. +100% gần như toàn đồ có điểm; -100% toàn pháo. */
export function bag(seed, luck = 0) {
  const r = rng(seed + ':catch');
  const kinds = [];
  for (const wave of waveCounts(luck)) {
    const waveKinds = shuffle(Object.entries(wave).flatMap(([k, n]) => Array(n).fill(k)), r);
    kinds.push(...waveKinds);
  }
  let lastX = 0.5;
  return kinds.map((kind, i) => {
    let x = r(); if (Math.abs(x - lastX) < 0.12) x = (x + 0.35) % 1; lastX = x;
    const at = i * SPAWN_MS;
    const progress = at / Math.max(1, DURATION - SPAWN_MS);
    const baseFall = 2100 + Math.round(r() * 500);
    return { kind, at, x, fall: fallDuration(baseFall, progress) };
  });
}
export const scoreOf = (tally) => Math.max(0, Object.entries(KINDS).reduce((s, [k, v]) => s + (tally[k] || 0) * v.pts, 0));

export default {
  id: 'catch',
  maxScore: 450,
  rules: [
    'Kéo ngón tay sang trái/phải (máy tính: phím ← →) để di chuyển chiếc mâm.',
    'Hứng lì xì đỏ, thỏi vàng, bánh chưng để lấy điểm. Tránh quả pháo, hứng trúng sẽ bị trừ điểm.',
    'Thời gian 45 giây. Vật phẩm rơi nhanh dần nhẹ về cuối; lịch rơi được điều chỉnh theo Lucky của tài khoản.',
  ],
  scoring: ['Lì xì đỏ +6, bánh chưng +10, thỏi vàng +15, pháo −10.', 'Điểm cuối = tổng điểm, không thấp hơn 0. Tối đa 450.'],
  create(ctx) {
    const { root } = ctx;
    const plan = bag(ctx.seed, ctx.luck);
    const tally = { red: 0, gold: 0, banh: 0, cracker: 0 };
    let total = 0; let over = false; let raf = 0; let t0 = 0; let nextSpawn = 0; let fieldW = 360; let fieldH = 600;
    let bx = 0; let tx = 0; let bw = 110; let bh = 55; let by = 0; let keyDir = 0; let lastT = 0;
    const live = []; const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    if (ctx.reduceMotion) root.classList.add('rm');

    const sEl = h('b', '0'); const tEl = h('b', String(DURATION / 1000));
    const fill = h('i.g-catch-barfill');
    const basket = h('div.g-catch-basket', h('img', { src: ctx.asset('catch_basket'), alt: '', draggable: 'false' }));
    const field = h('div.g-catch-field', { tabindex: '0', role: 'application', 'aria-label': 'Kéo để di chuyển mâm hứng lộc' }, basket);
    const bgUrl = ctx.assetUrl ? ctx.assetUrl('catch_bg') : ctx.asset('catch_bg');
    const game = h('div.g-game.g-catch', { style: { '--bg': bgUrl ? `url("${bgUrl}")` : 'none' } },
      field,
      h('div.g-catch-hud', h('div.g-chip.dark', h('span.g-chip-l', 'Điểm'), sEl), h('div.g-chip.dark', h('span.g-chip-l', 'Còn'), tEl)),
      h('div.g-catch-bar', fill));
    root.append(game);

    function measure() {
      fieldW = field.clientWidth || 360; fieldH = field.clientHeight || 600;
      bw = clamp(Math.round(fieldW * 0.3), 92, 150); bh = Math.round(bw / 2);
      by = fieldH - bh - 28 - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--safe-b')) || 0);
      basket.style.width = bw + 'px'; basket.style.height = bh + 'px'; basket.style.top = by + 'px';
      bx = clamp(bx || fieldW / 2 - bw / 2, 0, fieldW - bw); tx = bx;
    }
    const setTarget = (clientX) => { const r = field.getBoundingClientRect(); tx = clamp(clientX - r.left - bw / 2, 0, fieldW - bw); };
    const onDown = (e) => { try { field.setPointerCapture?.(e.pointerId); } catch { /* sự kiện giả lập */ } setTarget(e.clientX); };
    const onMove = (e) => { if (e.buttons || e.pointerType === 'touch') setTarget(e.clientX); };
    // Fallback chạm trực tiếp cho Safari/WebView mobile; chạy song song pointer events cũng an toàn.
    const onTouchStart = (e) => {
      const touch = e.changedTouches?.[0]; if (!touch) return;
      if (e.cancelable) e.preventDefault();
      setTarget(touch.clientX);
    };
    const onTouchMove = (e) => {
      const touch = e.touches?.[0]; if (!touch) return;
      if (e.cancelable) e.preventDefault();
      setTarget(touch.clientX);
    };
    const onKey = (d) => (e) => { if (e.key === 'ArrowLeft' || e.key === 'a') { keyDir = d ? -1 : (keyDir === -1 ? 0 : keyDir); e.preventDefault(); } else if (e.key === 'ArrowRight' || e.key === 'd') { keyDir = d ? 1 : (keyDir === 1 ? 0 : keyDir); e.preventDefault(); } };
    const kd = onKey(true); const ku = onKey(false);

    function spawn(p) {
      const k = KINDS[p.kind]; const size = p.kind === 'gold' ? 54 : 58;
      const el = h('div.g-catch-item', { style: { width: size + 'px', height: size + 'px' } }, h('img', { src: ctx.asset(k.asset), alt: '', draggable: 'false' }));
      field.append(el);
      live.push({ el, p, size, x: clamp(p.x * (fieldW - size), 0, fieldW - size), done: false });
    }
    function pop(text, x, y, cls) {
      const fx = h('span.g-fx.g-catch-fx' + (cls ? '.' + cls : ''), { style: { left: x + 'px', top: y + 'px' } }, text);
      field.append(fx);
      const d = ctx.reduceMotion ? 300 : 800;
      const a = fx.animate([{ transform: 'translate(-50%,0)', opacity: 1 }, { transform: 'translate(-50%,-54px)', opacity: 0 }], { duration: d, easing: 'ease-out' });
      a.onfinish = () => fx.remove();
    }
    function caught(it) {
      it.done = true; it.el.remove();
      const k = it.p.kind; tally[k]++; const pts = KINDS[k].pts; total += pts; sEl.textContent = String(total);
      sEl.classList.remove('pop'); void sEl.offsetWidth; sEl.classList.add('pop');
      basket.classList.remove('yes', 'hit'); void basket.offsetWidth; basket.classList.add(pts > 0 ? 'yes' : 'hit');
      pop((pts > 0 ? '+' : '−') + Math.abs(pts), it.x + it.size / 2, by - 6, pts < 0 ? 'neg' : k === 'gold' ? 'big' : '');
      ctx.vibrate(pts > 0 ? 10 : [30, 30, 50]);
    }
    function frame(now) {
      if (over) return;
      const el = now - t0; const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
      while (nextSpawn < plan.length && plan[nextSpawn].at <= el) spawn(plan[nextSpawn++]);
      if (keyDir) tx = clamp(tx + keyDir * 760 * dt, 0, fieldW - bw);
      bx += (tx - bx) * Math.min(1, dt * 22); basket.style.transform = `translate3d(${bx.toFixed(1)}px,0,0)`;
      for (let i = live.length - 1; i >= 0; i--) {
        const it = live[i]; const prog = (el - it.p.at) / it.p.fall; const y = -it.size + prog * (by + bh * 0.55 + it.size);
        if (!it.done) {
          const bottom = y + it.size; const cx = it.x + it.size / 2;
          if (bottom >= by + bh * 0.12 && y <= by + bh * 0.5 && cx > bx + bw * 0.08 && cx < bx + bw * 0.92) { caught(it); live.splice(i, 1); continue; }
          if (y > fieldH) { it.el.remove(); live.splice(i, 1); continue; }
          it.el.style.transform = `translate3d(${it.x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
        }
      }
      const left = Math.max(0, DURATION - el);
      tEl.textContent = String(Math.ceil(left / 1000)); fill.style.transform = `scaleX(${(left / DURATION).toFixed(4)})`;
      if (left <= 0) return end();
      raf = requestAnimationFrame(frame);
    }
    function end() {
      if (over) return; over = true; cancelAnimationFrame(raf);
      const score = scoreOf(tally);
      later(() => ctx.finish(score, `đỏ ${tally.red} · vàng ${tally.gold} · bánh ${tally.banh} · pháo ${tally.cracker}`), 500);
    }
    return {
      start() {
        measure(); field.addEventListener('pointerdown', onDown); field.addEventListener('pointermove', onMove);
        field.addEventListener('touchstart', onTouchStart, { passive: false });
        field.addEventListener('touchmove', onTouchMove, { passive: false });
        addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('resize', measure);
        field.focus({ preventScroll: true });
        t0 = performance.now(); lastT = t0; raf = requestAnimationFrame(frame);
      },
      destroy() { over = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers.clear(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('resize', measure);
        field.removeEventListener('pointerdown', onDown); field.removeEventListener('pointermove', onMove);
        field.removeEventListener('touchstart', onTouchStart); field.removeEventListener('touchmove', onTouchMove);
        root.replaceChildren(); },
    };
  },
};
