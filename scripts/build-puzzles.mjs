// Sinh data/puzzles.js từ data/puzzles.source.json. Chạy: node scripts/build-puzzles.mjs
// Đáp án chỉ tồn tại ở dạng băm SHA-256 của  GUESS_SALT + normalizeVN(đáp án)  (cùng hàm chuẩn hóa với trò chơi).
// puzzles.source.json chứa đáp án thô: KHÔNG triển khai tệp này (xem .gitignore/ghi chú) nếu muốn giữ bí mật.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { normalizeVN } from '../js/util.js';

export const GUESS_SALT = 'hlx-guess-v1:';
export const sha256hex = (s) => createHash('sha256').update(s, 'utf8').digest('hex');
export const hashAnswer = (s) => sha256hex(GUESS_SALT + normalizeVN(s));

/** Dựng danh sách câu đố công khai (không đáp án thô) từ nguồn. */
export function buildPuzzles(source) {
  return source.map((p) => {
    const [main, ...rest] = p.answers;
    const words = normalizeVN(main).split(' ');
    const rawWords = String(main).trim().split(/\s+/);
    const mask = rawWords.map((w, i) => w[0].toLocaleUpperCase('vi') + '·'.repeat(Math.max(0, words[i].length - 1))).join(' ');
    const all = new Set();
    for (const a of p.answers) { all.add(hashAnswer(a)); all.add(sha256hex(GUESS_SALT + normalizeVN(a).replace(/ /g, ''))); }
    const answerHash = hashAnswer(main);
    all.delete(answerHash);
    const out = { id: p.id, clue: p.clue ?? null };
    if (p.imageKey) out.imageKey = p.imageKey;
    out.difficulty = Math.max(1, Math.min(5, Math.round(Number(p.difficulty) || 3)));
    out.hint = `${words.length} từ`;
    out.mask = mask;
    out.answerHash = answerHash;
    out.altHashes = [...all].sort();
    return out;
  });
}

export function render(puzzles) {
  return `// FILE SINH TỰ ĐỘNG bởi scripts/build-puzzles.mjs – KHÔNG sửa tay (sửa data/puzzles.source.json rồi chạy lại).
// Đáp án chỉ lưu dạng băm SHA-256 (salt 'hlx-guess-v1:' + normalizeVN(đáp án)).
// clue: chuỗi biểu tượng (null nếu chỉ dùng ảnh); imageKey: khóa ảnh tùy chọn; difficulty: độ khó 1–5;
// hint: số từ (hiện sẵn); mask: chữ cái đầu + số chữ (hiện khi dùng gợi ý, −10 điểm); altHashes: các đáp án chấp nhận khác.
export const PUZZLES = ${JSON.stringify(puzzles, null, 2)};
export default PUZZLES;
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const src = JSON.parse(readFileSync(join(root, 'data/puzzles.source.json'), 'utf8'));
  const puzzles = buildPuzzles(src);
  writeFileSync(join(root, 'data/puzzles.js'), render(puzzles));
  console.log(`Đã ghi data/puzzles.js (${puzzles.length} câu).`);
}
