// Thiên văn thực: vị trí Mặt Trời / Mặt Trăng, pha trăng, giờ mọc lặn – tính từ thời điểm (epoch), vĩ độ, kinh độ.
// Múi giờ không ảnh hưởng đến việc tính (epoch là tuyệt đối); múi giờ chỉ dùng khi hiển thị giờ địa phương.
// Mặt Trời: thuật toán NOAA (sai số < 0,01°). Mặt Trăng: Meeus rút gọn, kèm hiệu chỉnh thị sai (sai số ~0,3°) – đủ để vẽ.
const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const sin = Math.sin, cos = Math.cos, tan = Math.tan, asin = Math.asin, atan2 = Math.atan2;
const norm360 = (x) => ((x % 360) + 360) % 360;

export const julianDay = (ms) => ms / 86400000 + 2440587.5;

/** Mặt Trời: độ cao (alt, độ, đã hiệu chỉnh khúc xạ) và phương vị (az, độ, 0 = Bắc, 90 = Đông, 180 = Nam). */
export function sunPosition(ms, lat, lon) {
  const T = (julianDay(ms) - 2451545.0) / 36525;
  const L0 = norm360(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * RAD;
  const C = sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + sin(2 * Mr) * (0.019993 - 0.000101 * T) + sin(3 * Mr) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const lambda = (L0 + C - 0.00569 - 0.00478 * sin(omega * RAD)) * RAD;
  const eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * cos(omega * RAD)) * RAD;
  const decl = asin(sin(eps) * sin(lambda));
  const y = tan(eps / 2) ** 2;
  const L0r = L0 * RAD;
  const eqTime = 4 * DEG * (y * sin(2 * L0r) - 2 * e * sin(Mr) + 4 * e * y * sin(Mr) * cos(2 * L0r) - 0.5 * y * y * sin(4 * L0r) - 1.25 * e * e * sin(2 * Mr)); // phút
  const utcMin = (((ms % 86400000) + 86400000) % 86400000) / 60000;
  const tst = (((utcMin + eqTime + 4 * lon) % 1440) + 1440) % 1440;
  const H = (tst / 4 - 180) * RAD;
  const phi = lat * RAD;
  const cosZ = sin(phi) * sin(decl) + cos(phi) * cos(decl) * cos(H);
  const alt0 = 90 - DEG * Math.acos(Math.min(1, Math.max(-1, cosZ)));
  const az = norm360(DEG * atan2(sin(H), cos(H) * sin(phi) - tan(decl) * cos(phi)) + 180);
  return { alt: alt0 + refraction(alt0), altGeo: alt0, az, decl: decl * DEG, eqTime };
}
function refraction(h) { // Bennett/Saemundsson (độ)
  if (h > 85) return 0;
  const hh = Math.max(h, -1.5);
  return (1.02 / tan((hh + 10.3 / (hh + 5.11)) * RAD)) / 60;
}

// ───────── Mặt Trăng (kiểu SunCalc, Meeus rút gọn) ─────────
const E_OBL = 23.4397 * RAD;
const rightAscension = (l, b) => atan2(sin(l) * cos(E_OBL) - tan(b) * sin(E_OBL), cos(l));
const declination = (l, b) => asin(sin(b) * cos(E_OBL) + cos(b) * sin(E_OBL) * sin(l));
function sunCoords(d) {
  const M = RAD * (357.5291 + 0.98560028 * d);
  const C = RAD * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M));
  const L = M + C + RAD * 102.9372 + Math.PI;
  return { dec: declination(L, 0), ra: rightAscension(L, 0) };
}
function moonCoords(d) {
  const L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
  const l = L + RAD * 6.289 * sin(M), b = RAD * 5.128 * sin(F), dt = 385001 - 20905 * cos(M);
  return { ra: rightAscension(l, b), dec: declination(l, b), dist: dt };
}
export function moonPosition(ms, lat, lon) {
  const d = julianDay(ms) - 2451545.0;
  const c = moonCoords(d);
  const lw = -lon * RAD, phi = lat * RAD;
  const H = RAD * (280.16 + 360.9856235 * d) - lw - c.ra;
  let alt = asin(sin(phi) * sin(c.dec) + cos(phi) * cos(c.dec) * cos(H));
  const az = atan2(sin(H), cos(H) * sin(phi) - tan(c.dec) * cos(phi));
  alt -= asin(6378.14 / c.dist) * cos(alt); // thị sai: Mặt Trăng ở gần nên bị hạ thấp tới ~1°
  const altDeg = alt * DEG;
  return { alt: altDeg + refraction(altDeg), az: norm360(az * DEG + 180), dist: c.dist };
}
/** phase: 0 = trăng non, 0,25 = thượng huyền, 0,5 = trăng rằm, 0,75 = hạ huyền. fraction = tỷ lệ phần sáng. */
export function moonIllumination(ms) {
  const d = julianDay(ms) - 2451545.0;
  const s = sunCoords(d), m = moonCoords(d), sdist = 149598000;
  const phi = Math.acos(sin(s.dec) * sin(m.dec) + cos(s.dec) * cos(m.dec) * cos(s.ra - m.ra));
  const inc = atan2(sdist * sin(phi), m.dist - sdist * cos(phi));
  const angle = atan2(cos(s.dec) * sin(s.ra - m.ra), sin(s.dec) * cos(m.dec) - cos(s.dec) * sin(m.dec) * cos(s.ra - m.ra));
  return { fraction: (1 + cos(inc)) / 2, phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI };
}
export function moonPhaseName(phase) {
  const p = phase * 8;
  const names = ['Trăng non', 'Trăng lưỡi liềm đầu tháng', 'Trăng thượng huyền', 'Trăng khuyết tăng', 'Trăng rằm', 'Trăng khuyết giảm', 'Trăng hạ huyền', 'Trăng lưỡi liềm cuối tháng'];
  return names[Math.round(p) % 8];
}

/** Toàn cảnh bầu trời tại một thời điểm. */
export function skyAt(ms, lat, lon) {
  const sun = sunPosition(ms, lat, lon);
  const moon = moonPosition(ms, lat, lon);
  const ill = moonIllumination(ms);
  return { sun, moon: { ...moon, ...ill }, phaseName: moonPhaseName(ill.phase) };
}

/** Tìm các mốc mọc/lặn/hoàng hôn trong khoảng [fromMs, fromMs+24h) bằng dò + chia đôi. */
export function altitudeCrossings(fromMs, lat, lon, fn, threshold) {
  const step = 5 * 60000, out = [];
  let prev = fn(fromMs) - threshold, pt = fromMs;
  for (let t = fromMs + step; t <= fromMs + 86400000; t += step) {
    const cur = fn(t) - threshold;
    if ((prev < 0) !== (cur < 0)) {
      let a = pt, b = t, fa = prev;
      for (let i = 0; i < 24; i++) { const m = (a + b) / 2, fm = fn(m) - threshold; if ((fm < 0) === (fa < 0)) { a = m; fa = fm; } else b = m; }
      out.push({ at: Math.round((a + b) / 2), rising: cur > prev });
    }
    prev = cur; pt = t;
  }
  return out;
}
export function sunEvents(dayStartMs, lat, lon) {
  const f = (t) => sunPosition(t, lat, lon).altGeo;
  const rs = altitudeCrossings(dayStartMs, lat, lon, f, -0.833);
  const civ = altitudeCrossings(dayStartMs, lat, lon, f, -6);
  return {
    sunrise: rs.find((x) => x.rising)?.at ?? null, sunset: rs.find((x) => !x.rising)?.at ?? null,
    dawn: civ.find((x) => x.rising)?.at ?? null, dusk: civ.find((x) => !x.rising)?.at ?? null,
  };
}
export function moonEvents(dayStartMs, lat, lon) {
  const f = (t) => moonPosition(t, lat, lon).alt;
  const c = altitudeCrossings(dayStartMs, lat, lon, f, 0);
  return { moonrise: c.find((x) => x.rising)?.at ?? null, moonset: c.find((x) => !x.rising)?.at ?? null };
}

// ───────── Màu trời theo độ cao mặt trời ─────────
const KEYS = [ // alt, [đỉnh trời], [chân trời]
  [-18, [8, 12, 28], [20, 26, 54]],
  [-12, [16, 26, 58], [43, 47, 88]],
  [-6, [40, 52, 94], [122, 90, 126]],
  [-2, [74, 95, 140], [217, 138, 108]],
  [0.5, [106, 134, 168], [240, 168, 116]],
  [6, [134, 170, 196], [243, 201, 149]],
  [20, [156, 194, 214], [246, 226, 189]],
  [45, [143, 188, 212], [241, 230, 204]],
];
export function skyColors(sunAlt) {
  const a = Math.max(KEYS[0][0], Math.min(KEYS[KEYS.length - 1][0], sunAlt));
  let i = 0; while (i < KEYS.length - 2 && a > KEYS[i + 1][0]) i++;
  const [a0, t0, b0] = KEYS[i], [a1, t1, b1] = KEYS[i + 1];
  const k = (a - a0) / (a1 - a0);
  const mix = (p, q) => p.map((v, j) => Math.round(v + (q[j] - v) * k));
  return { top: mix(t0, t1), bottom: mix(b0, b1) };
}
/** 0 = ban ngày hoàn toàn, 1 = đêm hoàn toàn (dùng cho sao, độ sáng đèn lồng...). */
export const nightness = (sunAlt) => Math.max(0, Math.min(1, (2 - sunAlt) / 10));
export function dayPhaseName(sunAlt, rising) {
  if (sunAlt > 10) return 'Ban ngày';
  if (sunAlt > 0) return rising ? 'Bình minh' : 'Hoàng hôn';
  if (sunAlt > -6) return rising ? 'Rạng đông' : 'Chạng vạng';
  if (sunAlt > -12) return 'Nhá nhem';
  return 'Đêm';
}
