// Kiểm tra "bộ test có bắt được lỗi không": cố ý làm yếu Rules theo nhiều cách, mỗi bản yếu PHẢI làm tests/rules.test.mjs thất bại.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const src = JSON.parse(readFileSync('firebase/database.rules.json', 'utf8'));
const clone = () => JSON.parse(JSON.stringify(src));
const OPEN = 'auth != null';
const muts = {
  'bỏ trần điểm theo maxScore': (r) => { const n = r.rules.attempts.$gameId.$mid.$aid.score; n['.validate'] = n['.validate'].replace(/ && newData\.val\(\) <= root\.child\('config'\)[^&]*$/, ''); },
  'cho điểm số thập phân': (r) => { const n = r.rules.attempts.$gameId.$mid.$aid.score; n['.validate'] = n['.validate'].replace(' && newData.val() % 1 === 0', ''); },
  'cho tự đặt startedAt': (r) => { const n = r.rules.attempts.$gameId.$mid.$aid.startedAt; n['.validate'] = 'newData.isNumber()'; },
  'cho tự đặt finishedAt': (r) => { const n = r.rules.attempts.$gameId.$mid.$aid.finishedAt; n['.validate'] = 'newData.isNumber()'; },
  'bỏ chặn khóa sự kiện ở lượt chơi': (r) => { const n = r.rules.attempts.$gameId.$mid.$aid; n['.write'] = n['.write'].split("root.child('state').child('locked').val() !== true && ").join(''); },
  'ai đăng nhập cũng sửa lời chúc': (r) => { r.rules.wishes.$mid['.write'] = OPEN; },
  'ai đăng nhập cũng đọc mã': (r) => { r.rules.adminOnly['.read'] = OPEN; },
  'ai đăng nhập cũng tự phong admin': (r) => { r.rules.admins['.write'] = OPEN; },
  'ai đăng nhập cũng sửa config': (r) => { r.rules.config['.write'] = OPEN; },
  'ai đăng nhập cũng ghi authMap': (r) => { r.rules.authMap['.write'] = OPEN; },
  'ai đăng nhập cũng ghi bản chốt': (r) => { r.rules.final['.write'] = OPEN; },
  'khách chưa đăng nhập đọc được thành viên': (r) => { r.rules.members['.read'] = true; },
  'người lạ (không có authMap) đọc được lời chúc': (r) => { r.rules.wishes['.read'] = OPEN; },
  'ghi presence của người khác': (r) => { r.rules.presence.$mid['.write'] = OPEN; },
  'hủy lượt (voided) không cần admin': (r) => { r.rules.attempts.$gameId.$mid.$aid.voided['.validate'] = 'newData.isBoolean()'; },
};
let miss = 0; const dir = mkdtempSync(join(tmpdir(), 'mut-'));
for (const [name, f] of Object.entries(muts)) {
  const r = clone(); try { f(r); } catch (e) { console.log('? không áp dụng được:', name, e.message); miss++; continue; }
  if (JSON.stringify(r) === JSON.stringify(src)) { console.log('? đột biến không đổi gì:', name); miss++; continue; }
  const file = join(dir, 'r.json'); writeFileSync(file, JSON.stringify(r));
  const t = spawnSync('node', ['--test', 'tests/rules.test.mjs'], { env: { ...process.env, RULES_FILE: file }, encoding: 'utf8' });
  const caught = t.status !== 0; if (!caught) miss++;
  console.log(caught ? '✓ bắt được:' : '✗ BỎ SÓT:', name);
}
console.log(miss ? `\n${miss} đột biến không bị test bắt` : '\nTất cả đột biến đều bị test bắt.'); process.exit(miss ? 1 : 0);
