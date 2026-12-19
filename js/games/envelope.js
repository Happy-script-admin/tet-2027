// Bóc phong bao – may rủi có quyết định: dừng đúng lúc để giữ lộc, hay tham mở thêm?
// 16 thẻ: 14 bao có điểm + 2 quả pháo ẩn. Có thể mở hết 14 bao an toàn để lấy trọn 570 điểm.
// Trúng pháo: mất nửa số đã gom (làm tròn xuống) và dừng. Người chơi có thể giữ lộc bất cứ lúc nào.
import { h, rng, shuffle, clamp } from '../util.js';
import { clampLuck, chanceWithLuck } from '../luck.js';

export const VALUES = [20, 20, 20, 30, 30, 30, 40, 40, 40, 50, 50, 60, 60, 80];
export const BOMB_COUNT = 2;
export const BOOM = 0;
export const MAX_PICKS = VALUES.length + BOMB_COUNT;
export const MAX_SCORE = VALUES.reduce((sum, value) => sum + value, 0);

/** Bố cục theo seed. Lucky dương đẩy pháo về cuối, Lucky âm đẩy pháo lên đầu. */
export function deal(seed, luck = 0) {
  const r = rng(seed + ':env');
  const l = clampLuck(luck);
  const remaining = [...VALUES, ...Array(BOMB_COUNT).fill(BOOM)];
  if (!l) return shuffle(remaining, r);
  const out = [];
  while (remaining.length) {
    const bombs = remaining.filter((v) => v === BOOM).length;
    const safe = remaining.length - bombs;
    const pBomb = bombs && safe ? chanceWithLuck(bombs / remaining.length, -l) : (bombs ? 1 : 0);
    const wantBomb = bombs > 0 && (safe === 0 || r() < pBomb);
    const pool = remaining.map((v, i) => ({ v, i })).filter((x) => (x.v === BOOM) === wantBomb);
    const selected = pool[Math.floor(r() * pool.length)];
    out.push(selected.v);
    remaining.splice(selected.i, 1);
  }
  return out;
}
/** Tính điểm từ chuỗi ô đã mở theo thứ tự và việc có dừng chủ động hay không (hàm thuần, dùng cho kiểm thử). */
export function settle(layout, picks) {
  let pot = 0; let n = 0; let boom = false;
  for (const i of picks) {
    if (n >= MAX_PICKS) break;
    n++;
    if (layout[i] === BOOM) { pot = Math.floor(pot / 2); boom = true; break; }
    pot += layout[i];
  }
  return { pot, opened: n, boom };
}

export default {
  id: 'envelope',
  maxScore: MAX_SCORE,
  rules: [
    'Có 16 thẻ úp: 14 bao lì xì có điểm lộc và 2 quả pháo được giấu ngẫu nhiên.',
    'Chạm để mở thẻ. Sau mỗi bao có lộc, bạn có thể chọn “Giữ lộc” hoặc mạo hiểm mở tiếp.',
    'Nếu mở được cả 14 bao lì xì mà không trúng pháo, bạn nhận trọn 570 điểm; hai quả pháo còn lại sẽ được lật ra khi kết thúc.',
    'Trúng một quả pháo: mất một nửa lộc đã gom (làm tròn xuống) và kết thúc ngay.',
  ],
  scoring: ['Điểm = lộc đã gom khi bạn giữ lộc / mở đủ 14 bao an toàn / trúng pháo.', 'Giá trị 14 bao: 20, 20, 20, 30, 30, 30, 40, 40, 40, 50, 50, 60, 60, 80. Tối đa 570.'],
  create(ctx) {
    const { root, cfg } = ctx;
    // Deal là thứ tự kết quả theo lượt mở, không phải vị trí trên lưới.
    // Người chơi có thể chọn ô bất kỳ; vì vậy gán kết quả vào ô tại thời điểm mở.
    const draw = deal(ctx.seed, ctx.luck);
    const layout = Array(MAX_PICKS).fill(null);
    const picks = [];
    let pot = 0; let over = false; let busy = false; let t0 = 0; let watch = 0;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    if (ctx.reduceMotion) root.classList.add('rm');

    const potEl = h('b', '0');
    const openedEl = h('b', `0/${MAX_PICKS}`);
    const msg = h('p.g-envelope-msg', 'Chạm một phong bao để mở.');
    const keep = h('button.btn.gold', { type: 'button', disabled: true, onclick: () => stop('keep') }, 'Giữ lộc');
    const grid = h('div.g-envelope-grid');
    const stage = h('div.g-envelope-stage', grid);
    const cells = layout.map((v, i) => {
      const cell = h('button.g-envelope-cell', { type: 'button', style: { '--i': i }, 'aria-label': `Phong bao ${i + 1}`, onclick: () => open(i) },
        h('span.g-envelope-inner',
          h('img.g-envelope-img.closed', { src: ctx.asset('envelope_closed'), alt: '', draggable: 'false' }),
          h('img.g-envelope-img.open', { src: ctx.asset('envelope_open'), alt: '', draggable: 'false' }),
          h('img.g-envelope-img.crack', { src: ctx.asset('envelope_cracker'), alt: '', draggable: 'false' }),
          h('span.g-envelope-amt')));
      grid.append(cell);
      return cell;
    });
    root.append(h('div.g-game.g-envelope',
      h('div.g-hud', h('div.g-chip.big', h('span.g-chip-l', 'Lộc đã gom'), potEl), h('div.g-chip', h('span.g-chip-l', 'Đã mở'), openedEl)),
      stage,
      h('div.g-envelope-panel', msg, h('div.g-envelope-actions', keep))));

    const label = (v) => (v === BOOM ? 'Pháo!' : String(v));
    function fit() {
      const W = root.clientWidth || 360; const H = stage.clientHeight || 420; const gap = 8;
      const cols = 4; const rows = Math.ceil(layout.length / cols);
      const cw = Math.floor(Math.min((W - 32 - gap * (cols - 1)) / cols, ((H - gap * (rows - 1)) / rows) * 0.75));
      grid.style.setProperty('--cw', clamp(cw, 52, 120) + 'px'); grid.style.setProperty('--gap', gap + 'px');
    }
    const onResize = () => fit();

    function setPot(v) { pot = v; potEl.textContent = String(v); potEl.classList.remove('pop'); void potEl.offsetWidth; potEl.classList.add('pop'); }
    function open(i) {
      if (over || busy || picks.includes(i)) return;
      const v = draw[picks.length];
      layout[i] = v;
      picks.push(i); const cell = cells[i];
      openedEl.textContent = `${picks.length}/${MAX_PICKS}`;
      cell.querySelector('.g-envelope-amt').textContent = label(v);
      cell.classList.add('is-open'); cell.disabled = true;
      if (v === BOOM) {
        cell.classList.add('boom'); ctx.vibrate([40, 40, 80]);
        const lost = Math.ceil(pot / 2);
        msg.textContent = lost ? `Trúng pháo! Mất ${lost} điểm lộc.` : 'Trúng pháo! May là chưa gom gì.';
        setPot(Math.floor(pot / 2)); keep.disabled = true; busy = true;
        later(() => stop('boom'), 1700);
        return;
      }
      ctx.vibrate(18); setPot(pot + v);
      const safeOpened = picks.reduce((count, pick) => count + (layout[pick] === BOOM ? 0 : 1), 0);
      if (safeOpened >= VALUES.length) {
        msg.textContent = `Tuyệt vời! Bạn đã mở đủ ${VALUES.length} bao lì xì mà không trúng pháo. Nhận trọn ${MAX_SCORE} điểm!`;
        keep.disabled = true; busy = true; later(() => stop('full'), 1200); return;
      }
      keep.disabled = false; keep.textContent = `Giữ lộc ${pot}`;
      const left = layout.length - picks.length;
      const bombsLeft = BOMB_COUNT - picks.filter((pick) => layout[pick] === BOOM).length;
      msg.textContent = `+${v}! Còn ${left} thẻ, gồm ${VALUES.length - safeOpened} bao có lộc và ${bombsLeft} quả pháo. Giữ lộc hay mở tiếp?`;
    }
    function stop(why) {
      if (over) return; over = true; busy = true; keep.disabled = true;
      // Gán các kết quả còn lại vào ô chưa mở chỉ để lật bài khi kết thúc.
      const remaining = draw.slice(picks.length);
      let next = 0;
      layout.forEach((v, i) => { if (v === null) layout[i] = remaining[next++]; });
      grid.classList.add('locked');
      layout.forEach((v, i) => { if (picks.includes(i)) return; const c = cells[i]; c.disabled = true; c.querySelector('.g-envelope-amt').textContent = label(v); c.classList.add('ghost-reveal', v === BOOM ? 'ghost-crack' : 'ghost-open'); });
      if (why === 'keep') msg.textContent = `Giữ lộc ${pot} điểm. Chúc mừng!`;
      else if (why === 'full') msg.textContent = `Mở đủ ${VALUES.length} bao có lộc: ${pot} điểm.`;
      const s = settle(layout, picks);
      const word = why === 'boom' ? 'trúng pháo' : why === 'keep' ? 'giữ lộc' : why === 'time' ? 'hết giờ' : 'mở đủ bao có lộc';
      later(() => ctx.finish(s.pot, `${s.opened} phong bao · ${word}`), ctx.reduceMotion ? 300 : 1100);
    }

    return {
      start() {
        t0 = performance.now(); fit(); addEventListener('resize', onResize);
        const limit = Math.max(5000, (cfg.maxMs || 300000) - 12000);
        watch = setInterval(() => { if (!over && performance.now() - t0 > limit) stop('time'); }, 1000);
      },
      destroy() { over = true; clearInterval(watch); timers.forEach(clearTimeout); timers.clear(); removeEventListener('resize', onResize); root.replaceChildren(); },
    };
  },
};
