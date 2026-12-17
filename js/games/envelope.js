// Trò "Bóc phong bao": 12 phong bao (11 có tiền + 1 quả pháo), tối đa 5 lượt, giữ lộc hoặc mở tiếp.
import { h, rng, shuffle, clamp } from '../util.js';

export const ENVELOPE_VALUES = [20, 20, 30, 30, 40, 40, 50, 50, 60, 60, 80]; // 0 = pháo thêm ở dưới
export const ENVELOPE_MAX_PICKS = 5;

/** Bố cục 12 phong bao theo seed: mảng số, 0 là quả pháo. */
export function envelopeLayout(seed) {
  return shuffle([...ENVELOPE_VALUES, 0], rng(String(seed) + ':envelope'));
}

/**
 * Tính điểm từ chuỗi giá trị đã mở (theo thứ tự). Dừng ở pháo (mất nửa số đã gom, làm tròn xuống) hoặc sau 5 bao.
 * Người chơi giữ lộc = dừng mở: điểm là số đã gom.
 */
export function scoreEnvelope(opened) {
  let pot = 0, n = 0, exploded = false;
  for (const v of opened) {
    if (n >= ENVELOPE_MAX_PICKS) break;
    n++;
    if (v === 0) { pot = Math.floor(pot / 2); exploded = true; break; }
    pot += v;
  }
  return { score: pot, opens: n, exploded };
}

export function envelopeDetail(opened) {
  const { score, opens, exploded } = scoreEnvelope(opened);
  return exploded ? `${opens} bao · dính pháo, còn ${score}` : `${opens} bao · giữ lộc ${score}`;
}

export default {
  id: 'envelope',
  maxScore: 300,
  rules: [
    'Có 12 phong bao: 11 bao có lộc, 1 bao là quả pháo.',
    'Mỗi lượt chọn một phong bao, tối đa 5 lượt.',
    'Sau mỗi lần mở, bạn chọn: giữ lộc để chốt điểm, hoặc mở tiếp để thử vận may.',
    'Mở trúng pháo: mất một nửa số lộc đã gom và kết thúc ngay.',
  ],
  scoring: [
    'Điểm = số lộc đã gom khi bạn giữ lộc (hoặc sau bao thứ 5).',
    'Trúng pháo: còn lại một nửa số đã gom, làm tròn xuống.',
    'Các bao có lộc: 20, 20, 30, 30, 40, 40, 50, 50, 60, 60, 80. Tối đa 300 điểm.',
  ],
  create(ctx) {
    const layout = envelopeLayout(ctx.seed);
    const cfg = ctx.cfg || {};
    const rm = !!ctx.reduceMotion;
    const limitMs = Math.max(6000, (cfg.maxMs || 300000) - 6000);
    const opened = [];          // giá trị theo thứ tự mở
    const openedIdx = new Set();
    let phase = 'choose';       // choose | decide | over
    let pot = 0, finished = false, destroyed = false, started = false;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms); timers.add(t); return t; };

    // ── DOM
    const pips = Array.from({ length: ENVELOPE_MAX_PICKS }, () => h('i.g-pip'));
    const potEl = h('b.g-envelope-pot', '0');
    const hud = h('div.g-hud',
      h('div.g-chip', h('span.g-chip-l', 'Lượt'), h('span.g-pips', pips)),
      h('div.g-chip.big', h('span.g-chip-l', 'Đã gom'), potEl));
    const cells = layout.map((v, i) => {
      const closed = h('img.g-envelope-img.closed', { src: ctx.asset('envelope_closed'), alt: '', draggable: 'false' });
      const open = h('img.g-envelope-img.open', { src: ctx.asset('envelope_open'), alt: '', draggable: 'false' });
      const crack = h('img.g-envelope-img.crack', { src: ctx.asset('envelope_cracker'), alt: '', draggable: 'false' });
      const amt = h('span.g-envelope-amt');
      const btn = h('button.g-envelope-cell', { type: 'button', 'aria-label': `Phong bao ${i + 1}`, onclick: () => pick(i) },
        h('span.g-envelope-inner', closed, open, crack, amt));
      btn.style.setProperty('--i', i);
      return { btn, amt, v };
    });
    const grid = h('div.g-envelope-grid', cells.map((c) => c.btn));
    const gridWrap = h('div.g-envelope-stage', grid);
    const msg = h('p.g-envelope-msg', { 'aria-live': 'polite' });
    const keepBtn = h('button.btn.gold.grow', { type: 'button', onclick: () => keep() }, 'Giữ lộc');
    const moreBtn = h('button.btn.ghost.grow', { type: 'button', onclick: () => more() }, 'Mở tiếp');
    const actions = h('div.g-envelope-actions', keepBtn, moreBtn);
    const panel = h('div.g-envelope-panel', msg, actions);
    const el = h('div.g-game.g-envelope' + (rm ? '.rm' : ''), hud, gridWrap, panel);
    ctx.root.append(el);

    function layoutGrid() {
      const W = gridWrap.clientWidth, H = gridWrap.clientHeight;
      if (!W || !H) return;
      const gap = clamp(W * 0.025, 6, 14);
      let best = null;
      for (const cols of [4, 3]) {
        const rows = 12 / cols;
        const cw = Math.min((W - gap * (cols - 1)) / cols, ((H - gap * (rows - 1)) / rows) * 0.75);
        if (!best || cw > best.cw) best = { cols, cw };
      }
      const cw = Math.floor(clamp(best.cw, 44, 150));
      grid.style.setProperty('--cw', cw + 'px');
      grid.style.setProperty('--cols', best.cols);
      grid.style.setProperty('--gap', gap + 'px');
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(layoutGrid) : null;
    ro?.observe(gridWrap); layoutGrid();

    function setMsg(t) { msg.textContent = t; }
    function setPhase(p) {
      phase = p;
      el.dataset.phase = p; // chỉ trạng thái giao diện, không chứa đáp án
      actions.hidden = p !== 'decide';
      grid.classList.toggle('locked', p !== 'choose');
      cells.forEach((c, i) => { c.btn.disabled = p !== 'choose' || openedIdx.has(i); });
      pips.forEach((p2, i) => { p2.classList.toggle('on', i < opened.length); });
    }
    function showPot(n) { potEl.textContent = String(n); if (!rm) { potEl.classList.remove('pop'); void potEl.offsetWidth; potEl.classList.add('pop'); } }

    function pick(i) {
      if (!started || finished || phase !== 'choose' || openedIdx.has(i)) return;
      const c = cells[i]; const v = c.v;
      openedIdx.add(i); opened.push(v);
      c.btn.classList.add('is-open');
      if (v === 0) {
        c.btn.classList.add('boom');
        ctx.vibrate?.([50, 40, 90]);
        const res = scoreEnvelope(opened);
        c.amt.textContent = 'Pháo!';
        pot = res.score; showPot(pot);
        setMsg(`Đùng! Pháo nổ, lộc còn một nửa: ${pot}.`);
        setPhase('over'); revealRest(); later(() => end(), rm ? 700 : 1700);
        return;
      }
      ctx.vibrate?.(14);
      pot += v; c.amt.textContent = String(v); showPot(pot);
      if (opened.length >= ENVELOPE_MAX_PICKS) {
        setMsg(`Đã mở đủ ${ENVELOPE_MAX_PICKS} bao. Lộc của bạn: ${pot}.`);
        setPhase('over'); revealRest(); later(() => end(), rm ? 700 : 1500);
        return;
      }
      setMsg(`Được ${v}! Còn ${ENVELOPE_MAX_PICKS - opened.length} lượt. Giữ lộc hay mở tiếp?`);
      keepBtn.textContent = `Giữ lộc · ${pot}`;
      setPhase('decide');
      later(() => keepBtn.focus?.({ preventScroll: true }), 50);
    }
    function revealRest() {
      cells.forEach((c, i) => {
        if (openedIdx.has(i)) return;
        c.btn.classList.add('ghost-reveal');
        c.amt.textContent = c.v === 0 ? 'Pháo' : String(c.v);
        c.btn.classList.add(c.v === 0 ? 'ghost-crack' : 'ghost-open');
      });
    }
    function keep() {
      if (finished || phase !== 'decide') return;
      ctx.vibrate?.(20);
      setMsg(`Đã giữ lộc: ${pot}. Chúc mừng!`);
      setPhase('over'); revealRest(); later(() => end(), rm ? 500 : 1200);
    }
    function more() {
      if (finished || phase !== 'decide') return;
      setMsg('Chọn một phong bao nữa. Coi chừng pháo!');
      setPhase('choose');
    }
    function end() {
      if (finished) return;
      finished = true;
      const res = scoreEnvelope(opened);
      ctx.finish(res.score, envelopeDetail(opened));
    }

    return {
      start() {
        started = true;
        setPhase('choose');
        setMsg('Chọn một phong bao. Trong 12 bao có 1 quả pháo, hãy cẩn thận.');
        // Hết giờ an toàn: tự giữ lộc trước hạn của host.
        later(() => { if (!finished) { phase = 'over'; end(); } }, limitMs);
      },
      destroy() {
        destroyed = true; finished = true;
        timers.forEach(clearTimeout); timers.clear();
        ro?.disconnect(); el.remove();
      },
    };
  },
};
