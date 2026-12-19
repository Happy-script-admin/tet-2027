import test from 'node:test';
import assert from 'node:assert/strict';
import { clampLuck, chanceWithLuck } from '../js/luck.js';

test('Lucky luôn được kẹp về khoảng -100..100 và mặc định 0', () => {
  assert.equal(clampLuck(undefined), 0);
  assert.equal(clampLuck('bad'), 0);
  assert.equal(clampLuck(150), 100);
  assert.equal(clampLuck(-150), -100);
  assert.equal(clampLuck(12.6), 13);
});

test('Lucky 0 giữ xác suất gốc; may mắn tăng và xui giảm xác suất có lợi', () => {
  const base = 0.2;
  assert.equal(chanceWithLuck(base, 0), base);
  assert.ok(chanceWithLuck(base, 100) > base);
  assert.ok(chanceWithLuck(base, -100) < base);
  assert.equal(chanceWithLuck(0, 100), 0);
  assert.equal(chanceWithLuck(1, -100), 1);
});
