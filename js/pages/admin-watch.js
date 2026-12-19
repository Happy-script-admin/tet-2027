// Tab "Theo dõi": bảng xếp hạng trực tiếp, mọi lượt chơi (hủy/xóa, cờ nghi vấn), luồng hoạt động.
import { h, store, fmtNum, fmtMoney } from '../util.js';
import { adminVoidAttempt, adminDeleteAttempt } from '../db.js';
import { avatar, confirmDialog } from '../ui.js';
import { computeLeaderboard } from '../scoring.js';
import { act, ago, when, fmtSec, head, empty, loading, chip, scheduler, gameTitle, memberName } from './admin-lib.js';

const PAGE = 40;

/** Danh sách phẳng mọi lượt chơi, đã tính thời lượng và cờ nghi vấn. */
export function flatAttempts(S) {
  const out = [];
  for (const [gid, byMid] of Object.entries(S.attempts || {})) {
    const g = S.config.games?.[gid];
    for (const [mid, byAid] of Object.entries(byMid || {})) {
      for (const [aid, a] of Object.entries(byAid || {})) {
        const done = typeof a.score === 'number';
        const dur = done && a.finishedAt && a.startedAt ? a.finishedAt - a.startedAt : null;
        const flags = [];
        if (done && g?.maxScore && a.score >= 0.95 * g.maxScore) flags.push(`điểm ${a.score}/${g.maxScore} (≥95% tối đa)`);
        if (dur != null && g && g.minMs != null && dur <= g.minMs * 1.15) flags.push(`xong sau ${fmtSec(dur)} (≤ 1,15 × tối thiểu ${fmtSec(g.minMs)})`);
        out.push({ gid, mid, aid, ...a, done, dur, flags, key: `${gid}/${mid}/${aid}` });
      }
    }
  }
  return out.sort((x, y) => (y.startedAt || 0) - (x.startedAt || 0));
}

/** Câu hoạt động bằng tiếng Việt. */
export function activitySentence(S, a) {
  const who = memberName(S, a.mid);
  const gt = a.game ? gameTitle(S, a.game) : '';
  switch (a.type) {
    case 'login': return `${who} vừa đăng nhập`;
    case 'logout': return `${who} đã đăng xuất`;
    case 'wish': return `${who} vừa gửi lời chúc`;
    case 'game_start': return `${who} bắt đầu chơi ${gt}`;
    case 'game_finish': return `${who} hoàn thành ${gt}: ${fmtNum(a.score)} điểm`;
    default: return `${who}: ${a.type}`;
  }
}

export default function watchTab({ S }) {
  const open = new Set();            // mid của hàng xếp hạng đang mở rộng
  let shown = PAGE;
  const filt = { game: store.get('adm.wg', ''), mid: '', sus: false, undone: false };
  const stats = h('div.adm-stats');
  const lbBox = h('div'); const atBox = h('div'); const acBox = h('div');
  const gameSel = h('select.select', { 'aria-label': 'Lọc theo trò', onchange: () => { filt.game = gameSel.value; store.set('adm.wg', filt.game); shown = PAGE; drawAttempts(); } });
  const memSel = h('select.select', { 'aria-label': 'Lọc theo người', onchange: () => { filt.mid = memSel.value; shown = PAGE; drawAttempts(); } });
  const susChk = h('input', { type: 'checkbox', onchange: () => { filt.sus = susChk.checked; shown = PAGE; drawAttempts(); } });
  const undChk = h('input', { type: 'checkbox', onchange: () => { filt.undone = undChk.checked; shown = PAGE; drawAttempts(); } });

  const lb = () => computeLeaderboard({ members: S.members, attempts: S.attempts, games: S.config.games, prizes: S.config.prizes });

  function drawStats(list) {
    const ms = Object.keys(S.members);
    const online = ms.filter((m) => S.presence?.[m]?.online === true).length;
    const done = list.filter((a) => a.done && !a.voided).length;
    stats.replaceChildren(chip('đang online', `${online}/${ms.length}`, online ? 'on' : ''), chip('lời chúc', Object.keys(S.wishes).length), chip('lượt đã nộp', done), chip('nghi vấn', list.filter((a) => a.flags.length && !a.voided).length, list.some((a) => a.flags.length && !a.voided) ? 'warn' : ''));
  }

  function drawBoard() {
    if (!S.loaded.attempts || !S.loaded.members) { lbBox.replaceChildren(loading()); return; }
    const rows = lb();
    if (!rows.length) { lbBox.replaceChildren(empty('Chưa có thành viên.')); return; }
    const gids = Object.keys(S.config.games).sort((a, b) => (S.config.games[a].order ?? 0) - (S.config.games[b].order ?? 0));
    lbBox.replaceChildren(h('ul.adm-list', rows.map((r) => {
      const isOpen = open.has(r.mid);
      return h('li.adm-item.col.lb' + (isOpen ? '.open' : ''), { dataset: { mid: r.mid } },
        h('button.lb-head', { 'aria-expanded': String(isOpen), onclick: () => { isOpen ? open.delete(r.mid) : open.add(r.mid); drawBoard(); } },
          h('span.rank' + (r.plays && r.rank <= 3 ? '.top' : ''), r.plays ? r.rank : '–'), avatar(r.name, r.mid),
          h('span.grow', h('span.adm-name', r.name), h('span.adm-meta', `${r.plays} lượt có điểm · ${r.scoredGames}/${gids.length} trò`)),
          h('span.lb-score', h('b', fmtNum(r.total)), r.prize ? h('small', fmtMoney(r.prize)) : h('small', 'điểm'))),
        isOpen && h('div.lb-games', gids.map((gid) => {
          const x = r.perGame[gid]; const g = S.config.games[gid];
          return h('div.lb-game', h('div.row.between', h('b', g.title), h('span', x?.best ? `${x.best.score}/${g.maxScore}` : '—')),
            h('div.adm-meta', x?.list?.length ? x.list.map((a) => `${a.aid}: ${a.done ? (a.finishedAt && a.startedAt ? fmtSec(a.finishedAt - a.startedAt) : 'xong') : 'chưa nộp'}${a.voided ? ' (đã hủy)' : ''}`).join(' · ') : 'chưa chơi'));
        })));
    })));
  }

  function drawFilters(list) {
    const gids = Object.keys(S.config.games);
    const keepG = gameSel.value || filt.game, keepM = memSel.value || filt.mid;
    gameSel.replaceChildren(h('option', { value: '' }, 'Mọi trò'), ...gids.map((g) => h('option', { value: g }, gameTitle(S, g))));
    memSel.replaceChildren(h('option', { value: '' }, 'Mọi người'), ...Object.entries(S.members).sort((a, b) => a[1].name.localeCompare(b[1].name, 'vi')).map(([m, x]) => h('option', { value: m }, x.name)));
    gameSel.value = gids.includes(keepG) ? keepG : ''; filt.game = gameSel.value;
    memSel.value = S.members[keepM] ? keepM : ''; filt.mid = memSel.value;
    void list;
  }

  let all = [];
  function drawAttempts() {
    if (!S.loaded.attempts) { atBox.replaceChildren(loading()); return; }
    let list = all;
    if (filt.game) list = list.filter((a) => a.gid === filt.game);
    if (filt.mid) list = list.filter((a) => a.mid === filt.mid);
    if (filt.sus) list = list.filter((a) => a.flags.length);
    if (filt.undone) list = list.filter((a) => !a.done);
    if (!list.length) { atBox.replaceChildren(empty(all.length ? 'Không có lượt nào khớp bộ lọc.' : 'Chưa có lượt chơi nào.')); return; }
    const page = list.slice(0, shown);
    atBox.replaceChildren(...[h('ul.adm-list', page.map((a) => {
      const g = S.config.games[a.gid];
      return h('li.adm-item.col.att' + (a.voided ? '.voided' : '') + (a.flags.length && !a.voided ? '.sus' : ''), { dataset: { key: a.key } },
        h('div.row.between', h('div.adm-name', memberName(S, a.mid), h('span.pill', `${gameTitle(S, a.gid)} · ${a.aid}`), a.voided && h('span.pill.closed', 'Đã hủy')),
          h('span.att-score', a.done ? h('b', `${a.score}`, h('small', `/${g?.maxScore ?? '?'}`)) : h('small', 'chưa nộp'))),
        h('div.adm-meta', `Bắt đầu ${when(a.startedAt)}${a.dur != null ? ` · chơi ${fmtSec(a.dur)}` : ''}`),
        a.detail && h('div.adm-detail', a.detail),
        !a.voided && a.flags.length > 0 && h('div.adm-flag', h('b', 'Nghi vấn: '), a.flags.join('; ')),
        h('div.row', { style: { flexWrap: 'wrap' } },
          h('button.btn.small.paper', { dataset: { act: 'void' }, onclick: async (e) => {
            if (!a.voided && !(await confirmDialog({ title: 'Hủy lượt này?', body: `Lượt ${a.aid} của ${memberName(S, a.mid)} không còn tính điểm. Có thể khôi phục lại sau; lượt vẫn bị tính là đã dùng.`, ok: 'Hủy lượt', danger: true }))) return;
            await act(e.currentTarget, () => adminVoidAttempt(a.gid, a.mid, a.aid, !a.voided), a.voided ? 'Đã khôi phục lượt' : 'Đã hủy lượt');
          } }, a.voided ? 'Khôi phục' : 'Hủy lượt'),
          h('button.btn.small.paper', { dataset: { act: 'delete' }, onclick: async (e) => {
            if (!(await confirmDialog({ title: 'Xóa lượt để cấp lại?', body: `Xóa hẳn lượt ${a.aid} của ${memberName(S, a.mid)} (${gameTitle(S, a.gid)}). Người này sẽ được chơi lại lượt đó. Không hoàn tác được.`, ok: 'Xóa lượt', danger: true }))) return;
            await act(e.currentTarget, () => adminDeleteAttempt(a.gid, a.mid, a.aid), 'Đã xóa lượt');
          } }, 'Xóa để cấp lại'))); }),
    ), list.length > shown && h('button.btn.small.paper.block', { style: { marginTop: '10px' }, onclick: () => { shown += PAGE; drawAttempts(); } }, `Xem thêm (${list.length - shown} lượt nữa)`)].filter(Boolean));
  }

  function drawActivity() {
    if (S.activity === undefined) { acBox.replaceChildren(S.syncError?.path === 'activity' ? empty('Không đọc được nhật ký hoạt động.', 'Tài khoản này chưa có quyền Admin trong Rules.') : loading()); return; }
    const items = Object.entries(S.activity || {}).map(([k, a]) => ({ k, ...a })).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 100);
    if (!items.length) { acBox.replaceChildren(empty('Chưa có hoạt động nào.')); return; }
    acBox.replaceChildren(h('ul.adm-feed', items.map((a) => h('li', { dataset: { type: a.type } }, h('i.fd-dot.fd-' + (a.type || 'x')), h('span.grow', activitySentence(S, a)), h('small.muted', ago(a.at))))));
  }

  function draw() {
    all = flatAttempts(S);
    drawStats(all); drawFilters(all); drawBoard(); drawAttempts(); drawActivity();
  }

  const el = h('div.adm-panel',
    head('Theo dõi', 'Cuộc vui đang diễn ra', 'Số liệu cập nhật trực tiếp.'), stats,
    h('section.adm-block', head('Bảng vàng', 'Xếp hạng trực tiếp', 'Chạm vào một người để xem điểm từng trò và thời lượng từng lượt.'), lbBox),
    h('section.adm-block', head('Lượt chơi', 'Mọi lượt chơi', 'Lượt tô vàng là nghi vấn (điểm ≥ 95% tối đa hoặc xong quá nhanh). Chỉ là gợi ý để bạn xem lại.'),
      h('div.adm-filters', gameSel, memSel, h('label.adm-check', susChk, h('span', 'Chỉ nghi vấn')), h('label.adm-check', undChk, h('span', 'Chưa nộp'))), atBox),
    h('section.adm-block', head('Nhật ký', 'Hoạt động gần đây', '100 mục mới nhất.'), acBox));

  const redraw = scheduler(draw, 150);
  draw();
  const tick = setInterval(drawActivity, 30000);
  return { el, update: (keys) => { if (keys.some((k) => ['attempts', 'members', 'config', 'presence', 'wishes', 'activity', 'session'].includes(k))) redraw(); }, destroy: () => { redraw.cancel(); clearInterval(tick); } };
}
