// Luật chơi: minh bạch cách tính điểm, thưởng, chống gian lận.
import { h, fmtMoney, fmtZoned } from '../util.js';
import { S } from '../db.js';
import { ev, games } from '../event.js';
import { prizeTotal } from '../scoring.js';
import { KNOWN } from './games.js';

export default function rules({ nav }) {
  const holder = h('div.stack'); const el = h('div.page.rl', h('button.gh-x.rl-back', { type: 'button', 'aria-label': 'Quay lại', onclick: () => (history.length > 1 ? history.back() : nav('home')) }, h('span', '‹')),
    h('span.eyebrow', 'Luật chơi'), h('h1.title-l', 'Chơi vui, chơi công bằng'), holder);
  const tz = ev().tz; const pr = S.config.prizes;
  const sec = (title, ...kids) => h('section.rl-sec', h('h2.rl-h', title), ...kids);
  const ul = (items) => h('ul.gh-list', items.map((t) => h('li', t)));
  holder.append(
    sec('Tổng quan', ul([
      `Sự kiện diễn ra từ ${fmtZoned(ev().startAt, tz)} đến ${fmtZoned(ev().endAt, tz)} (giờ Việt Nam).`,
      'Mỗi trò mở theo lịch và có số lượt tối đa. Lượt chơi tính ngay khi bạn bấm Bắt đầu, kể cả khi thoát giữa chừng.',
      'Mỗi trò lấy điểm lượt tốt nhất. Tổng điểm là tổng điểm tốt nhất của tất cả các trò.',
      'Bằng điểm: ai đạt tổng điểm sớm hơn xếp trước (tính theo giờ máy chủ).'])),
    sec('Các trò chơi', ...games().map((g) => {
      const info = g.id; return h('div.rl-game', h('h3', `${g.title} · tối đa ${g.maxScore} điểm`), h('p.small.muted', `${fmtZoned(g.openAt, tz, 'short')} → ${fmtZoned(g.closeAt, tz, 'short')} · ${g.maxAttempts} lượt`), h('div.rl-slot', { dataset: { game: info } }));
    })),
    sec('Lì xì thưởng', h('p', `Tổng ${fmtMoney(prizeTotal(pr))} cho Top 20.`), h('div.rk-prize-grid', pr.map((p) => h('div.rk-pz', h('small', p.from === p.to ? `Hạng ${p.from}` : `Hạng ${p.from}–${p.to}`), h('b', fmtMoney(p.amount))))),
      h('p.small.muted', 'Chỉ người có ít nhất một lượt ghi điểm mới nhận thưởng. Kết quả cuối cùng do chủ xị chốt trên bảng xếp hạng.')),
    sec('Công bằng và chống gian lận', ul([
      'Mỗi lượt có mã ngẫu nhiên riêng, bố cục trò chơi được cố định theo lượt nên tải lại trang không “quay số” lại được.',
      'Giờ bắt đầu và kết thúc lượt do máy chủ Firebase ghi nhận; lượt chơi quá nhanh hoặc quá lâu sẽ bị từ chối.',
      'Điểm không thể vượt mức tối đa của trò. Chủ xị có thể xem nhật ký và hủy lượt có dấu hiệu bất thường.',
      'Đây là hội bạn bè nên điểm được tính trên máy của bạn: hãy chơi trung thực để cả nhóm cùng vui.'])));
  // Luật chi tiết từng trò, nạp khi cần
  (async () => {
    for (const slot of holder.querySelectorAll('.rl-slot')) {
      const id = slot.dataset.game; if (!KNOWN.includes(id)) continue;
      try { const m = (await import(`../games/${id}.js`)).default; slot.append(ul([...m.rules, ...m.scoring])); } catch { /* bỏ qua */ }
    }
  })();
  return { el };
}
