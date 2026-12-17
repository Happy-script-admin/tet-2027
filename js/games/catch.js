// Trò "Hứng lộc": kéo chiếc mâm hứng 75 vật phẩm rơi theo đồng hồ (performance.now), điểm tính từ nhật ký sự kiện.
import { h, rng, shuffle, clamp } from '../util.js';

export const CATCH_COUNTS = { red: 40, gold: 10, banh: 5, cracker: 20 };
export const CATCH_VALUES = { red: 6, gold: 15, banh: 10, cracker: -10 };
export const CATCH_INTERVAL_MS = 600;   // thả đều mỗi 600ms
export const CATCH_FIRST_MS = 600;      // vật đầu tiên rơi sau 0,6s
const ASSET_KEY = { red: 'catch_red', gold: 'catch_gold', banh: 'catch_banh', cracker: 'catch_cracker' };

/** Túi 75 vật phẩm xáo theo seed + vị trí ngang + thời gian rơi (cũng theo seed). */
export function catchSchedule(seed) {
  const r = rng(String(seed) + ':catch');
  const bag = [];
  for (const [t, n] of Object.entries(CATCH_COUNTS)) for (let i = 0; i < n; i++) bag.push(t);
  return shuffle(bag, r).map((type, i) => ({
    i, type,
    t: CATCH_FIRST_MS + i * CATCH_INTERVAL_MS,        // mốc bắt đầu rơi (ms từ lúc start)
    x: 0.1 + r() * 0.8,                               // tâm ngang, tỉ lệ theo bề rộng sân
    dur: Math.round(2000 + r() * 800),                // thời gian rơi tới miệng mâm
    spin: (r() - 0.5) * 140,                          // độ/giây (chỉ để trang trí)
  }));
}

/** events: [{type, caught}] – điểm = max(0, tổng giá trị các vật đã hứng). */
export function scoreCatch(events) {
  let s = 0;
  for (const e of events) if (e && e.caught && e.type in CATCH_VALUES) s += CATCH_VALUES[e.type];
  return Math.max(0, s);
}
export function catchDetail(events) {
  const n = { red: 0, gold: 0, banh: 0, cracker: 0 };
  for (const e of events) if (e.caught) n[e.type]++;
  return `hứng ${n.red}/${CATCH_COUNTS.red} đỏ · ${n.gold} vàng · ${n.banh} bánh · ${n.cracker} pháo`;
}

export default {
  id: 'catch',
  maxScore: 450,
  rules: [
    'Kéo ngón tay sang trái/phải để di chuyển chiếc mâm (máy tính: phím mũi tên hoặc di chuột).',
    'Hứng lì xì đỏ, thỏi vàng và bánh chưng đang rơi từ trời.',
    'Tránh quả pháo: hứng nhầm sẽ bị trừ điểm.',
    'Vật phẩm rơi đều đặn trong khoảng 45 giây rồi trò chơi tự kết thúc.',
  ],
  scoring: [
    'Lì xì đỏ +6, bánh chưng +10, thỏi vàng +15, pháo −10.',
    'Điểm = tổng các vật đã hứng, không âm.',
    'Có 40 lì xì, 10 thỏi vàng, 5 bánh chưng và 20 pháo rơi cho mỗi lượt.',
  ],
  create(ctx) {
    const sched = catchSchedule(ctx.seed);
    const rm = !!ctx.reduceMotion;
    const lastLand = sched[sched.length - 1].t + sched[sched.length - 1].dur;
    const limitMs = Math.max(10000, (ctx.cfg?.maxMs || 120000) - 6000);
    const events = [];
    const live = new Map();           // i -> {el, rec}
    let started = false, finished = false, destroyed = false, t0 = 0, raf = 0, lastT = 0, nextSpawn = 0, resolved = 0;
    let W = 0, H = 0, S = 56, bw = 110, bh = 55, mouthY = 0, bx = 0, target = 0, dragging = false, dragPX = 0, dragBX = 0, kdir = 0;
    let running = 0;

    const scoreEl = h('b', '0'), timeEl = h('b', '0');
    const bar = h('i.g-catch-barfill');
    const hud = h('div.g-catch-hud',
      h('div.g-chip.dark', h('span.g-chip-l', 'Lộc'), scoreEl),
      h('div.g-chip.dark', h('span.g-chip-l', 'Còn'), timeEl));
    const basketImg = h('img', { src: ctx.asset('catch_basket'), alt: '', draggable: 'false' });
    const basket = h('div.g-catch-basket', basketImg);
    const field = h('div.g-catch-field', { tabindex: '0', 'aria-label': 'Sân hứng lộc. Dùng phím mũi tên trái phải để di chuyển mâm.' }, basket);
    const el = h('div.g-game.g-catch' + (rm ? '.rm' : ''), field, hud, h('div.g-catch-bar', bar));
    const bg = ctx.asset('catch_bg');
    if (bg) el.style.setProperty('--bg', `url("${bg}")`);
    ctx.root.append(el);

    function measure() {
      W = field.clientWidth; H = field.clientHeight;
      if (!W || !H) return;
      S = clamp(W * 0.15, 46, 74);
      bw = clamp(W * 0.32, 100, 190); bh = bw / 2;
      const top = H - bh - Math.max(18, H * 0.035);
      basket.style.width = bw + 'px'; basket.style.height = bh + 'px';
      basket.style.top = top + 'px';
      mouthY = top + bh * 0.34;
      if (!bx) { bx = target = W / 2; }
      bx = clamp(bx, bw / 2, W - bw / 2); target = clamp(target, bw / 2, W - bw / 2);
      placeBasket();
    }
    const placeBasket = () => { basket.style.transform = `translate3d(${(bx - bw / 2).toFixed(1)}px,0,0)`; };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(field); measure();

    // ── điều khiển
    const lx = (e) => e.clientX - field.getBoundingClientRect().left;
    function pdown(e) {
      dragging = true; dragPX = lx(e); dragBX = target;
      try { field.setPointerCapture(e.pointerId); } catch { /* */ }
    }
    function pmove(e) {
      if (e.pointerType === 'mouse' && !dragging) { target = clamp(lx(e), bw / 2, W - bw / 2); return; }
      if (!dragging) return;
      target = clamp(dragBX + (lx(e) - dragPX), bw / 2, W - bw / 2);
    }
    const pup = () => { dragging = false; };
    field.addEventListener('pointerdown', pdown);
    field.addEventListener('pointermove', pmove);
    field.addEventListener('pointerup', pup);
    field.addEventListener('pointercancel', pup);
    const keys = new Set();
    const setDir = () => { kdir = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0); };
    const kd = (e) => { if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) { if (e.target?.closest?.('input,textarea,select')) return; keys.add(e.key); setDir(); e.preventDefault(); } };
    const ku = (e) => { keys.delete(e.key); setDir(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

    // ── vật phẩm
    function spawn(rec) {
      const img = h('img', { src: ctx.asset(ASSET_KEY[rec.type]), alt: '', draggable: 'false' });
      const it = h('div.g-catch-item', { style: { width: S + 'px', height: S + 'px' } }, img);
      field.append(it);
      live.set(rec.i, { el: it, rec });
    }
    const itemPos = (rec, now) => {
      const p = (now - rec.t) / rec.dur;
      const D = mouthY + S * 0.5;
      return { x: rec.x * W, y: -S + (D + S * 0.5) * p, p };
    };
    function resolve(rec, now) {
      const o = live.get(rec.i); if (!o) return;
      const { x, y } = itemPos(rec, now);
      const half = bw * 0.44 + S * 0.12;
      const caught = Math.abs(x - bx) <= half;
      events.push({ type: rec.type, caught });
      resolved++;
      if (caught) {
        live.delete(rec.i);
        const v = CATCH_VALUES[rec.type];
        showScore(v, x, mouthY - S * 0.6);
        if (v < 0) { ctx.vibrate?.([40, 30, 60]); basket.classList.remove('hit'); void basket.offsetWidth; basket.classList.add('hit'); }
        else { ctx.vibrate?.(10); basket.classList.remove('yes'); void basket.offsetWidth; basket.classList.add('yes'); }
        const tf = `translate3d(${(x - S / 2).toFixed(1)}px,${(y - S / 2).toFixed(1)}px,0)`;
        if (o.el.animate && !rm) {
          const a = o.el.animate([{ transform: tf, opacity: 1 }, { transform: `translate3d(${(x - S / 2).toFixed(1)}px,${(y - S / 2 + bh * 0.25).toFixed(1)}px,0) scale(.55)`, opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
          a.onfinish = () => o.el.remove();
        } else o.el.remove();
        refreshScore();
      } else o.missed = true;
    }
    function showScore(v, x, y) {
      const f = h('div.g-fx.g-catch-fx' + (v < 0 ? '.neg' : v >= 15 ? '.big' : ''), { style: { left: x + 'px', top: y + 'px' } }, (v > 0 ? '+' : '−') + Math.abs(v));
      field.append(f);
      if (rm || !f.animate) { setTimeout(() => f.remove(), 600); return; }
      f.animate([{ transform: 'translate(-50%,0)', opacity: 0 }, { transform: 'translate(-50%,-14px)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-52px)', opacity: 0 }], { duration: 800, easing: 'ease-out' }).onfinish = () => f.remove();
    }
    const refreshScore = () => { scoreEl.textContent = String(scoreCatch(events)); scoreEl.classList.remove('pop'); void scoreEl.offsetWidth; scoreEl.classList.add('pop'); };

    function tick(ts) {
      if (finished) return;
      const now = performance.now() - t0;
      const dt = Math.min(0.05, Math.max(0.001, (ts - (lastT || ts)) / 1000)); lastT = ts;
      // basket
      if (kdir) target = clamp(target + kdir * W * 0.95 * dt, bw / 2, W - bw / 2);
      bx += (target - bx) * (1 - Math.exp(-dt * 26));
      placeBasket();
      // spawn theo đồng hồ
      while (nextSpawn < sched.length && sched[nextSpawn].t <= now) spawn(sched[nextSpawn++]);
      for (const [i, o] of live) {
        const rec = o.rec; const { x, y, p } = itemPos(rec, now);
        if (!o.done && p >= 1 && !o.missed) resolve(rec, now);
        if (!live.has(i)) continue;
        if (y > H + S) { o.el.remove(); live.delete(i); continue; }
        const rot = rm ? 0 : rec.spin * (now - rec.t) / 1000;
        o.el.style.transform = `translate3d(${(x - S / 2).toFixed(1)}px,${(y - S / 2).toFixed(1)}px,0) rotate(${rot.toFixed(1)}deg)`;
        if (o.missed && !o.fading) { o.fading = true; }
      }
      const left = Math.max(0, lastLand - now);
      timeEl.textContent = Math.ceil(left / 1000) + 's';
      bar.style.transform = `scaleX(${clamp(1 - now / lastLand, 0, 1).toFixed(4)})`;
      if (resolved >= sched.length || now >= limitMs) { end(); return; }
      raf = requestAnimationFrame(tick);
    }
    function end() {
      if (finished) return; finished = true;
      cancelAnimationFrame(raf);
      setTimeout(() => { if (!destroyed) ctx.finish(scoreCatch(events), catchDetail(events)); }, rm ? 100 : 500);
    }

    return {
      start() {
        started = true; t0 = performance.now(); lastT = 0;
        timeEl.textContent = Math.ceil(lastLand / 1000) + 's';
        field.focus?.({ preventScroll: true });
        raf = requestAnimationFrame(tick);
      },
      destroy() {
        destroyed = true; finished = true; cancelAnimationFrame(raf);
        window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
        ro?.disconnect(); el.remove();
      },
    };
  },
};
