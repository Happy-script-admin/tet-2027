// Máy chủ chạy trò chơi: giới thiệu luật → ghi lượt (giờ server) → đếm 3-2-1 → chơi → ghi điểm → kết quả.
// Trò chơi chỉ trả về (điểm, mô tả); việc ghi vào Firebase, chờ đủ thời gian tối thiểu, kẹp điểm đều do host làm.
import { h, clamp, sleep, prefersReducedMotion, vibrate } from '../util.js';
import { S, onStore, serverNow, beginAttempt, finishAttempt, attemptsLeft, attemptsOf } from '../db.js';
import { gameStatus, computeLeaderboard, bestOf } from '../scoring.js';
import { phase } from '../event.js';
import { icon, confirmDialog, withBusy, toast } from '../ui.js';
import { asset, hasAsset, assetUrl } from '../assets.js';

const COUNTDOWN_ALLOWANCE = 4000;   // đếm ngược 3-2-1 + khởi động; trừ khỏi maxMs đưa cho trò chơi
const CLEAN = (msg) => String(msg || '').replace(/^Error:\s*/, '');

export default function gamePage({ nav, args }) {
  const id = args[0];
  const g = S.config.games[id];
  const reduce = prefersReducedMotion();
  const title = h('h1.gh-title', g?.title || 'Trò chơi');
  const badge = h('span.gh-badge');
  const body = h('div.gh-body');
  const exitBtn = h('button.gh-x', { type: 'button', 'aria-label': 'Thoát', onclick: () => leave() }, icon('close'));
  const el = h('div.gh', h('header.gh-bar', exitBtn, title, badge), body);

  let mod = null; let instance = null; let att = null; let started = false; let finished = false; let destroyed = false;
  let watchdog = null;
  let guardOn = false;
  const beforeUnload = (e) => { if (started && !finished) { e.preventDefault(); e.returnValue = ''; } };
  const setGuard = (on) => { if (on && !guardOn) addEventListener('beforeunload', beforeUnload); if (!on && guardOn) removeEventListener('beforeunload', beforeUnload); guardOn = on; };

  async function leave() {
    if (started && !finished) {
      const ok = await confirmDialog({ title: 'Thoát trò chơi?', body: 'Lượt này đã được tính nhưng sẽ không có điểm nếu bạn thoát bây giờ.', ok: 'Thoát', cancel: 'Chơi tiếp', danger: true });
      if (!ok) return;
    }
    stopInstance(); nav('games');
  }
  function stopInstance() {
    if (watchdog !== null) { clearTimeout(watchdog); watchdog = null; }
    try { instance?.destroy(); } catch (e) { console.error(e); }
    instance = null;
    setGuard(false);
  }

  // Chơi lại ngay trong cùng page instance. Không điều hướng qua #/games rồi quay lại,
  // vì router có animation chuyển trang và có thể coi route cũ là vẫn đang hoạt động.
  function restart() {
    if (destroyed) return;
    stopInstance();
    att = null;
    started = false;
    finished = false;
    badge.textContent = '';
    intro();
  }

  const lead = () => computeLeaderboard({ members: S.members, attempts: S.attempts, games: S.config.games, prizes: S.config.prizes });
  const show = (...kids) => { body.replaceChildren(...kids); };
  const message = (head, text, extra) => show(h('div.gh-msg', h('h2.title-l', head), h('p.muted', text), extra || h('a.btn.paper', { href: '#/games' }, 'Về danh sách trò chơi')));

  // ───── Kiểm tra trước khi chơi ─────
  function eligibility() {
    if (!g) return 'Không tìm thấy trò chơi này.';
    if (S.state.locked) return 'Sự kiện đã khóa, không nhận thêm điểm.';
    if (phase() === 'final') return 'Kết quả đã được chốt.';
    const st = gameStatus(g, serverNow());
    if (st === 'soon') return 'Trò chơi này chưa mở. Quay lại đúng giờ nhé!';
    if (st === 'closed' || st === 'off') return 'Trò chơi này đã đóng.';
    if (attemptsLeft(id) <= 0) return 'Bạn đã dùng hết lượt chơi của trò này.';
    return '';
  }

  async function intro() {
    const why = eligibility();
    if (why) return message('Chưa chơi được', why);
    try { mod = (await import(`../games/${id}.js?v=20261219-16cards`)).default; }
    catch (e) { console.error(e); return message('Trò chơi chưa sẵn sàng', 'Không tải được trò chơi này. Hãy tải lại trang.'); }
    if (destroyed) return;
    const used = Object.keys(attemptsOf(id)).length;
    badge.textContent = `Lượt ${used + 1}/${g.maxAttempts}`;
    const start = h('button.btn.gold.block', { type: 'button' }, 'Bắt đầu');
    start.addEventListener('click', () => withBusy(start, begin));
    show(h('div.gh-intro',
      h('div.gh-card',
        h('span.eyebrow', 'Luật chơi'),
        h('ul.gh-list', mod.rules.map((r) => h('li', r))),
        h('span.eyebrow', { style: { marginTop: '14px', display: 'block' } }, 'Cách tính điểm'),
        h('ul.gh-list', mod.scoring.map((r) => h('li', r)))),
      h('p.gh-warn', `Lượt chơi được tính ngay khi bạn bấm Bắt đầu (còn ${attemptsLeft(id)} lượt). Nếu thoát giữa chừng, lượt đó sẽ không có điểm.`),
      start, h('a.link-btn.center', { href: '#/games', style: { display: 'block', textAlign: 'center', marginTop: '14px' } }, 'Để lúc khác')));
  }

  async function begin() {
    try { att = await beginAttempt(id); }
    catch (e) { toast(CLEAN(e.message), 'bad'); return; }
    if (destroyed) return;
    started = true; setGuard(true);
    await countdown();
    if (destroyed) return;
    run();
  }

  async function countdown() {
    const num = h('div.gh-count-n');
    show(h('div.gh-count', h('span.eyebrow', 'Chuẩn bị'), num));
    for (const n of ['3', '2', '1']) { if (destroyed) return; num.textContent = n; num.classList.remove('tick'); void num.offsetWidth; num.classList.add('tick'); vibrate(10); await sleep(reduce ? 600 : 800); }
  }

  function run() {
    const root = h('div.gh-stage'); show(root);
    const ctx = {
      root, cfg: { ...g, maxMs: Math.max(5000, g.maxMs - COUNTDOWN_ALLOWANCE) },
      luck: Number(S.luck) || 0,
      seed: `${S.session.mid}:${id}:${att.aid}:${att.startedAt}`,
      asset, hasAsset, assetUrl, vibrate, reduceMotion: reduce,
      elapsed: () => performance.now() - t0,
      finish: (score, detail) => onFinish(score, detail),
    };
    let t0 = performance.now();
    try { instance = mod.create(ctx); t0 = performance.now(); instance.start(); }
    catch (e) { console.error(e); onFinish(0, 'lỗi trò chơi: ' + CLEAN(e.message).slice(0, 80)); return; }
    // Lưới an toàn: nếu trò không tự kết thúc, đóng lượt trước hạn của Rules (maxMs + 5s theo giờ server).
    const guardMs = Math.max(1000, att.startedAt + g.maxMs - 1500 - serverNow());
    if (watchdog !== null) clearTimeout(watchdog);
    watchdog = setTimeout(() => { if (!finished) onFinish(0, 'quá thời gian'); }, guardMs);
  }

  async function onFinish(rawScore, rawDetail) {
    if (finished || destroyed) return; finished = true;
    if (watchdog !== null) { clearTimeout(watchdog); watchdog = null; }
    const score = clamp(Math.round(Number(rawScore) || 0), 0, g.maxScore);
    const detail = String(rawDetail || '').slice(0, 400);
    try { instance?.destroy(); } catch (e) { console.error(e); } instance = null;
    show(h('div.gh-msg', h('span.seal', 'L'), h('p.muted', 'Đang ghi điểm…')));
    // Rules yêu cầu đã chơi tối thiểu minMs theo đồng hồ server.
    const wait = att.startedAt + g.minMs + 500 - serverNow();
    if (wait > 0) await sleep(Math.min(wait, g.minMs + 1000));
    await save(score, detail);
  }

  async function save(score, detail, tries = 0) {
    if (destroyed) return;
    try { await finishAttempt(att, score, detail); }
    catch (e) {
      if (tries < 2 && !/PERMISSION|permission/.test(String(e.code || e.message))) { await sleep(1200); return save(score, detail, tries + 1); }
      setGuard(false);
      const perm = /PERMISSION|permission/.test(String(e.code || e.message));
      const retry = h('button.btn.gold', { type: 'button', onclick: () => { retry.disabled = true; show(h('div.gh-msg', h('p.muted', 'Đang thử lại…'))); save(score, detail, 0); } }, 'Thử ghi lại');
      return message(perm ? 'Không ghi được điểm' : 'Mất kết nối',
        perm ? 'Lượt này đã quá thời gian hoặc trò chơi vừa đóng nên Firebase từ chối ghi điểm.' : `Chưa ghi được điểm ${score}. Hãy giữ nguyên trang và thử lại khi có mạng.`,
        perm ? null : retry);
    }
    setGuard(false);
    result(score);
  }

  async function result(score) {
    await sleep(350);
    if (destroyed) return;
    const rows = lead(); const me = rows.find((r) => r.mid === S.session.mid);
    const best = bestOf(attemptsOf(id)).best;
    const left = attemptsLeft(id);
    const canAgain = left > 0 && !S.state.locked && gameStatus(g, serverNow()) === 'open';
    const num = h('div.gh-score-n', '0');
    show(h('div.gh-result',
      h('span.eyebrow', g.title), h('div.gh-score', num, h('small', `/ ${g.maxScore} điểm`)),
      h('div.gh-facts',
        h('div', h('small', 'Điểm cao nhất'), h('b', String(best ? best.score : score))),
        h('div', h('small', 'Tổng điểm'), h('b', String(me ? me.total : score))),
        h('div', h('small', 'Thứ hạng'), h('b', me ? '#' + me.rank : '—'))),
      score >= g.maxScore * 0.7 ? h('p.gh-praise', 'Đỉnh quá! Lộc đầu xuân đây rồi.') : score >= g.maxScore * 0.35 ? h('p.gh-praise', 'Khá lắm, lộc đang vào nhà.') : h('p.gh-praise', 'Không sao, vận may còn dài!'),
      canAgain && h('button.btn.gold.block', { type: 'button', onclick: restart }, `Chơi lại (còn ${left} lượt)`),
      h('a.btn.paper.block', { href: '#/rank' }, 'Xem bảng xếp hạng'),
      h('a.link-btn', { href: '#/games', style: { display: 'block', textAlign: 'center', marginTop: '10px' } }, 'Về danh sách trò chơi')));
    if (reduce) { num.textContent = String(score); return; }
    const t1 = performance.now(); const D = 900;
    const step = (now) => { if (destroyed) return; const k = clamp((now - t1) / D, 0, 1); num.textContent = String(Math.round(score * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // Cập nhật nếu cấu hình đổi khi đang ở màn giới thiệu (ví dụ Admin khóa sự kiện)
  const off = onStore(() => { if (!started && !destroyed && eligibility() && body.querySelector('.gh-intro')) { intro(); } });
  intro();
  return { el, destroy() { destroyed = true; off?.(); stopInstance(); } };
}
