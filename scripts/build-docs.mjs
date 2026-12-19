// Ghép Rules hiện hành vào docs/FIREBASE_SETUP.md và bảng tài nguyên vào assets/img/README.md.
// Chạy: node scripts/build-docs.mjs  (tests/docs.test.mjs kiểm tra tài liệu không lệch so với Rules thật)
import { readFileSync, writeFileSync } from 'node:fs';
import { ASSETS } from '../js/assets.js';
const rtdb = readFileSync('firebase/database.rules.json', 'utf8').trim();
const stor = readFileSync('firebase/storage.rules', 'utf8').trim();
let doc = readFileSync('docs/FIREBASE_SETUP.src.md', 'utf8');
doc = doc.replace('{{RTDB_RULES}}', rtdb).replace('{{STORAGE_RULES}}', stor);
writeFileSync('docs/FIREBASE_SETUP.md', doc);
const groups = {};
for (const [k, a] of Object.entries(ASSETS)) (groups[a.group] ||= []).push([k, a]);
let md = readFileSync('assets/img/README.src.md', 'utf8') + '\n';
for (const [g, items] of Object.entries(groups)) {
  md += `### ${g}\n\n| Khóa | Tệp | Là gì | Gợi ý kích thước |\n|---|---|---|---|\n`;
  for (const [k, a] of items) md += `| \`${k}\` | \`${a.path || '(chưa có – tùy chọn)'}\` | ${a.label} | ${a.hint || ''} |\n`;
  md += '\n';
}
writeFileSync('assets/img/README.md', md);
console.log('Đã ghi docs/FIREBASE_SETUP.md và assets/img/README.md');
