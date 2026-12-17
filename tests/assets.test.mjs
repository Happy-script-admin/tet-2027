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
