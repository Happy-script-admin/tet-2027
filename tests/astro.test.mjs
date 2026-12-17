import test from 'node:test';
import assert from 'node:assert/strict';
import { sunPosition, moonIllumination, moonPosition, sunEvents, skyAt, skyColors, nightness } from '../js/astro.js';
import { solarToLunar, canChiYear, describeLunar } from '../js/lunar.js';

const HN = { lat: 21.0285, lon: 105.8542 };
const vnTime = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi);

test('âm lịch: mùng 1 Tết các năm đã biết', () => {
  assert.deepEqual(solarToLunar(6, 2, 2027), [1, 1, 2027, 0]);  // Đinh Mùi
  assert.deepEqual(solarToLunar(17, 2, 2026), [1, 1, 2026, 0]); // Bính Ngọ
  assert.deepEqual(solarToLunar(29, 1, 2025), [1, 1, 2025, 0]); // Ất Tỵ
  assert.deepEqual(solarToLunar(10, 2, 2024), [1, 1, 2024, 0]); // Giáp Thìn
  assert.deepEqual(solarToLunar(22, 1, 2023), [1, 1, 2023, 0]); // Quý Mão
});
test('âm lịch: Giao thừa 2027 và Can Chi', () => {
  assert.equal(canChiYear(2027), 'Đinh Mùi');
  assert.equal(describeLunar(5, 2, 2027).special, 'Giao thừa');
  assert.equal(describeLunar(6, 2, 2027).special, 'Mùng 1 Tết');
  assert.match(describeLunar(8, 2, 2027).text, /Mùng 3 tháng Giêng/);
  assert.equal(solarToLunar(16, 12, 2026)[1], 11); // hôm nay 16/12/2026 là tháng Mười một âm
});
test('mặt trời: giữa trưa vùng nhiệt đới & nửa đêm', () => {
  // Xuân phân 2027 ~ 20/03 20:25 UTC: tại vĩ độ φ, độ cao mặt trời giữa trưa ≈ 90-φ
  const noon = sunPosition(Date.UTC(2027, 2, 21, 5, 0), 21.0285, 105.8542); // ~12:00 giờ VN (trưa thật ≈ 12:16)
  assert.ok(Math.abs(noon.alt - (90 - 21.0285)) < 1.5, 'alt ' + noon.alt);
  assert.ok(noon.az > 150 && noon.az < 210, 'hướng Nam, az=' + noon.az);
  const midnight = sunPosition(vnTime(2027, 2, 6, 0, 0), HN.lat, HN.lon);
  assert.ok(midnight.alt < -40);
});
test('mặt trời: giờ mọc/lặn Hà Nội 06/02/2027 hợp lý (khoảng 06:40 / 17:40)', () => {
  const ev = sunEvents(vnTime(2027, 2, 6, 0, 0), HN.lat, HN.lon);
  const mins = (t) => Math.round((t - vnTime(2027, 2, 6, 0, 0)) / 60000);
  assert.ok(mins(ev.sunrise) > 6 * 60 + 25 && mins(ev.sunrise) < 6 * 60 + 55, 'sunrise ' + mins(ev.sunrise));
  assert.ok(mins(ev.sunset) > 17 * 60 + 30 && mins(ev.sunset) < 18 * 60, 'sunset ' + mins(ev.sunset));
});
test('mặt trời phụ thuộc vị trí: cùng lúc, nơi khác có độ cao khác', () => {
  const t = Date.UTC(2027, 1, 6, 5, 0);
  const hn = sunPosition(t, 21.03, 105.85).alt, sg = sunPosition(t, 10.78, 106.7).alt, ny = sunPosition(t, 40.7, -74).alt;
  assert.ok(Math.abs(hn - sg) > 3);
  assert.ok(ny < -20);
});
test('mặt trăng: trăng non đúng lúc nhật thực 06/02/2027 15:56 UTC, trăng rằm ~20/02', () => {
  assert.ok(moonIllumination(Date.UTC(2027, 1, 6, 15, 56)).fraction < 0.01, 'non');
  assert.ok(moonIllumination(Date.UTC(2027, 1, 20, 23, 22)).fraction > 0.99, 'rằm');
  const q = moonIllumination(Date.UTC(2027, 1, 14, 6, 0)); // khoảng thượng huyền
  assert.ok(q.fraction > 0.35 && q.fraction < 0.65 && q.phase > 0.2 && q.phase < 0.3, JSON.stringify(q));
});
test('mặt trăng: mọc ở phía Đông, lặn ở phía Tây, và chuyển động theo thời gian', () => {
  const full = Date.UTC(2027, 1, 20, 23, 22); // trăng rằm: mọc lúc hoàng hôn
  const rise = moonPosition(vnTime(2027, 2, 21, 18, 30), HN.lat, HN.lon);
  assert.ok(rise.alt > -5 && rise.alt < 25 && rise.az > 60 && rise.az < 120, JSON.stringify(rise));
  const a = moonPosition(vnTime(2027, 2, 21, 22, 0), HN.lat, HN.lon), b = moonPosition(vnTime(2027, 2, 21, 23, 0), HN.lat, HN.lon);
  assert.ok(Math.abs(a.az - b.az) > 3 || Math.abs(a.alt - b.alt) > 3);
  void full;
});
test('màu trời đổi theo độ cao mặt trời', () => {
  const day = skyColors(40), night = skyColors(-30);
  assert.ok(day.top[2] > night.top[2] + 100);
  assert.equal(nightness(30), 0); assert.equal(nightness(-20), 1);
  const s = skyAt(Date.UTC(2027, 1, 5, 13, 0), HN.lat, HN.lon); // Giao thừa 20:00
  assert.ok(s.sun.alt < -20 && s.moon.fraction < 0.1, 'Giao thừa: trời tối, trăng non');
});
