// Bảng xếp hạng Top 20: cập nhật thời gian thực, mở từng dòng để xem điểm từng trò.
import { h, fmtNum, fmtMoney, fmtZoned } from '../util.js';
import { S, onStore } from '../db.js';
import { ev, games, phase } from '../event.js';
import { computeLeaderboard, prizeList } from '../scoring.js';
import { avatar } from '../ui.js';

export default function rank() {
  const bannerEl = h('div.rk-banner'); const listEl = h('div.rk-list'); const meEl = h('div.rk-me'); const prizeEl = h('div.rk-prizes');
  const el = h('div.page.rk', h('span.eyebrow', 'Xếp hạng'), h('h1.title-l', 'Bảng vàng lộc xuân'),
    h('p.muted.rk-intro', 'Tổng điểm tốt nhất của từng trò. Bằng điểm thì ai đạt sớm hơn xếp trước. Top 20 nhận lì xì.'),
    bannerEl, listEl, meEl, prizeEl,
    h('p.center.small.muted', { style: { marginTop: '22px' } }, h('a.link-btn', { href: '#/rules' }, 'Luật chơi và cách tính điểm')));
  const open = new Set();

  function rows() {
    if (S.final?.ranking) return { final: true, rows: S.final.ranking.map((r) => ({ ...r, plays: 1, perGameScores: r.perGame || {} })) };
    const lb = computeLeaderboard({ members: S.members, attempts: S.attempts, games: S.config.games, prizes: S.config.prizes }).filter((r) => r.plays > 0);
    return { final: false, rows: lb.map((r) => ({ ...r, perGameScores: Object.fromEntries(Object.entries(r.perGame).filter(([, x]) => x.best).map(([g, x]) => [g, x.best.score])) })) };
  }
  const gameName = (id) => S.config.games[id]?.title || id;

  function line(r) {
    const me = r.mid === S.session.mid; const isOpen = open.has(r.mid);
    const detail = h('div.rk-detail', { hidden: !isOpen },
      Object.keys(S.config.games).length ? games().map((g) => h('div.rk-g', h('span', gameName(g.id)), h('b', r.perGameScores[g.id] != null ? String(r.perGameScores[g.id]) : '—'))) : null);
    const btn = h('button.rk-row' + (me ? '.me' : ''), { type: 'button', 'aria-expanded': String(isOpen), onclick: () => { isOpen ? open.delete(r.mid) : open.add(r.mid); draw(); } },
      h('span.medal.m' + r.rank, r.rank), avatar(r.name, r.mid),
      h('span.rk-name', h('span.pn', r.name + (me ? ' (bạn)' : '')), r.prize ? h('small', 'Lì xì ' + fmtMoney(r.prize)) : null),
      h('b.score', fmtNum(r.total)));
    return h('div.rk-item', { style: { '--i': Math.min(r.rank, 12) } }, btn, detail);
  }

  function draw() {
    const { final, rows: all } = rows(); const tz = ev().tz;
    const fin = S.final;
    bannerEl.replaceChildren(...(final ? [h('div.card.flat.rk-final', h('b', 'Kết quả đã chốt'), h('p.small.muted', `Bảng xếp hạng cuối cùng được chốt lúc ${fmtZoned(fin.at, tz)}.` + (fin.message ? ' ' + fin.message : '')))]
      : S.state.locked ? [h('div.card.flat.rk-final', h('b', 'Sự kiện đã khóa'), h('p.small.muted', S.state.message || 'Không nhận thêm điểm. Đang chờ chủ xị chốt kết quả.'))]
      : phase() === 'before' ? [h('p.small.muted.center', 'Sự kiện chưa bắt đầu, bảng xếp hạng sẽ sôi động từ Giao thừa.')] : []));
    const top = all.slice(0, 20);
    if (!top.length) listEl.replaceChildren(h('div.card.flat.center.muted', 'Chưa ai ghi điểm. Hãy là người đầu tiên!'));
    else listEl.replaceChildren(...top.map(line));
    const mine = all.find((r) => r.mid === S.session.mid);
    if (mine && mine.rank > 20) meEl.replaceChildren(h('span.eyebrow', 'Vị trí của bạn'), line(mine));
    else if (!mine && S.session.mid) meEl.replaceChildren(h('p.small.muted.center', 'Bạn chưa có điểm nào. Vào tab Chơi để bắt đầu nhé!'));
    else meEl.replaceChildren();
    const prizes = prizeList(S.config.prizes);
    prizeEl.replaceChildren(h('span.eyebrow', 'Bảng thưởng'), h('div.rk-prize-grid', S.config.prizes.map((p) => h('div.rk-pz', h('small', p.from === p.to ? `Hạng ${p.from}` : `Hạng ${p.from}–${p.to}`), h('b', fmtMoney(p.amount))))),
      prizes.length ? h('p.small.muted.center', `Tổng ${fmtMoney(prizes.reduce((s, p) => s + p.amount, 0))}. Chỉ người có ít nhất một lượt ghi điểm mới nhận thưởng.`) : null);
  }
  draw();
  const off = onStore(draw);
  return { el, destroy() { off?.(); } };
}
