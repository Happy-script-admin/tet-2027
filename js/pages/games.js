// Danh sách trò chơi: trạng thái theo giờ server, lượt còn lại, điểm tốt nhất của bạn.
import { h, fmtZoned, fmtDurText } from '../util.js';
import { S, onStore, serverNow, attemptsOf, attemptsLeft } from '../db.js';
import { ev, games, phase } from '../event.js';
import { computeLeaderboard, bestOf } from '../scoring.js';
import { icon } from '../ui.js';
import { asset, hasAsset } from '../assets.js';

export const KNOWN = ['envelope', 'memory', 'catch', 'guess', 'hunt'];
const THUMB = { envelope: 'envelope_closed', memory: 'memory_back', catch: 'catch_basket', hunt: 'hunt_item' };

export default function gamesPage({ nav }) {
  const sumEl = h('div.gl-sum');
  const listEl = h('div.gl-list');
  const el = h('div.page.gl',
    h('span.eyebrow', 'Trò chơi'), h('h1.title-l', 'Thử vận may, thử tay nhanh'),
    h('p.muted.gl-intro', 'Mỗi trò mở theo lịch và có số lượt giới hạn. Điểm tốt nhất của mỗi trò được cộng vào tổng điểm xếp hạng.'),
    sumEl, listEl,
    h('p.center.small.muted', { style: { marginTop: '22px' } }, h('a.link-btn', { href: '#/rules' }, 'Luật chơi và cách tính điểm')));

  const thumb = (id) => {
    if (THUMB[id] && hasAsset(THUMB[id])) return h('img', { src: asset(THUMB[id]), alt: '', draggable: 'false' });
    return h('span.gl-emoji', id === 'guess' ? '🌸' : '🎲');
  };

  function draw() {
    const now = serverNow(); const tz = ev().tz; const ph = phase(now);
    // Tổng điểm của tôi
    const rows = computeLeaderboard({ members: S.members, attempts: S.attempts, games: S.config.games, prizes: S.config.prizes });
    const me = rows.find((r) => r.mid === S.session.mid);
    sumEl.replaceChildren(
      h('div.gl-sum-cell', h('span.eyebrow', 'Tổng điểm'), h('b', String(me ? me.total : 0))),
      h('div.gl-sum-cell', h('span.eyebrow', 'Thứ hạng'), h('b', me && me.plays ? '#' + me.rank : '—')));
    const list = games(now);
    if (!list.length) { listEl.replaceChildren(h('p.muted.center', 'Chủ xị chưa thiết lập trò chơi nào.')); return; }
    listEl.replaceChildren(...list.map((g, i) => card(g, i, now, tz, ph)));
  }

  function card(g, i, now, tz, ph) {
    const left = attemptsLeft(g.id); const used = Object.keys(attemptsOf(g.id)).length; const best = bestOf(attemptsOf(g.id)).best;
    const playable = KNOWN.includes(g.id);
    let state = g.status; let label = 'Chơi ngay'; let can = true; let status;
    if (state === 'off') { status = h('span.pill', 'Tạm đóng'); label = 'Chưa mở'; can = false; }
    else if (state === 'soon') { status = h('span.pill.soon', 'Sắp mở · ' + fmtDurText(g.openAt - now)); label = 'Mở lúc ' + fmtZoned(g.openAt, tz, 'short'); can = false; }
    else if (state === 'closed') { status = h('span.pill.closed', 'Đã đóng'); label = 'Đã đóng'; can = false; }
    else { status = h('span.pill.open', 'Đang mở · còn ' + fmtDurText(g.closeAt - now)); }
    if (can && S.state.locked) { label = 'Sự kiện đã khóa'; can = false; }
    else if (can && ph === 'final') { label = 'Đã chốt kết quả'; can = false; }
    else if (can && left <= 0) { label = 'Đã dùng hết lượt'; can = false; }
    else if (can && !playable) { label = 'Chưa có trò này'; can = false; }
    const pips = Array.from({ length: g.maxAttempts }, (_, k) => h('i.g-pip' + (k < used ? '.on' : '')));
    const btn = can ? h('a.btn.gold.block', { href: '#/game/' + g.id }, label) : h('button.btn.paper.block', { disabled: true, type: 'button' }, label);
    return h('article.gl-card' + (state === 'open' && can ? '.is-open' : ''), { style: { '--i': i } },
      h('div.gl-thumb', thumb(g.id)),
      h('div.gl-main',
        h('div.gl-top', status, h('h2.gl-title', g.title)),
        h('p.gl-desc', g.desc || ''),
        h('div.gl-meta', h('span', `Tối đa ${g.maxScore} điểm`), h('span.dot-sep'), h('span', `${fmtZoned(g.openAt, tz, 'short')} → ${fmtZoned(g.closeAt, tz, 'short')}`)),
        h('div.gl-stats',
          h('div', h('small', 'Lượt'), h('div.g-pips', pips), h('span.gl-left', `còn ${left}/${g.maxAttempts}`)),
          h('div', h('small', 'Điểm cao nhất'), h('b', best ? String(best.score) : '—'))),
        btn));
  }

  draw();
  const off = onStore(draw);
  const t = setInterval(draw, 1000);
  return { el, destroy() { off?.(); clearInterval(t); } };
}
