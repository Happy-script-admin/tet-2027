// Trang chủ: bầu trời thật + đồng hồ đếm ngược + lịch minigame.
import { h, pad2, zonedParts, zonedToEpoch, fmtZoned, fmtDuration, fmtMoney, fmtNum } from '../util.js';
import { S, onStore, serverNow, attemptsOf, attemptsLeft } from '../db.js';
import { createSky } from '../sky.js';
import { ev, place, skyNow, setSkyOverride, getSkyOverride, phase, games } from '../event.js';
import { describeLunar } from '../lunar.js';
import { moonPhaseName } from '../astro.js';
import { computeLeaderboard, bestOf, prizeTotal } from '../scoring.js';
import { openSheet, icon, divider, avatar } from '../ui.js';

const lunarOf = (ms, tz) => { const z = zonedParts(ms, tz); return describeLunar(z.day, z.month, z.year); };
const azName = (az) => ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'][Math.round(az / 45) % 8];

export default function home({ nav }) {
  const sky = createSky({ getTime: skyNow, getPlace: place, interactive: true });

  // ───── Hero ─────
  const lunarEl = h('span.hero-lunar');
  const placeEl = h('span.hero-place');
  const statusEl = h('span.eyebrow.plaque-eyebrow');
  const nameEl = h('h1.plaque-name');
  const cd = ['Ngày', 'Giờ', 'Phút', 'Giây'].map((l) => ({ l, n: h('b', '00') }));
  const cdEl = h('div.cd', { role: 'timer', 'aria-live': 'off' }, cd.map((c) => h('div.cd-cell', c.n, h('small', c.l))));
  const noteEl = h('p.plaque-note');
  const ctaEl = h('div.plaque-cta');
  const plaque = h('div.plaque', h('span.plaque-seal.seal', 'L'), statusEl, nameEl, cdEl, noteEl, ctaEl);
  const skyLine = h('div.sky-line');
  const warp = h('button.warp', { onclick: openWarp, 'aria-label': 'Xem bầu trời ở thời điểm khác' }, icon('clock'), h('span', 'Bầu trời'));
  const warpBadge = h('div.warp-badge', { hidden: true });
  const hero = h('section.hero', sky.el, h('div.hero-top', lunarEl, placeEl), plaque, h('div.hero-bottom', skyLine, warp), warpBadge);

  // ───── Thân trang ─────
  const scheduleEl = h('div.schedule');
  const topEl = h('div.podium-mini');
  const prizeEl = h('div.prize-strip');
  const body = h('section.home-body',
    h('div.hb-head', h('span.eyebrow', 'Lịch minigame'), h('h2.title-l', 'Những cuộc vui đang chờ')),
    scheduleEl, divider(),
    h('div.hb-head', h('span.eyebrow', 'Bảng vàng'), h('h2.title-l', 'Ai đang dẫn đầu?')), topEl, divider(), prizeEl,
    h('p.center.small.muted', { style: { marginTop: '28px' } }, h('a.link-btn', { href: '#/rules' }, 'Luật chơi và cách tính điểm')));
  const el = h('div.home', hero, body);

  // ───── Cập nhật ─────
  let events = null, eventsDay = '', todayDateKey = '';
  function drawTodayDate() {
    const p = place();
    const tz = p.tz || 'Asia/Ho_Chi_Minh';
    const now = serverNow(); // Ngày hôm nay luôn theo đồng hồ máy chủ, không theo mốc xem thử bầu trời.
    const z = zonedParts(now, tz);
    const key = `${tz}:${z.year}-${z.month}-${z.day}`;
    if (key === todayDateKey) return;
    todayDateKey = key;
    const solar = new Intl.DateTimeFormat('vi-VN', {
      timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }).format(new Date(now));
    const lunar = describeLunar(z.day, z.month, z.year);
    lunarEl.replaceChildren(
      h('span.hero-date-main', solar),
      h('small.hero-date-sub', `Âm lịch: ${lunar.special || lunar.text.split(' · ')[0]}`),
    );
  }

  function drawStatic() {
    const e = ev(); const p = place();
    nameEl.textContent = e.name;
    placeEl.textContent = p.name || '';
    drawTodayDate();
    drawSchedule(); drawTop(); drawPrize();
  }

  function tickCountdown() {
    const e = ev(); const now = serverNow(); const ph = phase(now);
    let target = null;
    if (ph === 'before') { target = e.startAt; statusEl.textContent = 'Sự kiện bắt đầu sau'; }
    else if (ph === 'live') { target = e.endAt; statusEl.textContent = 'Đang diễn ra · kết thúc sau'; }
    cdEl.hidden = !target;
    if (target) {
      const d = fmtDuration(target - now);
      [d.d, d.h, d.m, d.s].forEach((v, i) => { const s = pad2(v); if (cd[i].n.textContent !== s) cd[i].n.textContent = s; });
    }
    if (ph === 'before') {
      const first = games().filter((g) => g.status !== 'off')[0];
      noteEl.textContent = first ? `Trò đầu tiên: ${first.title} · ${fmtZoned(first.openAt, e.tz, 'short')}` : 'Chủ xị đang chuẩn bị lịch trò chơi.';
      ctaEl.replaceChildren(h('a.btn.small.paper', { href: '#/mailbox' }, icon('mail'), 'Đọc lời chúc trong lúc chờ'));
    } else if (ph === 'live') {
      const open = games().filter((g) => g.status === 'open');
      noteEl.textContent = open.length ? `${open.length} trò đang mở – nhanh tay nào!` : 'Chưa có trò nào mở lúc này.';
      ctaEl.replaceChildren(h('a.btn.small', { href: open.length ? '#/game/' + open[0].id : '#/games' }, open.length ? 'Chơi ngay' : 'Xem lịch chơi'));
    } else {
      statusEl.textContent = S.final ? 'Bảng xếp hạng đã chốt' : 'Sự kiện đã khép lại';
      noteEl.textContent = S.state.message || 'Cảm ơn mọi người đã cùng vui Tết.';
      ctaEl.replaceChildren(h('a.btn.small', { href: '#/rank' }, 'Xem kết quả'));
    }
  }

  function tickSky() {
    drawTodayDate(); // tự đổi ngày sau nửa đêm, kể cả khi người dùng đang xem thử bầu trời.
    const st = sky.state; if (!st) return;
    const p = place(); const t = skyNow();
    const z = zonedParts(t, p.tz); const day = `${z.year}-${z.month}-${z.day}`;
    if (day !== eventsDay) { eventsDay = day; events = sky.events(zonedToEpoch(z.year, z.month, z.day, 0, 0, p.tz)); }
    const alt = st.sun.alt;
    const bits = [`${st.label}`];
    bits.push(alt > 0 ? `Mặt trời cao ${Math.round(alt)}° về hướng ${azName(st.sun.az)}` : `Mặt trời dưới đường chân trời ${Math.abs(Math.round(alt))}°`);
    bits.push(`${moonPhaseName(st.moon.phase)} ${Math.round(st.moon.fraction * 100)}%${st.moon.alt > 0 ? ' · đang trên cao' : ''}`);
    const ev2 = events && events.sunrise ? `Mọc ${fmtZoned(events.sunrise, p.tz, 'time')} · Lặn ${fmtZoned(events.sunset, p.tz, 'time')}` : '';
    skyLine.replaceChildren(h('b', bits[0]), h('span', bits[1]), h('span', bits[2]), ...(ev2 ? [h('span.dim', ev2)] : []));
    const ov = getSkyOverride();
    warpBadge.hidden = ov == null;
    if (ov != null) warpBadge.replaceChildren(`Đang xem thử: ${fmtZoned(ov, p.tz)}`, h('button', { onclick: () => { setSkyOverride(null); sky.recompute(false); tickSky(); drawStatic(); } }, 'Về hiện tại'));
  }

  function drawSchedule() {
    const e = ev(); const list = games(); const mid = S.session.mid;
    if (!list.length) { scheduleEl.replaceChildren(h('div.card.flat.center.muted', 'Lịch trò chơi sẽ xuất hiện khi chủ xị thiết lập.')); return; }
    const status = { open: ['Đang mở', 'open'], soon: ['Sắp mở', 'soon'], closed: ['Đã đóng', 'closed'], off: ['Tạm tắt', 'closed'] };
    scheduleEl.replaceChildren(...list.map((g, i) => {
      const r = bestOf(attemptsOf(g.id, mid));
      const lunar = lunarOf(g.openAt, e.tz);
      const [label, cls] = S.state.locked && g.status === 'open' ? ['Đã khóa', 'closed'] : status[g.status];
      const left = attemptsLeft(g.id);
      return h('a.sched' + (g.status === 'open' && !S.state.locked ? '.is-open' : ''), { href: '#/game/' + g.id, style: { '--i': i } },
        h('div.sched-when', h('b', fmtZoned(g.openAt, e.tz, 'time')), h('span', fmtZoned(g.openAt, e.tz, 'date').slice(0, 5)), h('small', lunar.special || lunar.text.split(' · ')[0])),
        h('div.sched-main', h('div.sched-title', g.title), h('p.small.muted', g.desc || ''),
          h('div.row', { style: { gap: '8px', flexWrap: 'wrap' } }, h('span.pill.' + cls, label),
            h('span.small.muted', r.best ? `Điểm cao nhất ${fmtNum(r.best.score)} · còn ${left} lượt` : `${g.maxAttempts} lượt chơi`))));
    }));
  }

  function drawTop() {
    const lb = computeLeaderboard({ members: S.members, attempts: S.attempts, games: S.config.games, prizes: S.config.prizes });
    const top = lb.filter((r) => r.total > 0).slice(0, 3);
    if (!top.length) { topEl.replaceChildren(h('div.card.flat.center.muted', 'Chưa ai ghi điểm. Hãy là người đầu tiên!')); return; }
    topEl.replaceChildren(...top.map((r) => h('a.podium-row', { href: '#/rank', class: r.mid === S.session.mid ? 'me' : '' },
      h('span.medal.m' + r.rank, r.rank), avatar(r.name, r.mid), h('span.grow.pn', r.name), h('b.score', fmtNum(r.total)))),
    h('a.link-btn.small', { href: '#/rank', style: { display: 'block', textAlign: 'center', marginTop: '10px' } }, 'Xem toàn bộ bảng xếp hạng'));
  }

  function drawPrize() {
    const pr = S.config.prizes;
    if (!pr.length) { prizeEl.replaceChildren(); return; }
    const top1 = [...pr].sort((a, b) => a.from - b.from)[0];
    prizeEl.replaceChildren(h('span.eyebrow', 'Lì xì dành cho Top 20'), h('div.prize-big', fmtMoney(prizeTotal(pr))), h('p.muted.small', `Hạng nhất nhận ${fmtMoney(top1.amount)}. Top 20 đều có phong bao.`));
  }

  function openWarp() {
    const p = place(); const base = skyNow(); const z = zonedParts(base, p.tz);
    const at = (hh, mm = 0, dayShift = 0) => zonedToEpoch(z.year, z.month, z.day + dayShift, hh, mm, p.tz);
    const e = ev();
    const presets = [['Bây giờ', null], ['Bình minh', at(6, 20)], ['Giữa trưa', at(12)], ['Hoàng hôn', at(17, 30)], ['Nửa đêm', at(0, 0, 1)], ['Giao thừa', e.startAt]];
    const range = h('input', { type: 'range', min: -48, max: 96, step: 0.25, value: String(((base - serverNow()) / 3600000).toFixed(2)), 'aria-label': 'Dịch thời gian (giờ)' });
    const out = h('p.center.small', '');
    const apply = (ms) => { setSkyOverride(ms); sky.recompute(false); tickSky(); drawStatic(); out.textContent = ms == null ? 'Đang dùng thời gian thật.' : fmtZoned(ms, p.tz); };
    range.addEventListener('input', () => { const ms = serverNow() + parseFloat(range.value) * 3600000; apply(Math.abs(parseFloat(range.value)) < 0.01 ? null : ms); });
    const sh = openSheet(h('div.stack',
      h('h3.title-l', 'Xem bầu trời lúc khác'),
      h('p.muted.small', 'Mặt trời và mặt trăng luôn theo thời gian thật. Ở đây bạn chỉ xem thử bầu trời ở giờ khác – luật chơi vẫn theo đồng hồ thật.'),
      h('div.chips', presets.map(([l, ms]) => h('button.chip', { onclick: () => { range.value = ms == null ? 0 : ((ms - serverNow()) / 3600000).toFixed(2); apply(ms); } }, l))),
      range, out, h('button.btn.block.paper', { onclick: () => sh.close() }, 'Xong')));
    out.textContent = getSkyOverride() == null ? 'Đang dùng thời gian thật.' : fmtZoned(getSkyOverride(), p.tz);
  }

  drawStatic(); tickCountdown();
  setTimeout(() => { sky.start(); tickSky(); }, 20);
  const iv1 = setInterval(tickCountdown, 1000);
  const iv2 = setInterval(tickSky, 10000);
  const un = onStore((keys) => {
    if (keys.some((k) => ['config', 'members', 'attempts', 'state', 'final'].includes(k))) { drawStatic(); tickCountdown(); tickSky(); }
  });
  return { el, destroy: () => { sky.destroy(); clearInterval(iv1); clearInterval(iv2); un(); } };
}
