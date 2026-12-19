// Đuổi hình bắt chữ – 8 câu lấy theo seed từ ngân hàng câu đố, 25 giây mỗi câu.
// Đáp án KHÔNG nằm trong mã nguồn: chỉ có băm SHA-256 (xem scripts/build-puzzles.mjs).
import { h, rng, shuffle, normalizeVN, clamp } from '../util.js';
import { clampLuck } from '../luck.js';
import { PUZZLES } from '../../data/puzzles.js?v=20261219-lucky';

export const SALT = 'hlx-guess-v1:';
export const COUNT = 8;
export const Q_MS = 25000;
export const HINT_COST = 10;

export async function sha256hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Các băm cần thử của một câu trả lời: có dấu cách và không dấu cách. */
export async function answerHashes(text) {
  const n = normalizeVN(text); if (!n) return [];
  return [await sha256hex(SALT + n), await sha256hex(SALT + n.replace(/ /g, ''))];
}
export async function isCorrect(puzzle, text) {
  const hs = await answerHashes(text);
  return hs.some((x) => x === puzzle.answerHash || puzzle.altHashes.includes(x));
}
export const pointsFor = (remainMs, usedHint) => 30 + Math.ceil((20 * clamp(remainMs, 0, Q_MS)) / Q_MS) - (usedHint ? HINT_COST : 0);
export function pick(seed, bank = PUZZLES, luck = 0) {
  const l = clampLuck(luck);
  if (!l) return shuffle(bank, rng(seed + ':guess')).slice(0, COUNT);
  const r = rng(seed + ':guess');
  const pool = [...bank]; const selected = [];
  while (selected.length < COUNT && pool.length) {
    const weights = pool.map((p) => Math.exp((-l / 100) * 2.75 * ((Number(p.difficulty) || 3) - 3)));
    const total = weights.reduce((sum, w) => sum + w, 0);
    let roll = r() * total; let chosen = weights.length - 1;
    for (let i = 0; i < weights.length; i++) { roll -= weights[i]; if (roll <= 0) { chosen = i; break; } }
    selected.push(pool.splice(chosen, 1)[0]);
  }
  return selected;
}

export default {
  id: 'guess',
  maxScore: 400,
  rules: [
    'Mỗi lượt có 8 câu, mỗi câu 25 giây. Nhìn hình và gõ đáp án (không cần dấu, không phân biệt hoa thường).',
    'Được thử nhiều lần trong thời gian của câu. Bí quá thì bấm “Gợi ý” để thấy chữ cái đầu mỗi từ (bị trừ 10 điểm câu đó).',
    'Hết giờ câu nào thì câu đó 0 điểm và chuyển câu tiếp theo.',
  ],
  scoring: ['Đúng: 30 + 20 × (giây còn lại / 25) điểm, làm tròn lên (tối đa 50 mỗi câu).', 'Dùng gợi ý: trừ 10 điểm của câu đó. Tối đa cả lượt 400 điểm.'],
  create(ctx) {
    const { root } = ctx;
    const qs = pick(ctx.seed, PUZZLES, ctx.luck);
    let i = -1; let score = 0; let right = 0; let hints = 0; let over = false; let qStart = 0; let usedHint = false; let busy = false; let raf = 0; let cur = null;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    if (ctx.reduceMotion) root.classList.add('rm');

    const nEl = h('b', `1/${COUNT}`); const sEl = h('b', '0');
    const fill = h('i.g-guess-barfill');
    const clue = h('div.g-guess-clue'); const hintEl = h('div.g-guess-hint'); const maskEl = h('div.g-guess-mask');
    const input = h('input.g-guess-input', { type: 'text', inputmode: 'text', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', placeholder: 'Gõ đáp án…', maxlength: '40', 'aria-label': 'Đáp án' });
    const ok = h('button.btn.gold', { type: 'button', onclick: () => submit() }, 'Trả lời');
    const hintBtn = h('button.btn.paper.g-guess-hintbtn', { type: 'button', onclick: () => useHint() }, `Gợi ý (−${HINT_COST})`);
    const fb = h('p.g-guess-fb', { role: 'status' });
    const card = h('div.g-guess-card', clue, hintEl, maskEl);
    root.append(h('div.g-game.g-guess',
      h('div.g-hud', h('div.g-chip', h('span.g-chip-l', 'Câu'), nEl), h('div.g-chip', h('span.g-chip-l', 'Điểm'), sEl)),
      h('div.g-guess-bar', fill), card, fb,
      h('form.g-guess-form', { onsubmit: (e) => { e.preventDefault(); submit(); } }, input, h('div.g-guess-actions', hintBtn, ok))));

    function show(n) {
      cur = qs[n]; usedHint = false; busy = false; i = n;
      nEl.textContent = `${n + 1}/${COUNT}`;
      clue.replaceChildren();
      const img = cur.imageKey && ctx.hasAsset(cur.imageKey) ? ctx.asset(cur.imageKey) : '';
      if (img) clue.append(h('img', { src: img, alt: 'Hình câu đố' }));
      else clue.append(h('span.g-guess-emoji', { role: 'img', 'aria-label': 'Hình câu đố' }, cur.clue || '?'));
      hintEl.textContent = `Đáp án gồm ${cur.hint}`; maskEl.textContent = ''; maskEl.classList.remove('on');
      fb.textContent = ''; fb.className = 'g-guess-fb'; input.value = ''; input.disabled = false; ok.disabled = false; hintBtn.disabled = false;
      card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
      qStart = performance.now(); input.focus({ preventScroll: true });
    }
    function remain() { return Q_MS - (performance.now() - qStart); }
    function lock(on) { input.disabled = on; ok.disabled = on; hintBtn.disabled = on; busy = on; }
    function useHint() {
      if (busy || usedHint) return; usedHint = true; hints++; hintBtn.disabled = true;
      maskEl.textContent = cur.mask; maskEl.classList.add('on'); fb.textContent = `Đã dùng gợi ý: câu này trừ ${HINT_COST} điểm.`; fb.className = 'g-guess-fb';
      input.focus({ preventScroll: true });
    }
    async function submit() {
      if (busy || over) return; const text = input.value.trim(); if (!text) return;
      const n = i; const left = remain(); busy = true;
      const good = await isCorrect(cur, text);
      if (over || n !== i) return;
      if (!good) { busy = false; fb.textContent = 'Chưa đúng, thử lại nhé!'; fb.className = 'g-guess-fb bad'; card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); ctx.vibrate([20, 40, 20]); input.select(); return; }
      if (left <= 0) { return timeout(); }
      const pts = pointsFor(left, usedHint); score += pts; right++; sEl.textContent = String(score);
      lock(true); fb.textContent = `Đúng rồi! +${pts} điểm`; fb.className = 'g-guess-fb good'; ctx.vibrate(15);
      sEl.classList.remove('pop'); void sEl.offsetWidth; sEl.classList.add('pop');
      later(next, ctx.reduceMotion ? 500 : 1000);
    }
    function timeout() {
      if (over || busy && input.disabled) return; lock(true);
      maskEl.textContent = cur.mask; maskEl.classList.add('on');
      fb.textContent = 'Hết giờ câu này! 0 điểm.'; fb.className = 'g-guess-fb bad'; ctx.vibrate(40);
      later(next, ctx.reduceMotion ? 700 : 1300);
    }
    function next() { if (over) return; if (i + 1 >= COUNT) return end(); show(i + 1); }
    function end() {
      if (over) return; over = true; cancelAnimationFrame(raf);
      later(() => ctx.finish(clamp(score, 0, 400), `${right}/${COUNT} câu đúng · ${hints} gợi ý`), 300);
    }
    function loop() {
      if (over) return;
      const r = remain(); fill.style.transform = `scaleX(${clamp(r / Q_MS, 0, 1).toFixed(4)})`; fill.classList.toggle('low', r < 6000);
      if (r <= 0 && !input.disabled && !(busy)) timeout();
      raf = requestAnimationFrame(loop);
    }
    return {
      start() { show(0); raf = requestAnimationFrame(loop); },
      destroy() { over = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers.clear(); root.replaceChildren(); },
    };
  },
};
