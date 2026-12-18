// Tab "Kết thúc": khóa/mở khóa, chốt bảng xếp hạng, kết quả cuối.
import { h, fmtNum, fmtMoney } from '../util.js';
import { adminSetLocked, adminFinalize, adminClearFinal } from '../db.js';
import { computeLeaderboard, prizeTotal } from '../scoring.js';
import { avatar, confirmDialog } from '../ui.js';
import { act, head, empty, loading, copyText, downloadText, csvCell, whenFull, scheduler, typedConfirm } from './admin-lib.js';

export function buildSnapshot(S) {
  const rows = computeLeaderboard({ members: S.members, attempts: S.attempts, games: S.config.games, prizes: S.config.prizes }).filter((r) => r.plays > 0);
  const ranking = rows.map((r) => {
    const perGame = {};
    for (const [gid, x] of Object.entries(r.perGame)) if (x.best) perGame[gid] = x.best.score;
    return { rank: r.rank, mid: r.mid, name: r.name, total: r.total, prize: r.prize, perGame };
  });
  return { ranking, prizes: S.config.prizes.map((p) => ({ from: p.from, to: p.to, amount: p.amount })), total: ranking.reduce((s, r) => s + r.prize, 0) };
}
export const finalCsv = (fin) => ['Hạng,Tên,Điểm,Thưởng', ...(fin.ranking || []).map((r) => [r.rank, csvCell(r.name), r.total, r.prize].join(','))].join('\n');

export default function finishTab({ S }) {
  const lockBox = h('div'); const finBox = h('div');
  const msg = h('input.input', { type: 'text', maxlength: 300, placeholder: 'Lời nhắn hiện cho người chơi (tùy chọn)', 'aria-label': 'Lời nhắn khi khóa' });
  let msgTouched = false; msg.addEventListener('input', () => { msgTouched = true; });

  function drawLock() {
    if (!S.loaded.state) { lockBox.replaceChildren(loading()); return; }
    const locked = S.state.locked === true;
    if (!msgTouched) msg.value = S.state.message || '';
    const btn = h('button.btn.block' + (locked ? '.paper' : ''), { dataset: { act: 'lock' }, onclick: async (e) => {
      if (!locked && !(await confirmDialog({ title: 'Khóa sự kiện?', body: 'Người chơi không thể bắt đầu hay nộp lượt chơi, không viết thêm lời chúc nữa. Mở khóa lại được.', ok: 'Khóa', danger: true }))) return;
      await act(e.currentTarget, () => adminSetLocked(!locked, msg.value.trim()), locked ? 'Đã mở khóa' : 'Đã khóa sự kiện');
    } }, locked ? 'Mở khóa sự kiện' : 'Khóa sự kiện');
    lockBox.replaceChildren(h('div.card', h('div.row.between', h('div', h('span.eyebrow', 'Trạng thái'), h('div.adm-name', locked ? 'Đã khóa' : 'Đang mở', h('span.pill' + (locked ? '.red' : '.open'), locked ? 'Khóa' : 'Mở'))),
      locked && S.state.lockedAt && h('small.muted', 'từ ' + whenFull(S.state.lockedAt))),
      h('div', { style: { margin: '12px 0' } }, msg), btn));
  }

  function resultList(ranking) {
    return h('ol.adm-result', ranking.map((r) => h('li', { dataset: { mid: r.mid } }, h('span.rank' + (r.rank <= 3 ? '.top' : ''), r.rank), avatar(r.name, r.mid), h('span.grow', h('span.adm-name', r.name)), h('span.lb-score', h('b', fmtNum(r.total)), h('small', r.prize ? fmtMoney(r.prize) : '—')))));
  }

  function drawFinal() {
    if (!S.loaded.final || !S.loaded.attempts) { finBox.replaceChildren(loading()); return; }
    const fin = S.final;
    if (fin) {
      const csv = finalCsv(fin);
      finBox.replaceChildren(h('div.card', h('span.eyebrow', 'Đã chốt'), h('h3.title-l', 'Kết quả cuối cùng'), h('p.muted.small', `Chốt lúc ${whenFull(fin.at)} · ${(fin.ranking || []).length} người · tổng thưởng ${fmtMoney(fin.total || 0)}`),
        resultList(fin.ranking || []),
        h('div.row', { style: { flexWrap: 'wrap', marginTop: '14px' } },
          h('button.btn.small', { dataset: { act: 'copycsv' }, onclick: () => copyText(csv, 'Đã sao chép CSV') }, 'Sao chép CSV'),
          h('button.btn.small.paper', { dataset: { act: 'dlcsv' }, onclick: () => downloadText('ket-qua-loc-xuan.csv', csv) }, 'Tải CSV')),
        h('div.adm-danger', h('p.small.muted', 'Mở lại để tiếp tục chơi: xóa kết quả đã chốt (sự kiện vẫn đang khóa, hãy mở khóa riêng).'),
          h('button.btn.small.danger', { dataset: { act: 'clear' }, onclick: async (e) => {
            if (!(await confirmDialog({ title: 'Mở lại bảng xếp hạng?', body: 'Kết quả đã chốt sẽ bị xóa khỏi Firebase. Bạn có thể chốt lại sau.', ok: 'Xóa kết quả chốt', danger: true }))) return;
            await act(e.currentTarget, adminClearFinal, 'Đã xóa kết quả chốt');
          } }, 'Mở lại (xóa kết quả chốt)'))));
      return;
    }
    const snap = buildSnapshot(S); const top = snap.ranking.slice(0, 20); const budget = S.config.event?.budget;
    const over = budget != null && prizeTotal(S.config.prizes) > budget;
    finBox.replaceChildren(h('div.card', h('span.eyebrow', 'Xem trước'), h('h3.title-l', 'Top 20 sẽ được chốt'),
      !snap.ranking.length ? empty('Chưa ai có điểm.', 'Cần ít nhất một lượt chơi có điểm để chốt.') : [
        resultList(top),
        snap.ranking.length > 20 && h('p.small.muted', `và ${snap.ranking.length - 20} người khác (xếp hạng đầy đủ vẫn được lưu).`),
        h('p', { style: { marginTop: '12px' } }, 'Tổng tiền thưởng: ', h('b', fmtMoney(snap.total)), budget != null && h('span.muted', ` / ngân sách ${fmtMoney(budget)}`)),
        over && h('p.small.warn', 'Bảng giải thưởng đang vượt ngân sách.'),
        h('button.btn.block', { dataset: { act: 'finalize' }, onclick: () => finalizeFlow(snap) }, 'Chốt bảng xếp hạng')]));
  }

  async function finalizeFlow(snap) {
    // Bước 1: xem lại; Bước 2: gõ CHỐT
    const step1 = await confirmDialog({ title: 'Chốt bảng xếp hạng?', body: `${snap.ranking.length} người có điểm, tổng thưởng ${fmtMoney(snap.total)}. Sự kiện sẽ được KHÓA và bảng xếp hạng được lưu cố định.`, ok: 'Tiếp tục', danger: true });
    if (!step1) return;
    const ok = await typedConfirm({ title: 'Xác nhận lần cuối', body: 'Kết quả sẽ hiện cho mọi người chơi. Có thể mở lại sau bằng “Mở lại”.', expect: 'CHỐT', ok: 'Chốt kết quả' });
    if (!ok) return;
    const fresh = buildSnapshot(S);
    await act(document.createElement('button'), () => adminFinalize(fresh), 'Đã chốt bảng xếp hạng');
  }

  const el = h('div.adm-panel', head('Hạ màn', 'Kết thúc', 'Khóa sự kiện và chốt người thắng cuộc.'), lockBox, finBox);
  const draw = () => { drawLock(); drawFinal(); };
  const redraw = scheduler(draw, 150); draw();
  return { el, update: (keys) => { if (keys.some((k) => ['state', 'final', 'attempts', 'members', 'config', 'session'].includes(k))) redraw(); }, destroy: () => redraw.cancel() };
}
