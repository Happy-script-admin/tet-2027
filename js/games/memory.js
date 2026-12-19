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

/** Chỉ can thiệp khi người chơi đã lật thẻ đầu và chọn thẻ thứ hai; giữ nguyên 8 cặp. */
export function applyPairLuck(layout, first, second, available, luck, random) {
  const l = clampLuck(luck);
  const currentMatch = layout[first] === layout[second];
  if (!l) return { match: currentMatch, swapped: -1 };
  const base = 1 / Math.max(1, available.length + 1);
  const wantMatch = random() < chanceWithLuck(base, l);
  if (wantMatch === currentMatch) return { match: currentMatch, swapped: -1 };
  const swapAt = available.find((index) => wantMatch
    ? layout[index] === layout[first]
    : layout[index] !== layout[first]);
  if (swapAt === undefined) return { match: currentMatch, swapped: -1 };
  [layout[second], layout[swapAt]] = [layout[swapAt], layout[second]];
  return { match: layout[first] === layout[second], swapped: swapAt };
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
    let layout = null;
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

    function ensureLayout() {
      if (layout) return;
      layout = deal(ctx.seed);
      frontImages.forEach((img, index) => { img.src = ctx.asset('memory_' + layout[index]); });
    }
    function flip(i) {
      if (over || lock) return;
      ensureLayout();
      const c = cards[i];
      if (c.classList.contains('up')) return;
      if (first >= 0 && luck) {
        const available = cards.map((_, index) => index)
          .filter((index) => index !== first && index !== i && !cards[index].disabled && !cards[index].classList.contains('up'));
        const tuned = applyPairLuck(layout, first, i, available, luck, luckRng);
        if (tuned.swapped >= 0) {
          frontImages[i].src = ctx.asset('memory_' + layout[i]);
          frontImages[tuned.swapped].src = ctx.asset('memory_' + layout[tuned.swapped]);
        }
      }
      c.classList.add('up'); ctx.vibrate(8);
      if (first < 0) { first = i; return; }
      const a = first; first = -1; moves++; mEl.textContent = String(moves);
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
