import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ASSETS, asset } from '../js/assets.js';

test('danh mục tài nguyên: mọi tệp mặc định có thật trong repo (trừ khóa tùy chọn)', () => {
  assert.ok(Object.keys(ASSETS).length >= 30, 'ASSETS bị rỗng/thiếu');
  const missing = Object.entries(ASSETS).filter(([, a]) => a.path && !existsSync(new URL('../' + a.path, import.meta.url))).map(([k]) => k);
  assert.deepEqual(missing, [], 'thiếu tệp: ' + missing.join(', '));
  assert.equal(asset('khong_ton_tai'), '');
});

test('Tìm lộc ẩn dùng đúng hai ảnh PNG đã thay và Admin có thể liệt kê theo cùng nhóm', () => {
  assert.equal(ASSETS.hunt_bg.path, 'assets/img/game/hunt-bg.png');
  assert.equal(ASSETS.hunt_item.path, 'assets/img/game/hunt-item.png');
  assert.equal(ASSETS.hunt_bg.group, 'Tìm lộc ẩn');
  assert.equal(ASSETS.hunt_item.group, 'Tìm lộc ẩn');
  assert.ok(ASSETS.hunt_bg.version, 'PNG nền cần phiên bản cache');
  assert.ok(ASSETS.hunt_item.version, 'PNG phong bao cần phiên bản cache');
});
