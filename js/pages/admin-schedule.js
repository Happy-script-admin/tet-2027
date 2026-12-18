// Tab "Lịch & sự kiện": nạp cấu hình mẫu, thông tin sự kiện, danh sách trò chơi, bảng giải thưởng.
import { h, toLocalInput, fromLocalInput, fmtMoney, fmtNum } from '../util.js';
import { adminSaveEvent, adminSaveGame, adminDeleteGame, adminSavePrizes, adminSeedDefaults } from '../db.js';
import { DEFAULTS } from '../config.js';
import { gameStatus } from '../scoring.js';
import { serverNow } from '../db.js';
import { openSheet, confirmDialog, toast } from '../ui.js';
import { act, head, field, empty, loading, scheduler, when, tz, fmtSec } from './admin-lib.js';

const GID_RE = /^[a-z][a-z0-9_]{1,23}$/;
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const validTz = (z) => { try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return z.length >= 3 && z.length <= 60; } catch { return false; } };
const STATUS = { open: ['open', 'Đang mở'], soon: ['soon', 'Sắp mở'], closed: ['closed', 'Đã đóng'], off: ['closed', 'Đang tắt'] };

/** Kiểm tra trò chơi đúng các ràng buộc của Rules (config/games/$gameId). */
export function validateGame(id, g) {
  const e = [];
  if (!GID_RE.test(id)) e.push('Mã trò (id) gồm chữ thường, số, gạch dưới; bắt đầu bằng chữ; 2–24 ký tự.');
  if (!g.title || g.title.length > 60) e.push('Tên trò dài 1–60 ký tự.');
  if ((g.desc || '').length > 300) e.push('Mô tả tối đa 300 ký tự.');
  if (typeof g.order !== 'number' || isNaN(g.order)) e.push('Thứ tự phải là số.');
  if (isNaN(g.openAt) || isNaN(g.closeAt)) e.push('Hãy chọn giờ mở và giờ đóng.');
  else if (g.closeAt <= g.openAt) e.push('Giờ đóng phải sau giờ mở.');
  if (!isInt(g.maxAttempts, 1, 5)) e.push('Số lượt chơi từ 1 đến 5.');
  if (!isInt(g.maxScore, 1, 5000)) e.push('Điểm tối đa là số nguyên từ 1 đến 5000.');
  if (!isInt(g.minMs, 0, 3600000)) e.push('Thời gian tối thiểu từ 0 đến 3600 giây.');
  if (!isInt(g.maxMs, 1000, 3600000)) e.push('Thời gian tối đa từ 1 đến 3600 giây.');
  else if (isInt(g.minMs, 0, 3600000) && g.maxMs <= g.minMs) e.push('Thời gian tối đa phải lớn hơn thời gian tối thiểu.');
  return e;
}
export function validateEvent(v) {
  const e = [];
  if (!v.name || v.name.length > 80) e.push('Tên sự kiện dài 1–80 ký tự.');
  if (!validTz(v.tz)) e.push('Múi giờ chưa hợp lệ (ví dụ Asia/Ho_Chi_Minh).');
  if (isNaN(v.startAt) || isNaN(v.endAt)) e.push('Hãy chọn giờ bắt đầu và kết thúc.');
  else if (v.endAt <= v.startAt) e.push('Giờ kết thúc phải sau giờ bắt đầu.');
  if (typeof v.lat !== 'number' || isNaN(v.lat) || v.lat < -90 || v.lat > 90) e.push('Vĩ độ từ −90 đến 90.');
  if (typeof v.lon !== 'number' || isNaN(v.lon) || v.lon < -180 || v.lon > 180) e.push('Kinh độ từ −180 đến 180.');
  if ((v.place || '').length > 80) e.push('Địa danh tối đa 80 ký tự.');
  if (typeof v.budget !== 'number' || isNaN(v.budget) || v.budget < 0 || v.budget > 1e9) e.push('Ngân sách từ 0 đến 1.000.000.000.');
  return e;
}
export function validatePrizes(rows) {
  const e = [];
  rows.forEach((r, i) => {
    const n = i + 1;
    if (!isInt(r.from, 1, 100) || !isInt(r.to, 1, 100)) e.push(`Dòng ${n}: hạng phải là số nguyên 1–100.`);
    else if (r.to < r.from) e.push(`Dòng ${n}: “đến hạng” phải ≥ “từ hạng”.`);
    if (!isInt(r.amount, 0, 100000000)) e.push(`Dòng ${n}: tiền thưởng là số nguyên 0–100.000.000.`);
  });
  const ok = rows.filter((r) => isInt(r.from, 1, 100) && isInt(r.to, 1, 100) && r.to >= r.from).sort((a, b) => a.from - b.from);
  for (let i = 1; i < ok.length; i++) if (ok[i].from <= ok[i - 1].to) { e.push(`Các khoảng hạng ${ok[i - 1].from}–${ok[i - 1].to} và ${ok[i].from}–${ok[i].to} bị chồng lấn.`); break; }
  return e;
}
export const prizeSum = (rows) => rows.reduce((s, r) => (isInt(r.from, 1, 100) && isInt(r.to, 1, 100) && r.to >= r.from && isInt(r.amount, 0, 1e8) ? s + (r.to - r.from + 1) * r.amount : s), 0);

export default function scheduleTab({ S }) {
  // ───────── Nạp cấu hình mẫu ─────────
  const seedBtn = h('button.btn.small.paper', { type: 'button', onclick: async (e) => {
    const has = !!S.config.event || Object.keys(S.config.games).length;
    if (!(await confirmDialog({ title: 'Nạp cấu hình mẫu?', body: (has ? 'Sẽ GHI ĐÈ sự kiện, toàn bộ trò chơi và bảng giải thưởng đang có bằng giá trị mẫu, đồng thời mở khóa sự kiện. ' : 'Sẽ tạo sự kiện, 5 trò chơi và bảng giải thưởng mẫu. ') + 'Lượt chơi và điểm đã có không bị xóa. Giờ mẫu là Giao thừa 2027, hãy chỉnh lại nếu cần thử sớm.', ok: 'Nạp mẫu', danger: has }))) return;
    const r = await act(e.currentTarget, adminSeedDefaults, 'Đã nạp cấu hình mẫu');
    if (r.ok) { dirtyEv = false; dirtyPz = false; fillEvent(); fillPrizes(); }
  } }, 'Nạp cấu hình mẫu');
  const seedCard = h('div.card.adm-seed', h('div.grow', h('b', 'Cấu hình mẫu'), h('p.small.muted', { style: { margin: '2px 0 0' } }, 'Một chạm để có sẵn sự kiện, 5 trò và giải thưởng theo kế hoạch Tết 2027.')), seedBtn);
  const seedHint = h('p.small.warn');

  // ───────── Sự kiện ─────────
  let dirtyEv = false, dirtyPz = false;
  const evName = h('input.input', { type: 'text', maxlength: 80, 'aria-label': 'Tên sự kiện' });
  const evStart = h('input.input', { type: 'datetime-local', 'aria-label': 'Giờ bắt đầu' });
  const evEnd = h('input.input', { type: 'datetime-local', 'aria-label': 'Giờ kết thúc' });
  const evTz = h('input.input', { type: 'text', maxlength: 60, autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Múi giờ' });
  const evPlace = h('input.input', { type: 'text', maxlength: 80, 'aria-label': 'Địa danh' });
  const evLat = h('input.input', { type: 'number', step: 'any', inputmode: 'decimal', 'aria-label': 'Vĩ độ' });
  const evLon = h('input.input', { type: 'number', step: 'any', inputmode: 'decimal', 'aria-label': 'Kinh độ' });
  const evBudget = h('input.input', { type: 'number', min: 0, step: 1000, inputmode: 'numeric', 'aria-label': 'Ngân sách' });
  const evErr = h('p.err', { role: 'alert' });
  const evDirty = h('span.pill.soon', { hidden: true }, 'Chưa lưu');
  let lastTz = null;
  function fillEvent() {
    const e = S.config.event || DEFAULTS.event;
    const z = e.tz || 'Asia/Ho_Chi_Minh';
    evName.value = e.name || ''; evTz.value = z; lastTz = z;
    evStart.value = toLocalInput(e.startAt, z); evEnd.value = toLocalInput(e.endAt, z);
    evPlace.value = e.place || ''; evLat.value = e.lat ?? ''; evLon.value = e.lon ?? ''; evBudget.value = e.budget ?? 0;
    evDirty.hidden = true; evErr.textContent = '';
    seedHint.textContent = S.config.event ? '' : 'Chưa có sự kiện trong Firebase: các ô đang hiện giá trị mẫu. Bấm “Lưu sự kiện” hoặc “Nạp cấu hình mẫu” để áp dụng.';
    drawTotals();
  }
  const markEv = () => { dirtyEv = true; evDirty.hidden = false; drawTotals(); };
  // Đổi múi giờ: giữ nguyên MỐC TUYỆT ĐỐI, chỉ đổi cách hiển thị.
  evTz.addEventListener('change', () => {
    const z = evTz.value.trim();
    if (!validTz(z) || !lastTz) return;
    const s = fromLocalInput(evStart.value, lastTz), e2 = fromLocalInput(evEnd.value, lastTz);
    if (!isNaN(s)) evStart.value = toLocalInput(s, z);
    if (!isNaN(e2)) evEnd.value = toLocalInput(e2, z);
    lastTz = z;
  });
  [evName, evStart, evEnd, evTz, evPlace, evLat, evLon, evBudget].forEach((i) => i.addEventListener('input', markEv));
  const readEvent = () => {
    const z = evTz.value.trim();
    return { name: evName.value.trim(), startAt: fromLocalInput(evStart.value, validTz(z) ? z : 'UTC'), endAt: fromLocalInput(evEnd.value, validTz(z) ? z : 'UTC'), tz: z, lat: evLat.value === '' ? NaN : Number(evLat.value), lon: evLon.value === '' ? NaN : Number(evLon.value), place: evPlace.value.trim(), budget: evBudget.value === '' ? NaN : Number(evBudget.value) };
  };
  const evSave = h('button.btn.block', { type: 'submit' }, 'Lưu sự kiện');
  const evForm = h('form.adm-form', { onsubmit: async (e) => {
    e.preventDefault();
    const v = readEvent(); const errs = validateEvent(v);
    evErr.textContent = errs.join(' '); if (errs.length) { toast(errs[0], 'bad'); return; }
    const r = await act(evSave, () => adminSaveEvent(v), 'Đã lưu sự kiện');
    if (r.ok) { dirtyEv = false; evDirty.hidden = true; }
  } },
    field('Tên sự kiện', evName),
    h('div.adm-two', field('Bắt đầu', evStart), field('Kết thúc', evEnd)),
    h('p.help', { style: { marginTop: '-6px' } }, 'Giờ nhập theo múi giờ của sự kiện (ô bên dưới).'),
    h('div.adm-two', field('Múi giờ', evTz, 'Tên IANA, ví dụ Asia/Ho_Chi_Minh'), field('Địa danh', evPlace, 'Hiện trên bầu trời trang chủ')),
    h('div.adm-two', field('Vĩ độ', evLat), field('Kinh độ', evLon)),
    h('p.help', { style: { marginTop: '-6px' } }, 'Vĩ độ và kinh độ điều khiển vị trí mặt trời, mặt trăng ở trang chủ.'),
    field('Ngân sách thưởng (đồng)', evBudget),
    evErr, evSave);
  const evCard = h('section.adm-block', h('div.row.between', head('Sự kiện', 'Thông tin chung'), evDirty), evForm);

  // ───────── Trò chơi ─────────
  const gamesBox = h('div');
  function drawGames() {
    if (!S.loaded.config) { gamesBox.replaceChildren(loading()); return; }
    const now = serverNow();
    const gs = Object.entries(S.config.games).map(([id, g]) => ({ id, ...g })).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    if (!gs.length) { gamesBox.replaceChildren(empty('Chưa có trò chơi nào.', 'Bấm “Nạp cấu hình mẫu” hoặc “Thêm trò”.')); return; }
    gamesBox.replaceChildren(h('ul.adm-list', gs.map((g) => {
      const [cls, label] = STATUS[gameStatus(g, now)] || STATUS.off;
      const modified = DEFAULTS.games[g.id] && DEFAULTS.games[g.id].maxScore !== g.maxScore;
      return h('li.adm-item.col', { dataset: { gid: g.id } },
        h('div.row.between', h('div.adm-name', g.title, h('span.pill.' + cls, label)), h('code.adm-id', g.id)),
        h('div.adm-meta', `Mở ${when(g.openAt)} → đóng ${when(g.closeAt)}`),
        h('div.adm-meta', `${g.maxAttempts} lượt · tối đa ${fmtNum(g.maxScore)} điểm · chơi ${fmtSec(g.minMs)}–${fmtSec(g.maxMs)}`, modified && h('span.warn', ' · khác mặc định')),
        h('div.row', { style: { flexWrap: 'wrap' } },
          h('button.btn.small.paper', { dataset: { act: 'toggle' }, onclick: async (e) => {
            const { id, ...rest } = g; const next = { ...rest, enabled: !(g.enabled !== false) };
            const errs = validateGame(id, next); if (errs.length) { toast(errs[0], 'bad'); return; }
            await act(e.currentTarget, () => adminSaveGame(id, next), next.enabled ? 'Đã bật trò' : 'Đã tắt trò');
          } }, g.enabled === false ? 'Bật trò' : 'Tắt trò'),
          h('button.btn.small', { dataset: { act: 'edit' }, onclick: () => gameSheet(g.id) }, 'Sửa')));
    })));
  }

  function gameSheet(id) {
    const cur = id ? S.config.games[id] : null;
    const base = cur || { title: '', desc: '', order: (Math.max(0, ...Object.values(S.config.games).map((g) => g.order || 0)) + 1), openAt: (S.config.event?.startAt ?? serverNow()), closeAt: (S.config.event?.endAt ?? serverNow() + 86400000), maxAttempts: 2, maxScore: 300, minMs: 5000, maxMs: 300000, enabled: true };
    const z = tz();
    const gid = h('input.input', { type: 'text', maxlength: 24, value: id || '', disabled: !!id, autocapitalize: 'off', spellcheck: 'false', placeholder: 'ví dụ: memory', 'aria-label': 'Mã trò' });
    const title = h('input.input', { type: 'text', maxlength: 60, value: base.title, 'aria-label': 'Tên trò' });
    const desc = h('textarea.textarea', { rows: 2, maxlength: 300, 'aria-label': 'Mô tả' }); desc.value = base.desc || '';
    const order = h('input.input', { type: 'number', value: base.order ?? 1, inputmode: 'numeric', 'aria-label': 'Thứ tự' });
    const openAt = h('input.input', { type: 'datetime-local', value: toLocalInput(base.openAt, z), 'aria-label': 'Giờ mở' });
    const closeAt = h('input.input', { type: 'datetime-local', value: toLocalInput(base.closeAt, z), 'aria-label': 'Giờ đóng' });
    const attempts = h('select.select', { 'aria-label': 'Số lượt' }, [1, 2, 3, 4, 5].map((n) => h('option', { value: n, selected: n === base.maxAttempts }, n + ' lượt')));
    const maxScore = h('input.input', { type: 'number', min: 1, max: 5000, value: base.maxScore, inputmode: 'numeric', 'aria-label': 'Điểm tối đa' });
    const minS = h('input.input', { type: 'number', min: 0, step: 'any', value: base.minMs / 1000, inputmode: 'decimal', 'aria-label': 'Tối thiểu (giây)' });
    const maxS = h('input.input', { type: 'number', min: 1, step: 'any', value: base.maxMs / 1000, inputmode: 'decimal', 'aria-label': 'Tối đa (giây)' });
    const enabled = h('input', { type: 'checkbox', checked: base.enabled !== false, 'aria-label': 'Bật trò' });
    const warn = h('p.small.warn', { role: 'status' });
    const err = h('p.err', { role: 'alert' });
    const checkWarn = () => {
      const gid2 = (id || gid.value.trim());
      const def = DEFAULTS.games[gid2];
      const v = Number(maxScore.value);
      warn.textContent = def && v !== def.maxScore
        ? `Điểm tối đa mặc định của trò này là ${def.maxScore}. Mã trò chơi (js/games/${gid2}.js) tính điểm theo con số đó, nên đổi sang ${v || '…'} có thể làm điểm bị kẹp hoặc bị Rules từ chối. Chỉ đổi khi bạn cũng sửa mã trò chơi.`
        : (!def && gid2 ? 'Mã trò chưa có trong danh sách mẫu: cần có tệp js/games/' + gid2 + '.js tương ứng để người chơi chơi được.' : '');
    };
    maxScore.addEventListener('input', checkWarn); gid.addEventListener('input', checkWarn); checkWarn();
    const read = () => ({ title: title.value.trim(), ...(desc.value.trim() ? { desc: desc.value.trim() } : {}), order: Number(order.value), openAt: fromLocalInput(openAt.value, z), closeAt: fromLocalInput(closeAt.value, z), maxAttempts: Number(attempts.value), maxScore: Number(maxScore.value), minMs: Math.round(Number(minS.value) * 1000), maxMs: Math.round(Number(maxS.value) * 1000), enabled: enabled.checked });
    const save = h('button.btn.block', { type: 'submit' }, id ? 'Lưu trò chơi' : 'Thêm trò chơi');
    const form = h('form.stack.adm-form', { onsubmit: async (e) => {
      e.preventDefault();
      const newId = id || gid.value.trim(); const v = read(); const errs = validateGame(newId, v);
      if (!id && S.config.games[newId]) errs.unshift('Mã trò này đã tồn tại.');
      err.textContent = errs.join(' '); if (errs.length) return;
      const r = await act(save, () => adminSaveGame(newId, v), 'Đã lưu trò chơi');
      if (r.ok) sh.close();
    } },
      h('span.eyebrow', id ? 'Sửa trò chơi' : 'Thêm trò chơi'), h('h3.title-l', id ? base.title : 'Trò mới'),
      field('Mã trò', gid, id ? 'Không đổi được mã.' : 'Chữ thường/số/gạch dưới, 2–24 ký tự; trùng tên tệp js/games/<mã>.js.'),
      field('Tên hiển thị', title), field('Mô tả ngắn', desc),
      h('div.adm-two', field('Mở lúc', openAt), field('Đóng lúc', closeAt)),
      h('p.help', { style: { marginTop: '-6px' } }, 'Giờ theo múi giờ sự kiện: ' + z),
      h('div.adm-two', field('Số lượt chơi', attempts), field('Điểm tối đa', maxScore)),
      warn,
      h('div.adm-two', field('Chơi tối thiểu (giây)', minS, 'Nộp sớm hơn bị từ chối'), field('Chơi tối đa (giây)', maxS, 'Quá hạn bị từ chối')),
      h('label.adm-check', enabled, h('span', 'Đang bật (người chơi thấy và chơi được trong khung giờ)')),
      err, save,
      id && h('button.btn.small.danger', { type: 'button', onclick: async (e) => {
        if (!(await confirmDialog({ title: `Xóa trò “${base.title}”?`, body: 'Cấu hình trò bị xóa; điểm đã ghi vẫn còn nhưng không còn tính vào bảng xếp hạng.', ok: 'Xóa trò', danger: true }))) return;
        const r = await act(e.currentTarget, () => adminDeleteGame(id), 'Đã xóa trò');
        if (r.ok) sh.close();
      } }, 'Xóa trò này'));
    const sh = openSheet(form);
  }

  const gamesCard = h('section.adm-block', h('div.row.between', head('Minigame', 'Trò chơi'), h('button.btn.small.paper', { type: 'button', onclick: () => gameSheet(null) }, 'Thêm trò')), gamesBox);

  // ───────── Giải thưởng ─────────
  let rows = [];
  const pzRows = h('div.adm-prizes');
  const pzTotal = h('div.adm-total');
  const pzErr = h('p.err', { role: 'alert' });
  const pzDirty = h('span.pill.soon', { hidden: true }, 'Chưa lưu');
  const numOrNaN = (v) => (v === '' ? NaN : Number(v));
  function drawPrizeRows() {
    pzRows.replaceChildren(...rows.map((r, i) => {
      const mk = (key, label, w) => { const inp = h('input.input', { type: 'number', min: 0, inputmode: 'numeric', value: Number.isNaN(r[key]) ? '' : r[key], 'aria-label': `${label} (dòng ${i + 1})`, style: { width: w } }); inp.addEventListener('input', () => { r[key] = numOrNaN(inp.value); dirtyPz = true; pzDirty.hidden = false; drawTotals(); }); return inp; };
      return h('div.adm-prow', h('label', h('small', 'Từ hạng'), mk('from', 'Từ hạng')), h('label', h('small', 'Đến hạng'), mk('to', 'Đến hạng')), h('label.amt', h('small', 'Thưởng (đ)'), mk('amount', 'Thưởng')),
        h('button.adm-x', { type: 'button', 'aria-label': `Xóa dòng ${i + 1}`, onclick: () => { rows.splice(i, 1); dirtyPz = true; pzDirty.hidden = false; drawPrizeRows(); drawTotals(); } }, '×'));
    }));
    if (!rows.length) pzRows.append(h('p.muted.small', 'Chưa có giải nào. Bấm “Thêm dòng”.'));
  }
  function drawTotals() {
    const sum = prizeSum(rows);
    const budget = evBudget.value !== '' ? Number(evBudget.value) : (S.config.event?.budget ?? 0);
    const over = sum - budget;
    pzTotal.className = 'adm-total ' + (over > 0 ? 'bad' : 'ok');
    pzTotal.replaceChildren(h('span', 'Tổng thưởng'), h('b', fmtMoney(sum)), h('span.muted', ` / ngân sách ${fmtMoney(budget)}`),
      over > 0 ? h('div.small', `Vượt ngân sách ${fmtMoney(over)}. Vẫn lưu được, nhưng hãy cân nhắc.`) : h('div.small', budget - sum ? `Còn dư ${fmtMoney(budget - sum)}.` : 'Vừa đúng ngân sách.'));
  }
  function fillPrizes() {
    rows = (S.config.prizes.length ? S.config.prizes : (S.loaded.config && S.config.event ? [] : DEFAULTS.prizes)).map((p) => ({ from: p.from, to: p.to, amount: p.amount }));
    dirtyPz = false; pzDirty.hidden = true; pzErr.textContent = '';
    drawPrizeRows(); drawTotals();
  }
  const pzSave = h('button.btn.block', { type: 'button', onclick: async () => {
    const errs = validatePrizes(rows); pzErr.textContent = errs.join(' '); if (errs.length) { toast(errs[0], 'bad'); return; }
    const out = rows.map((r) => ({ from: r.from, to: r.to, amount: r.amount })).sort((a, b) => a.from - b.from);
    const r = await act(pzSave, () => adminSavePrizes(out), 'Đã lưu giải thưởng');
    if (r.ok) { dirtyPz = false; pzDirty.hidden = true; }
  } }, 'Lưu giải thưởng');
  const prizeCard = h('section.adm-block', h('div.row.between', head('Giải thưởng', 'Tiền lì xì theo hạng'), pzDirty), pzRows,
    h('button.btn.small.paper', { type: 'button', onclick: () => { const last = rows[rows.length - 1]; const f = last && Number.isFinite(last.to) ? last.to + 1 : 1; rows.push({ from: f, to: f, amount: 10000 }); dirtyPz = true; pzDirty.hidden = false; drawPrizeRows(); drawTotals(); } }, 'Thêm dòng'),
    pzTotal, pzErr, pzSave);

  const el = h('div.adm-panel',
    head('Chuẩn bị cuộc vui', 'Lịch & sự kiện', 'Mọi thay đổi có hiệu lực tức thì với người chơi.'),
    seedCard, seedHint, evCard, gamesCard, prizeCard);

  let filled = false;
  function update() {
    if (!S.loaded.config) return;
    if (!filled) { filled = true; fillEvent(); fillPrizes(); }
    else { if (!dirtyEv) fillEvent(); if (!dirtyPz) fillPrizes(); }
    drawGames();
  }
  const redraw = scheduler(update, 150);
  drawGames();
  if (S.loaded.config) update();
  const tick = setInterval(drawGames, 30000);
  return { el, update: (keys) => { if (keys.some((k) => ['config', 'session', 'clock'].includes(k))) redraw(); }, destroy: () => { redraw.cancel(); clearInterval(tick); } };
}
