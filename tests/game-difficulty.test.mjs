import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../js/config.js';
import envelope, { deal, VALUES, BOMB_COUNT, BOOM, MAX_PICKS, MAX_SCORE as ENVELOPE_MAX, settle } from '../js/games/envelope.js';
import memory, { applyPairLuck } from '../js/games/memory.js';
import guess, { pick as pickPuzzles } from '../js/games/guess.js';
import hunt, { COUNT as HUNT_COUNT, MAX_SCORE as HUNT_MAX, DURATION, ASPECT, place, scoreOf as huntScore, tapRadius } from '../js/games/hunt.js';
import catchGame, { bag, KINDS, WAVE_COUNTS, FALL_SPEEDUP, fallDuration, waveCounts } from '../js/games/catch.js';

test('Bóc phong bao: 16 thẻ gồm 14 bao lộc và đúng 2 pháo', () => {
  assert.equal(BOMB_COUNT, 2);
  assert.equal(MAX_PICKS, 16);
  for (const seed of ['t1', 'alpha', 'beta', 'difficulty-check']) {
    const layout = deal(seed);
    assert.equal(layout.length, 16);
    assert.equal(layout.filter((value) => value === BOOM).length, 2);
    assert.equal(layout.filter((value) => value !== BOOM).length, 14);
    assert.deepEqual([...layout.filter((value) => value !== BOOM)].sort((a, b) => a - b), [...VALUES].sort((a, b) => a - b));
  }
  assert.equal(ENVELOPE_MAX, 570);
  assert.equal(envelope.maxScore, 570);
  assert.equal(DEFAULTS.games.envelope.maxScore, 570);
});

test('Bóc phong bao: mở đủ 14 bao không trúng pháo nhận trọn 570 điểm', () => {
  const layout = deal('full-safe-run');
  const safePicks = layout.map((value, index) => value === BOOM ? -1 : index).filter((index) => index >= 0);
  const result = settle(layout, safePicks);
  assert.deepEqual(result, { pot: 570, opened: 14, boom: false });
});

test('Bóc phong bao: trúng pháo vẫn giảm một nửa lộc và kết thúc', () => {
  const result = settle([60, BOOM, 20, BOOM], [0, 1, 2]);
  assert.deepEqual(result, { pot: 30, opened: 2, boom: true });
});

test('Tìm lộc ẩn: luôn tạo đủ 12 vị trí hợp lệ và đạt tối đa 600 điểm', () => {
  assert.equal(HUNT_COUNT, 12);
  assert.equal(HUNT_MAX, 600);
  assert.equal(hunt.maxScore, 600);
  assert.equal(DEFAULTS.games.hunt.maxScore, 600);
  for (let i = 0; i < 40; i++) {
    const spots = place('hunt-seed-' + i);
    assert.equal(spots.length, 12, 'thiếu vị trí ở seed ' + i);
    for (const p of spots) {
      assert.ok(p.x >= 0.08 && p.x <= 0.92);
      assert.ok(p.y >= 0.11 && p.y <= 0.91);
    }
    for (let a = 0; a < spots.length; a++) for (let b = a + 1; b < spots.length; b++) {
      assert.ok(Math.hypot(spots[a].x - spots[b].x, (spots[a].y - spots[b].y) * ASPECT) >= 0.09);
    }
  }
  assert.equal(huntScore({ found: Array(12).fill(DURATION), wrong: 0, radar: 0 }), 600);
});

test('Hứng lộc: pháo tăng đều theo 4 chặng, tổng số vật phẩm không đổi', () => {
  const plan = bag('catch-difficulty-seed');
  assert.equal(plan.length, 75);
  const totals = Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, 0]));
  for (const p of plan) totals[p.kind]++;
  for (const [kind, config] of Object.entries(KINDS)) assert.equal(totals[kind], config.n);
  const crackersByWave = [];
  let offset = 0;
  for (const wave of WAVE_COUNTS) {
    const size = Object.values(wave).reduce((sum, n) => sum + n, 0);
    const items = plan.slice(offset, offset + size);
    crackersByWave.push(items.filter((p) => p.kind === 'cracker').length);
    offset += size;
  }
  assert.deepEqual(crackersByWave, [3, 4, 6, 7]);
  assert.ok(crackersByWave.every((n, i) => i === 0 || n > crackersByWave[i - 1]));
  assert.equal(offset, 75);
  assert.equal(catchGame.maxScore, DEFAULTS.games.catch.maxScore);
});

test('Lucky Hứng lộc: +100% không có pháo, -100% toàn pháo, giữ nguyên 75 vật phẩm', () => {
  const lucky = waveCounts(100);
  const unlucky = waveCounts(-100);
  assert.ok(lucky.every((wave) => wave.cracker === 0));
  assert.ok(unlucky.every((wave) => wave.cracker === Object.values(wave).reduce((sum, n) => sum + n, 0)));
  assert.equal(bag('all-lucky', 100).length, 75);
  assert.ok(bag('all-lucky', 100).every((item) => item.kind !== 'cracker'));
  assert.ok(bag('all-unlucky', -100).every((item) => item.kind === 'cracker'));
});


test('Lucky Bóc phong bao: +100% an toàn trong 14 lượt mở đầu; -100% ưu tiên pháo ngay từ đầu', () => {
  let safeRuns = 0; let unluckyRuns = 0;
  for (let i = 0; i < 200; i++) {
    const luckyDraw = deal('lucky-safe-' + i, 100);
    const unluckyDraw = deal('lucky-bomb-' + i, -100);
    if (luckyDraw.slice(0, 14).every((value) => value !== BOOM)) safeRuns++;
    if (unluckyDraw.slice(0, 2).every((value) => value === BOOM)) unluckyRuns++;
  }
  assert.ok(safeRuns >= 198, `+100% mở 14 lượt đầu an toàn chỉ đạt ${safeRuns}/200 lần`);
  assert.ok(unluckyRuns >= 198, `-100% gặp pháo trong 2 lượt đầu chỉ đạt ${unluckyRuns}/200 lần`);
});

test('Lucky Lật thẻ: điều chỉnh sau khi người chơi đã chọn thẻ thứ hai', () => {
  const positive = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8];
  const good = applyPairLuck(positive, 0, 2, [1, ...Array.from({ length: 13 }, (_, i) => i + 3)], 100, () => 0.5);
  assert.equal(good.match, true);
  assert.equal(positive[0], positive[2]);

  const negative = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8];
  const bad = applyPairLuck(negative, 0, 1, Array.from({ length: 14 }, (_, i) => i + 2), -100, () => 0.5);
  assert.equal(bad.match, false);
  assert.notEqual(negative[0], negative[1]);

  const neutral = [1, 1, 2, 2];
  const unchanged = applyPairLuck(neutral, 0, 2, [1, 3], 0, () => 0.5);
  assert.equal(unchanged.match, false);
  assert.deepEqual(neutral, [1, 1, 2, 2]);
  assert.equal(memory.maxScore, DEFAULTS.games.memory.maxScore);
});

test('Lucky Đuổi hình bắt chữ: +100% ưu tiên câu dễ, -100% ưu tiên câu khó', () => {
  let easyTotal = 0; let hardTotal = 0; let easyCount = 0; let hardCount = 0;
  for (let i = 0; i < 40; i++) {
    for (const p of pickPuzzles('lucky-easy-' + i, undefined, 100)) { easyTotal += p.difficulty; easyCount++; }
    for (const p of pickPuzzles('lucky-hard-' + i, undefined, -100)) { hardTotal += p.difficulty; hardCount++; }
  }
  assert.ok(easyTotal / easyCount < hardTotal / hardCount);
  assert.equal(guess.maxScore, DEFAULTS.games.guess.maxScore);
});

test('Lucky Tìm lộc ẩn: tăng/giảm bán kính chạm và vẫn giữ điểm gốc', () => {
  const base = 40;
  assert.equal(tapRadius(base, 0), base);
  assert.ok(tapRadius(base, 100) > base);
  assert.ok(tapRadius(base, -100) < base);
});

test('Hứng lộc: tốc độ rơi tăng nhẹ và bị giới hạn ở mức 10%', () => {
  assert.equal(FALL_SPEEDUP, 0.10);
  assert.equal(fallDuration(2500, 0), 2500);
  assert.equal(fallDuration(2500, 0.5), 2375);
  assert.equal(fallDuration(2500, 1), 2250);
  assert.equal(fallDuration(2500, 2), 2250);
});
