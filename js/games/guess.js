// Trò "Đuổi hình bắt chữ": 8 câu lấy theo seed từ data/puzzles.js, 25 giây mỗi câu.
// Đáp án KHÔNG có dạng thô trong mã: so khớp bằng SHA-256('hlx-guess-v1:' + normalizeVN(nhập)).
import { h, rng, shuffle, clamp, normalizeVN } from '../util.js';
import { PUZZLES } from '../../data/puzzles.js';

export const GUESS_SALT = 'hlx-guess-v1:';
export const GUESS_QUESTIONS = 8;
export const GUESS_QUESTION_MS = 25000;
export const GUESS_HINT_COST = 10;

// ───────── Băm ─────────
/** SHA-256 thuần JS (dự phòng khi trang chạy ở ngữ cảnh không an toàn, không có crypto.subtle). Trả về hex. */
export function sha256Fallback(str) {
  const bytes = new TextEncoder().encode(str);
  const K = [], H = [];
  const frac = (x) => Math.floor((x - Math.floor(x)) * 4294967296);
  for (let n = 2, c = 0; c < 64; n++) {
    let prime = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (!prime) continue;
    if (c < 8) H[c] = frac(Math.sqrt(n));
    K[c++] = frac(Math.cbrt(n));
  }
  const len = bytes.length, total = (((len + 9) >> 6) + 1) << 6;
  const m = new Uint8Array(total); m.set(bytes); m[len] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor((len * 8) / 4294967296)); dv.setUint32(total - 4, (len * 8) >>> 0);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const w = new Array(64);
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + hh) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
export async function sha256Hex(str) {
  const sub = globalThis.crypto?.subtle;
  if (sub) {
    try {
      const buf = await sub.digest('SHA-256', new TextEncoder().encode(str));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch { /* rơi xuống bản thuần JS */ }
  }
  return sha256Fallback(str);
}
export const hashAnswer = (s) => sha256Hex(GUESS_SALT + normalizeVN(s));

/** Đáp án nhập vào có khớp câu đố không (bỏ dấu, không phân biệt hoa thường, chấp nhận gõ liền không dấu cách). */
export async function matchesAnswer(puzzle, input) {
  const n = normalizeVN(input);
  if (!n) return false;
  const ok = new Set([puzzle.answerHash, ...(puzzle.altHashes || [])]);
  const cands = new Set([n, n.replace(/ /g, '')]);
  for (const c of cands) if (ok.has(await sha256Hex(GUESS_SALT + c))) return true;
  return false;
}

// ───────── Chọn câu & tính điểm ─────────
export function pickPuzzles(seed, bank = PUZZLES) {
  return shuffle(bank, rng(String(seed) + ':guess')).slice(0, GUESS_QUESTIONS);
}
/** Đúng: 30 + ceil(20×giây còn lại/25), dùng gợi ý −10. Sai/hết giờ: 0. */
export function scoreGuessQuestion({ ok, remMs, hint }) {
  if (!ok) return 0;
  const rem = clamp((remMs || 0) / 1000, 0, GUESS_QUESTION_MS / 1000);
  return Math.max(0, 30 + Math.ceil((20 * rem) / (GUESS_QUESTION_MS / 1000)) - (hint ? GUESS_HINT_COST : 0));
}
export const scoreGuess = (results) => results.reduce((s, r) => s + scoreGuessQuestion(r), 0);
export function guessDetail(results, ms) {
  const ok = results.filter((r) => r.ok).length, hints = results.filter((r) => r.hint).length;
  return `${ok}/${GUESS_QUESTIONS} câu đúng · ${hints} gợi ý · ${Math.round(ms / 1000)}s`;
}

export default {
  id: 'guess',
  maxScore: 400,
  rules: [
    'Có 8 câu đố hình về ngày Tết, mỗi câu 25 giây.',
    'Nhìn các biểu tượng, đoán từ hoặc cụm từ rồi gõ đáp án (không cần gõ dấu, không phân biệt hoa thường).',
    'Cần giúp thì bấm Gợi ý để xem chữ cái đầu và số chữ, nhưng sẽ bị trừ điểm.',
    'Hết giờ là sang câu tiếp theo, câu đó không có điểm.',
  ],
  scoring: [
    'Trả lời đúng: 30 điểm + tối đa 20 điểm thưởng tốc độ (càng nhanh càng nhiều).',
    'Dùng gợi ý: trừ 10 điểm cho câu đó.',
    'Sai hoặc hết giờ: 0 điểm. Tối đa 8 × 50 = 400 điểm.',
  ],
  create(ctx) {
    const puzzles = pickPuzzles(ctx.seed);
    const rm = !!ctx.reduceMotion;
    const limitMs = Math.max(20000, (ctx.cfg?.maxMs || 600000) - 6000);
    const results = [];
    let qi = -1, qStart = 0, qState = 'idle', hintUsed = 0, finished = false, destroyed = false, t0 = 0, raf = 0, qToken = 0, total = 0;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!destroyed) fn(); }, ms); timers.add(t); return t; };

    const pips = puzzles.map(() => h('i.g-pip'));
    const qEl = h('b', '1/8'), scoreEl = h('b', '0');
    const hud = h('div.g-hud',
      h('div.g-chip', h('span.g-chip-l', 'Câu'), qEl, h('span.g-pips.small', pips)),
      h('div.g-chip', h('span.g-chip-l', 'Lộc'), scoreEl));
    const barFill = h('i.g-guess-barfill'); const secEl = h('span.g-guess-sec', '25');
    const timer = h('div.g-guess-timer', h('div.g-guess-bar', barFill), secEl);
    const clueBox = h('div.g-guess-clue'); const hintLine = h('div.g-guess-hintline');
    const card = h('div.g-guess-card', clueBox, hintLine);
    const feedback = h('p.g-guess-fb', { 'aria-live': 'polite' });
    const input = h('input.input.g-guess-input', { type: 'text', inputmode: 'text', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', placeholder: 'Gõ đáp án…', maxlength: '40', 'aria-label': 'Đáp án' });
    const send = h('button.btn.g-guess-send', { type: 'submit' }, 'Trả lời');
    const hintBtn = h('button.btn.paper.small.g-guess-hint', { type: 'button', onclick: () => useHint() }, `Gợi ý · −${GUESS_HINT_COST}`);
    const skipBtn = h('button.btn.ghost.small.g-guess-skip', { type: 'button', onclick: () => skip() }, 'Bỏ qua');
    const form = h('form.g-guess-form', { onsubmit: (e) => { e.preventDefault(); submit(); }, autocomplete: 'off' },
      h('div.g-guess-row', input, send), h('div.g-guess-row.tools', hintBtn, skipBtn));
    const el = h('div.g-game.g-guess' + (rm ? '.rm' : ''), hud, timer, card, feedback, form);
    ctx.root.append(el);

    const setBusy = (b) => { input.disabled = b; send.disabled = b; hintBtn.disabled = b || !!hintUsed; skipBtn.disabled = b; };
    const say = (t, kind) => { feedback.textContent = t; feedback.className = 'g-guess-fb' + (kind ? ' ' + kind : ''); };

    function showQuestion() {
      qi++;
      if (qi >= puzzles.length) return end();
      const p = puzzles[qi];
      qToken++; hintUsed = 0; qState = 'play';
      qEl.textContent = `${qi + 1}/${puzzles.length}`;
      pips.forEach((x, i) => { x.classList.toggle('on', i < qi); x.classList.toggle('cur', i === qi); });
      clueBox.replaceChildren();
      if (p.imageKey && ctx.hasAsset?.(p.imageKey)) clueBox.append(h('img.g-guess-img', { src: ctx.asset(p.imageKey), alt: 'Hình câu đố', draggable: 'false' }));
      else clueBox.append(h('div.g-guess-emoji', { role: 'img', 'aria-label': 'Câu đố bằng biểu tượng' }, p.clue || ''));
      hintLine.replaceChildren(h('span.g-guess-count', p.hint || ''));
      card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
      input.value = ''; setBusy(false); say('');
      barFill.style.transition = 'none'; barFill.style.transform = 'scaleX(1)'; el.classList.remove('late');
      qStart = performance.now();
      const myToken = qToken;
      later(() => { if (qToken === myToken && qState === 'play') timeout(); }, GUESS_QUESTION_MS);
      if (!rm) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
      input.focus?.({ preventScroll: true });
    }
    function tick() {
      if (finished || qState !== 'play') return;
      const left = GUESS_QUESTION_MS - (performance.now() - qStart);
      barFill.style.transform = `scaleX(${clamp(left / GUESS_QUESTION_MS, 0, 1).toFixed(4)})`;
      secEl.textContent = String(Math.max(0, Math.ceil(left / 1000)));
      el.classList.toggle('late', left < 8000);
      if (left > 0) raf = requestAnimationFrame(tick);
    }
    function useHint() {
      if (qState !== 'play' || hintUsed) return;
      hintUsed = 1; hintBtn.disabled = true;
      const p = puzzles[qi];
      hintLine.replaceChildren(h('span.g-guess-count', p.hint || ''), h('span.g-guess-mask', p.mask || ''));
      say(`Đã dùng gợi ý: câu này trừ ${GUESS_HINT_COST} điểm.`);
      input.focus?.({ preventScroll: true });
    }
    async function submit() {
      if (qState !== 'play') return;
      const val = input.value.trim();
      if (!val) { input.focus(); return; }
      const remMs = GUESS_QUESTION_MS - (performance.now() - qStart), token = qToken;
      qState = 'check';
      const ok = await matchesAnswer(puzzles[qi], val);
      if (destroyed || token !== qToken) return;
      if (remMs <= 0) { qState = 'play'; return timeout(); }
      if (!ok) {
        qState = 'play'; ctx.vibrate?.([30, 30, 30]);
        say('Chưa đúng, thử lại nhé!', 'bad'); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
        input.select?.(); return;
      }
      qState = 'done'; cancelAnimationFrame(raf);
      const r = { ok: true, remMs, hint: !!hintUsed };
      results.push(r); const pts = scoreGuessQuestion(r); total += pts;
      scoreEl.textContent = String(scoreGuess(results)); scoreEl.classList.remove('pop'); void scoreEl.offsetWidth; scoreEl.classList.add('pop');
      ctx.vibrate?.([15, 25, 30]); setBusy(true);
      say(`Chính xác! +${pts} điểm`, 'good'); card.classList.add('right');
      later(() => { card.classList.remove('right'); showQuestion(); }, rm ? 600 : 1100);
    }
    function timeout() {
      if (qState === 'done') return;
      qState = 'done'; cancelAnimationFrame(raf);
      results.push({ ok: false, remMs: 0, hint: !!hintUsed });
      setBusy(true); ctx.vibrate?.(40);
      const p = puzzles[qi]; hintLine.replaceChildren(h('span.g-guess-count', p.hint || ''), h('span.g-guess-mask', p.mask || ''));
      say('Hết giờ rồi! Câu tiếp theo nhé.', 'bad'); card.classList.add('wrong');
      later(() => { card.classList.remove('wrong'); showQuestion(); }, rm ? 900 : 1700);
    }
    function skip() {
      if (qState !== 'play') return;
      qState = 'done'; cancelAnimationFrame(raf); results.push({ ok: false, remMs: 0, hint: !!hintUsed });
      setBusy(true); say('Đã bỏ qua câu này.');
      later(showQuestion, 500);
    }
    function end() {
      if (finished) return; finished = true; cancelAnimationFrame(raf);
      while (results.length < puzzles.length) results.push({ ok: false, remMs: 0, hint: false });
      ctx.finish(scoreGuess(results), guessDetail(results, performance.now() - t0));
    }
    return {
      start() { t0 = performance.now(); showQuestion(); later(() => { if (!finished) { qState = 'done'; end(); } }, limitMs); },
      destroy() { destroyed = true; finished = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers.clear(); el.remove(); },
    };
  },
};
