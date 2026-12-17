// Trò "Lật thẻ Tết": 8 cặp biểu tượng trên lưới 4×4, tối đa 120 giây.
import { h, rng, shuffle, clamp } from '../util.js';

export const MEMORY_PAIRS = 8;
export const MEMORY_LIMIT_MS = 120000;

/** Bố cục 16 thẻ (số 1..8, mỗi số hai lần) theo seed. */
export function memoryLayout(seed) {
  const a = [];
  for (let i = 1; i <= MEMORY_PAIRS; i++) a.push(i, i);
  return shuffle(a, rng(String(seed) + ':memory'));
}

/**
 * Điểm = cặp×15 + (chỉ khi đủ 8 cặp) thưởng thời gian clamp(round(120 − giây×1.5),0,120)
 * + thưởng ít lượt clamp(60 − 4×(lượt−8),0,60). `ms` = thời điểm ghép xong cặp cuối.
 */
export function scoreMemory({ pairs, ms, moves }) {
  const p = clamp(Math.floor(pairs) || 0, 0, MEMORY_PAIRS);
  let s = p * 15;
  if (p === MEMORY_PAIRS) {
    s += clamp(Math.round(120 - (ms / 1000) * 1.5), 0, 120);
    s += clamp(60 - 4 * (Math.max(0, moves) - MEMORY_PAIRS), 0, 60);
  }
  return s;
}
export function memoryDetail({ pairs, ms, moves }) {
  return `${pairs}/${MEMORY_PAIRS} cặp · ${moves} lượt · ${Math.round(ms / 1000)}s`;
}

const fmtClock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export default {
  id: 'memory',
  maxScore: 300,
  rules: [
    'Lật hai thẻ mỗi lượt, tìm đủ 8 cặp biểu tượng ngày Tết giống nhau.',
    'Hai thẻ khác nhau sẽ úp lại, hãy nhớ vị trí của chúng.',
    'Bạn có tối đa 120 giây. Đồng hồ chạy ngay khi bắt đầu.',
  ],
  scoring: [
    'Mỗi cặp ghép đúng: 15 điểm.',
    'Ghép đủ 8 cặp: thưởng thời gian, 120 trừ 1,5 điểm mỗi giây (tối đa 120).',
    'Ghép đủ 8 cặp: thưởng ít lượt, 60 trừ 4 điểm cho mỗi lượt vượt quá 8 (tối đa 60).',
    'Tối đa 300 điểm.',
  ],
  create(ctx) {
    const layout = memoryLayout(ctx.seed);
    const rm = !!ctx.reduceMotion;
    const limit = Math.min(MEMORY_LIMIT_MS, Math.max(8000, (ctx.cfg?.maxMs || 600000) - 6000));
    let t0 = 0, pairs = 0, moves = 0, finished = false, destroyed = false, started = false, lock = false;
    let first = -1, raf = 0;
    const matched = new Set();
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms); timers.add(t); return t; };

    const stat = (label) => { const v = h('b', '0'); return { v, el: h('div.g-chip.col', h('span.g-chip-l', label), v) }; };
    const sTime = stat('Thời gian'), sPairs = stat('Cặp'), sMoves = stat('Lượt');
    sTime.v.textContent = fmtClock(limit); sPairs.v.textContent = `0/${MEMORY_PAIRS}`;
    const hud = h('div.g-hud.three', sTime.el, sPairs.el, sMoves.el);

    const cards = layout.map((k, i) => {
      const back = h('span.g-memory-face.back', h('img', { src: ctx.asset('memory_back'), alt: '', draggable: 'false' }));
      const front = h('span.g-memory-face.front', h('img', { src: ctx.asset('memory_' + k), alt: '', draggable: 'false' }));
      const btn = h('button.g-memory-card', { type: 'button', 'aria-label': `Thẻ ${i + 1}, đang úp`, onclick: () => flip(i), onkeydown: (e) => nav(e, i) },
        h('span.g-memory-flip', back, front));
      return { btn, k };
    });
    const grid = h('div.g-memory-grid', cards.map((c) => c.btn));
    const stage = h('div.g-memory-stage', grid);
    const el = h('div.g-game.g-memory' + (rm ? '.rm' : ''), hud, stage);
    ctx.root.append(el);

    function layoutGrid() {
      const W = stage.clientWidth, H = stage.clientHeight;
      if (!W || !H) return;
      const gap = clamp(W * 0.022, 6, 12);
      const cw = Math.floor(clamp(Math.min((W - gap * 3) / 4, ((H - gap * 3) / 4) * 0.75), 44, 150));
      grid.style.setProperty('--cw', cw + 'px'); grid.style.setProperty('--gap', gap + 'px');
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(layoutGrid) : null;
    ro?.observe(stage); layoutGrid();

    function nav(e, i) {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
      if (!d) return;
      const j = i + d;
      if (j >= 0 && j < 16 && Math.floor(j / 4) === Math.floor(i / 4) + Math.trunc(d / 4)) { e.preventDefault(); cards[j].btn.focus(); }
    }
    const label = (i, up) => { cards[i].btn.setAttribute('aria-label', up ? `Thẻ ${i + 1}: ${NAMES[cards[i].k - 1]}` : `Thẻ ${i + 1}, đang úp`); };
    const NAMES = ['bánh chưng', 'hoa đào', 'hoa mai', 'đèn lồng', 'pháo', 'mâm ngũ quả', 'con dê', 'câu đối'];
    const up = (i) => { cards[i].btn.classList.add('up'); label(i, true); };
    const down = (i) => { cards[i].btn.classList.remove('up'); label(i, false); };

    function flip(i) {
      if (!started || finished || lock || matched.has(i) || i === first) return;
      ctx.vibrate?.(8);
      up(i);
      if (first < 0) { first = i; return; }
      const a = first, b = i; first = -1;
      moves++; sMoves.v.textContent = String(moves);
      if (cards[a].k === cards[b].k) {
        matched.add(a); matched.add(b); pairs++;
        sPairs.v.textContent = `${pairs}/${MEMORY_PAIRS}`;
        ctx.vibrate?.([12, 30, 20]);
        later(() => [a, b].forEach((x) => { cards[x].btn.classList.add('done'); cards[x].btn.disabled = true; }), rm ? 0 : 380);
        if (pairs === MEMORY_PAIRS) { const ms = performance.now() - t0; lock = true; later(() => end(ms), rm ? 300 : 900); }
      } else {
        lock = true;
        later(() => { down(a); down(b); lock = false; }, 680);
      }
    }
    function end(ms) {
      if (finished) return;
      finished = true; cancelAnimationFrame(raf);
      const r = { pairs, moves, ms };
      ctx.finish(scoreMemory(r), memoryDetail(r));
    }
    function tick() {
      if (finished) return;
      const left = limit - (performance.now() - t0);
      sTime.v.textContent = fmtClock(left);
      sTime.el.classList.toggle('warn', left < 15000);
      if (left <= 0) { lock = true; end(limit); return; }
      raf = requestAnimationFrame(tick);
    }
    return {
      start() { started = true; t0 = performance.now(); raf = requestAnimationFrame(tick); cards[0].btn.focus?.({ preventScroll: true }); },
      destroy() { destroyed = true; finished = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers.clear(); ro?.disconnect(); el.remove(); },
    };
  },
};
