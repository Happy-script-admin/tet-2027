import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Hướng dẫn Firebase chứa đúng Rules hiện hành (một khối copy-paste)', () => {
  const doc = readFileSync('docs/FIREBASE_SETUP.md', 'utf8');
  const rtdb = readFileSync('firebase/database.rules.json', 'utf8').trim();
  const stor = readFileSync('firebase/storage.rules', 'utf8').trim();
  assert.ok(doc.includes('```json\n' + rtdb + '\n```'), 'Rules RTDB trong tài liệu lệch với firebase/database.rules.json: chạy node scripts/build-docs.mjs');
  assert.ok(doc.includes('```\n' + stor + '\n```'), 'Rules Storage trong tài liệu lệch với firebase/storage.rules');
  JSON.parse(rtdb);
});

test('Rules không có quyền đọc/ghi mở', () => {
  const rules = JSON.parse(readFileSync('firebase/database.rules.json', 'utf8')).rules;
  assert.notEqual(rules['.read'], true); assert.notEqual(rules['.write'], true);
  const walk = (n, path) => { for (const [k, v] of Object.entries(n)) { if ((k === '.read' || k === '.write') && (v === true || v === 'true')) assert.fail('quyền mở tại ' + path); if (v && typeof v === 'object') walk(v, path + '/' + k); } };
  walk(rules, '');
});
