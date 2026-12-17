// Tính điểm & bảng xếp hạng – hàm thuần, dùng chung cho bảng xếp hạng, Admin và chốt kết quả.
//
// QUY TẮC (hiển thị nguyên văn cho người chơi ở trang Luật):
//   1. Mỗi trò: tính điểm CAO NHẤT trong các lượt đã hoàn thành (lượt bị Admin hủy không tính).
//   2. Tổng điểm = cộng điểm cao nhất của tất cả các trò.
//   3. Bằng điểm: ai đạt tổng điểm sớm hơn (mốc hoàn thành muộn nhất trong các lượt tốt nhất đã tính) xếp trước.
//   4. Chỉ người có ít nhất 1 lượt ghi điểm mới nhận thưởng; thưởng theo thứ hạng.

/** attempts: { gameId: { mid: { a1:{startedAt,finishedAt,score,voided}, ... } } } */
export function bestOf(attemptsOfMember) {
  let best = null; let count = 0; let started = 0; const list = [];
  for (const [aid, a] of Object.entries(attemptsOfMember || {})) {
    started++;
    const done = typeof a.score === 'number' && !a.voided;
    list.push({ aid, ...a, done });
    if (done) { count++; if (!best || a.score > best.score || (a.score === best.score && a.finishedAt < best.finishedAt)) best = { aid, ...a }; }
  }
  list.sort((x, y) => x.aid.localeCompare(y.aid));
  return { best, count, started, list };
}

export function prizeFor(rank, prizes) {
  for (const p of prizes || []) if (rank >= p.from && rank <= p.to) return p.amount;
  return 0;
}

export function computeLeaderboard({ members = {}, attempts = {}, games = {}, prizes = [] }) {
  const gameIds = Object.keys(games).sort((a, b) => (games[a].order ?? 0) - (games[b].order ?? 0));
  const rows = [];
  for (const [mid, m] of Object.entries(members)) {
    if (m.disabled) continue;
    const perGame = {}; let total = 0; let reachedAt = 0; let scoredGames = 0; let plays = 0;
    for (const gid of gameIds) {
      const r = bestOf(attempts?.[gid]?.[mid]);
      perGame[gid] = r;
      plays += r.count;
      if (r.best) { total += r.best.score; scoredGames++; reachedAt = Math.max(reachedAt, r.best.finishedAt || 0); }
    }
    rows.push({ mid, name: m.name, total, reachedAt, scoredGames, plays, perGame });
  }
  rows.sort((a, b) => b.total - a.total || (a.reachedAt || Infinity) - (b.reachedAt || Infinity) || a.name.localeCompare(b.name, 'vi'));
  rows.forEach((r, i) => {
    r.rank = i + 1;
    r.prize = r.plays > 0 ? prizeFor(r.rank, prizes) : 0;
  });
  return rows;
}

export function prizeList(prizes) {
  const out = [];
  for (const p of [...(prizes || [])].sort((a, b) => a.from - b.from)) {
    for (let r = p.from; r <= p.to; r++) out.push({ rank: r, amount: p.amount });
  }
  return out;
}
export const prizeTotal = (prizes) => prizeList(prizes).reduce((s, p) => s + p.amount, 0);

/** Trạng thái một trò theo giờ server. */
export function gameStatus(g, now) {
  if (!g || g.enabled === false) return 'off';
  if (now < g.openAt) return 'soon';
  if (now > g.closeAt) return 'closed';
  return 'open';
}
