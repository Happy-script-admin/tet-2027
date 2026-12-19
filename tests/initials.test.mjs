import test from 'node:test';
import assert from 'node:assert/strict';
import { initials } from '../js/util.js';

test('avatar initials preserve emoji grapheme clusters', () => {
  assert.equal(initials('🍐Thủy Tiên'), '🍐T');
  assert.equal(initials('👨‍👩‍👧‍👦 Minh Anh'), '👨‍👩‍👧‍👦A');
  assert.equal(initials('Thủy Tiên'), 'TT');
  assert.equal(initials('Thủy'), 'TH');
  assert.equal(initials(''), '?');
});
