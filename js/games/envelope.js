// Bóc phong bao – may rủi có quyết định: dừng đúng lúc để giữ lộc, hay tham mở thêm?
// 12 phong bao: 11 có điểm {20,20,30,30,40,40,50,50,60,60,80} + 1 quả pháo. Mở tối đa 5.
// Trúng pháo: mất nửa số đã gom (làm tròn xuống) và dừng. Điểm = số gom được lúc dừng.
import { h, rng, shuffle, clamp } from '../util.js';

export const VALUES = [20, 20, 30, 30, 40, 40, 50, 50, 60, 60, 80];
export const MAX_PICKS = 5;
export const BOOM = 0;

/** Bố cục phong bao theo seed: mảng 12 phần tử, 0 = pháo. */
export const deal = (seed) => shuffle([...VALUES, BOOM], rng(seed + ':env'));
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
  maxScore: 300,
  rules: [
    'Có 12 phong bao úp: 11 phong bao có điểm lộc, 1 phong bao là quả pháo.',
    'Chạm để mở từng phong bao, tối đa 5 cái. Điểm mở được sẽ cộng vào “lộc đã gom”.',
    'Sau mỗi lần mở, bạn chọn “Giữ lộc” để chốt điểm, hoặc mở tiếp.',
    'Trúng quả pháo: mất một nửa lộc đã gom (làm tròn xuống) và kết thúc ngay.',
  ],
  scoring: ['Điểm = lộc đã gom khi bạn giữ lộc / mở đủ 5 / trúng pháo.', 'Điểm lộc các phong bao: 20, 20, 30, 30, 40, 40, 50, 50, 60, 60, 80. Tối đa 300.'],
  create(ctx) {
    const { root, cfg } = ctx;
    const layout = deal(ctx.seed);
    const picks = [];
    let pot = 0; let over = false; let busy = false; let t0 = 0; let watch = 0;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    if (ctx.reduceMotion) root.classList.add('rm');

    const potEl = h('b', '0');
    const pips = Array.from({ length: MAX_PICKS }, () => h('i.g-pip'));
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
      h('div.g-hud', h('div.g-chip.big', h('span.g-chip-l', 'Lộc đã gom'), potEl), h('div.g-chip', h('span.g-chip-l', 'Đã mở'), h('div.g-pips', pips))),
      stage,
      h('div.g-envelope-panel', msg, h('div.g-envelope-actions', keep))));

    const label = (v) => (v === BOOM ? 'Pháo!' : String(v));
    function fit() {
      const W = root.clientWidth || 360; const H = stage.clientHeight || 420; const gap = 8;
      const cw = Math.floor(Math.min((W - 32 - gap * 3) / 4, ((H - gap * 2) / 3) * 0.75));
      grid.style.setProperty('--cw', clamp(cw, 52, 120) + 'px'); grid.style.setProperty('--gap', gap + 'px');
    }
    const onResize = () => fit();

    function setPot(v) { pot = v; potEl.textContent = String(v); potEl.classList.remove('pop'); void potEl.offsetWidth; potEl.classList.add('pop'); }
    function open(i) {
      if (over || busy || picks.includes(i)) return;
      picks.push(i); const v = layout[i]; const cell = cells[i];
      pips[picks.length - 1].classList.add('on');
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
      if (picks.length >= MAX_PICKS) { msg.textContent = `+${v}! Đã mở đủ ${MAX_PICKS} phong bao.`; keep.disabled = true; busy = true; later(() => stop('full'), 1200); return; }
      keep.disabled = false; keep.textContent = `Giữ lộc ${pot}`;
      const left = layout.length - picks.length; const boomLeft = !picks.some((p) => layout[p] === BOOM);
      msg.textContent = `+${v}! Còn ${left} phong bao${boomLeft ? ', trong đó có 1 quả pháo' : ''}. Giữ lộc hay mở tiếp?`;
    }
    function stop(why) {
      if (over) return; over = true; busy = true; keep.disabled = true;
      grid.classList.add('locked');
      layout.forEach((v, i) => { if (picks.includes(i)) return; const c = cells[i]; c.disabled = true; c.querySelector('.g-envelope-amt').textContent = label(v); c.classList.add('ghost-reveal', v === BOOM ? 'ghost-crack' : 'ghost-open'); });
      if (why === 'keep') msg.textContent = `Giữ lộc ${pot} điểm. Chúc mừng!`;
      else if (why === 'full') msg.textContent = `Mở đủ 5 phong bao: ${pot} điểm.`;
      const s = settle(layout, picks);
      const word = why === 'boom' ? 'trúng pháo' : why === 'keep' ? 'giữ lộc' : why === 'time' ? 'hết giờ' : 'mở đủ 5';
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
