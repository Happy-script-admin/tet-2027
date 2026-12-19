// Lật thẻ – ghép 8 cặp biểu tượng Tết trong 120 giây. Nhanh tay, ít lượt lật thì điểm cao.
import { h, rng, shuffle, clamp } from '../util.js';
import { clampLuck, chanceWithLuck } from '../luck.js';

export const LIMIT_S = 120;
export const PAIRS = 8;
/** Công thức điểm (hàm thuần). Thưởng thời gian và thưởng ít lượt chỉ tính khi ghép đủ 8 cặp. */
export function scoreOf({ pairs, moves, sec }) {
  let s = pairs * 15;
  if (pairs >= PAIRS) s += clamp(Math.round(120 - sec * 1.5), 0, 120) + clamp(60 - 4 * (moves - PAIRS), 0, 60);
  return s;
}
export const deal = (seed) => shuffle(Array.from({ length: PAIRS * 2 }, (_, i) => (i >> 1) + 1), rng(seed + ':mem'));

/**
 * Gán hình cho một thẻ đúng một lần, ngay lúc người chơi lật nó.
 * preferredValue là hình của thẻ đầu trong lượt hiện tại; Lucky chỉ tác động
 * khi thẻ đang lật chưa từng được gán hình. Các thẻ đã biết không bao giờ đổi.
 */
export function assignCard(layout, remaining, index, preferredValue = null, luck = 0, random = Math.random) {
  const existing = layout[index];
  if (existing !== null && existing !== undefined) return { value: existing, assigned: false };

  const entries = Object.entries(remaining)
    .map(([value, count]) => [Number(value), Math.max(0, Number(count) || 0)])
    .filter(([, count]) => count > 0);
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  if (!total) return { value: null, assigned: false };

  let pool = entries;
  if (preferredValue !== null && preferredValue !== undefined) {
    const preferred = Number(preferredValue);
    const matchingCount = Number(remaining[preferred]) || 0;
    const otherCount = total - matchingCount;
    let wantMatch;

    if (matchingCount <= 0) wantMatch = false;
    else if (otherCount <= 0) wantMatch = true;
    else {
      const l = clampLuck(luck);
      if (l === 100) wantMatch = true;
      else if (l === -100) wantMatch = false;
      else wantMatch = random() < chanceWithLuck(matchingCount / total, l);
    }

    pool = entries.filter(([value]) => wantMatch ? value === preferred : value !== preferred);
    if (!pool.length) pool = entries;
  }

  const poolTotal = pool.reduce((sum, [, count]) => sum + count, 0);
  let ticket = Math.min(0.999999999999, Math.max(0, Number(random()) || 0)) * poolTotal;
  let chosen = pool[pool.length - 1][0];
  for (const [value, count] of pool) {
    if (ticket < count) {
      chosen = value;
      break;
    }
    ticket -= count;
  }

  layout[index] = chosen;
  remaining[chosen] -= 1;
  return { value: chosen, assigned: true };
}

export default {
  id: 'memory',
  maxScore: 300,
  rules: [
    'Có 16 thẻ úp, gồm 8 cặp hình Tết giống nhau. Chạm lật 2 thẻ mỗi lượt.',
    'Hai thẻ giống nhau thì ở lại, khác nhau thì úp xuống. Bạn có 120 giây.',
    'Ghép đủ 8 cặp càng nhanh, càng ít lượt thì càng được thưởng.',
  ],
  scoring: ['Mỗi cặp ghép được: 15 điểm (tối đa 120).', 'Ghép đủ 8 cặp: thưởng thời gian = 120 − 1,5 × số giây (0 đến 120).', 'Ghép đủ 8 cặp: thưởng ít lượt = 60 − 4 × (số lượt − 8) (0 đến 60). Một lượt là một lần lật 2 thẻ.'],
  create(ctx) {
    const { root } = ctx;
    const layout = Array(PAIRS * 2).fill(null);
    const remaining = Object.fromEntries(Array.from({ length: PAIRS }, (_, i) => [i + 1, 2]));
    const luckRng = rng(ctx.seed + ':mem-luck');
    const luck = clampLuck(ctx.luck);
    let first = -1; let lock = false; let pairs = 0; let moves = 0; let over = false; let t0 = 0; let tick = 0;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    if (ctx.reduceMotion) root.classList.add('rm');

    const tEl = h('b', String(LIMIT_S)); const pEl = h('b', `0/${PAIRS}`); const mEl = h('b', '0');
    const tChip = h('div.g-chip.col', h('span.g-chip-l', 'Còn lại'), tEl);
    const grid = h('div.g-memory-grid');
    const frontImages = [];
    const cards = Array.from({ length: PAIRS * 2 }, (_, i) => {
      const front = h('img', { alt: '', draggable: 'false' }); frontImages.push(front);
      const c = h('button.g-memory-card', { type: 'button', style: { '--i': i }, 'aria-label': `Thẻ ${i + 1}`, onclick: () => flip(i) },
        h('span.g-memory-flip',
          h('span.g-memory-face.back', h('img', { src: ctx.asset('memory_back'), alt: '', draggable: 'false' })),
          h('span.g-memory-face.front', front)));
      grid.append(c); return c;
    });
    root.append(h('div.g-game.g-memory',
      h('div.g-hud.three', tChip, h('div.g-chip.col', h('span.g-chip-l', 'Cặp'), pEl), h('div.g-chip.col', h('span.g-chip-l', 'Lượt'), mEl)),
      h('div.g-memory-stage', grid)));

    function fit() {
      const W = root.clientWidth || 360; const stageH = root.clientHeight - 96; const gap = 8;
      const cw = Math.floor(Math.min((W - 32 - gap * 3) / 4, ((stageH - gap * 3) / 4) * 0.75));
      grid.style.setProperty('--cw', clamp(cw, 48, 110) + 'px'); grid.style.setProperty('--gap', gap + 'px');
    }
    const onResize = () => fit();
    const secs = () => (performance.now() - t0) / 1000;

    function reveal(i, preferredValue = null) {
      const result = assignCard(layout, remaining, i, preferredValue, luck, luckRng);
      if (result.assigned) frontImages[i].src = ctx.asset('memory_' + result.value);
      return result.value;
    }
    function flip(i) {
      if (over || lock) return;
      const c = cards[i];
      if (c.disabled || c.classList.contains('up')) return;

      if (first < 0) {
        reveal(i);
        c.classList.add('up'); ctx.vibrate(8);
        first = i;
        return;
      }

      const a = first;
      // Thẻ đã từng lật sẽ giữ nguyên hình; Lucky chỉ chọn hình cho thẻ mới.
      reveal(i, layout[a]);
      c.classList.add('up'); ctx.vibrate(8);
      first = -1; moves++; mEl.textContent = String(moves);
      if (layout[a] === layout[i]) {
        pairs++; pEl.textContent = `${pairs}/${PAIRS}`; ctx.vibrate([14, 30, 14]);
        later(() => { cards[a].classList.add('done'); c.classList.add('done'); cards[a].disabled = c.disabled = true; }, 260);
        if (pairs >= PAIRS) end('xong');
      } else {
        lock = true;
        later(() => { cards[a].classList.remove('up'); c.classList.remove('up'); lock = false; }, ctx.reduceMotion ? 500 : 820);
      }
    }
    function end(why) {
      if (over) return; over = true; clearInterval(tick);
      const sec = Math.min(LIMIT_S, secs());
      const score = scoreOf({ pairs, moves, sec });
      const detail = `${pairs}/${PAIRS} cặp · ${moves} lượt · ${Math.round(sec)}s${why === 'time' ? ' · hết giờ' : ''}`;
      later(() => ctx.finish(score, detail), why === 'xong' ? 900 : 400);
    }

    return {
      start() {
        t0 = performance.now(); fit(); addEventListener('resize', onResize);
        tick = setInterval(() => {
          const left = Math.max(0, LIMIT_S - secs()); tEl.textContent = String(Math.ceil(left));
          tChip.classList.toggle('warn', left <= 15);
          if (left <= 0) end('time');
        }, 250);
      },
      destroy() { over = true; clearInterval(tick); timers.forEach(clearTimeout); timers.clear(); removeEventListener('resize', onResize); root.replaceChildren(); },
    };
  },
};
