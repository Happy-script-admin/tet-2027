// Thông tin sự kiện & thời gian dùng chung cho các trang.
import { S, serverNow } from './db.js';
import { DEFAULTS } from './config.js';
import { gameStatus } from './scoring.js';

/** Cấu hình sự kiện hiện hành (rơi về giá trị mẫu khi Admin chưa nạp). */
export function ev() { return S.config.event || { ...DEFAULTS.event, _fallback: true }; }
export const place = () => { const e = ev(); return { lat: e.lat, lon: e.lon, name: e.place, tz: e.tz }; };

// "Du hành thời gian": chỉ đổi bầu trời hiển thị, không ảnh hưởng luật chơi (luật do server quyết định).
let override = null;
try { const t = new URLSearchParams(location.search).get('t'); if (t && !isNaN(Date.parse(t))) override = Date.parse(t); } catch { /* */ }
export const getSkyOverride = () => override;
export const setSkyOverride = (ms) => { override = ms; };
export const skyNow = () => (override ?? serverNow());

export function phase(now = serverNow()) {
  const e = ev();
  if (S.final) return 'final';
  if (now < e.startAt) return 'before';
  if (now <= e.endAt && !S.state.locked) return 'live';
  return 'ended';
}
export function games(now = serverNow()) {
  return Object.entries(S.config.games)
    .map(([id, g]) => ({ id, ...g, status: gameStatus(g, now) }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.openAt - b.openAt);
}
export const gamesConfigured = () => Object.keys(S.config.games).length > 0;
