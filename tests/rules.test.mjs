// Kiểm thử Security Rules bằng trình mô phỏng targaryen (đúng bộ luật firebase/database.rules.json sẽ dán vào Console).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const targaryen = require('targaryen');

const rules = JSON.parse(readFileSync(process.env.RULES_FILE || new URL('../firebase/database.rules.json', import.meta.url), 'utf8'));
const NOW = 1_800_000_000_000; // mốc "bây giờ" của server trong test
const H = 3600_000;

const ADMIN = { uid: 'uAdmin' };
const AN = { uid: 'uAn' };       // thành viên m01
const BINH = { uid: 'uBinh' };   // thành viên m02
const OFF = { uid: 'uOff' };     // thành viên m03 đã bị khóa
const STRANGER = { uid: 'uStranger' }; // tự đăng ký Auth bằng apiKey công khai, KHÔNG có trong authMap

const game = (extra = {}) => ({
  title: 'Lật thẻ', openAt: NOW - H, closeAt: NOW + H, maxAttempts: 2, maxScore: 300,
  minMs: 5000, maxMs: 120000, enabled: true, ...extra,
});
const seed = () => ({
  admins: { uAdmin: true },
  authMap: { uAn: 'm01', uBinh: 'm02', uOff: 'm03' },
  adminOnly: { codes: { m01: 'LOC-AAAAA-BBBBB' } },
  members: {
    m01: { name: 'An', createdAt: 1 },
    m02: { name: 'Bình', createdAt: 1 },
    m03: { name: 'Off', createdAt: 1, disabled: true },
  },
  config: { event: { name: 'X', startAt: NOW, tz: 'Asia/Ho_Chi_Minh' }, games: { memory: game() } },
  state: { locked: false },
  wishes: { m02: { text: 'Chúc mừng năm mới', name: 'Bình', updatedAt: 1 } },
});

// targaryen lấy `now` theo TỪNG thao tác (mặc định là giờ thật) nên bọc lại để mọi thao tác dùng đúng mốc NOW.
const db = (data = seed(), now = NOW) => {
  const base = targaryen.database(rules, data, now);
  const wrap = (d) => ({
    as: (auth) => wrap(d.as(auth)),
    read: (p) => d.read(p, now),
    write: (p, v) => d.write(p, v, { now }),
    update: (p, v) => d.update(p, v, now),
  });
  return wrap(base);
};
const can = (r) => r.allowed;
const ok = (r, msg) => assert.ok(can(r), (msg || '') + '\n' + (r.info || ''));
const no = (r, msg) => assert.ok(!can(r), msg);

test('luật hợp lệ (đã nạp được vào trình mô phỏng)', () => { assert.ok(db()); });

test('khách chưa đăng nhập & người lạ tự đăng ký Auth: không đọc/ghi được gì', () => {
  for (const who of [null, STRANGER]) {
    const d = who ? db().as(who) : db().as(null);
    for (const p of ['/', '/members', '/wishes', '/memberAvatars', '/memberAvatarPhotos', '/config', '/attempts', '/adminOnly', '/authMap', '/state', '/presence', '/luck']) {
      no(d.read(p), `không được đọc ${p}`);
    }
    no(d.write('/wishes/m01', { text: 'hack hack', name: 'An', updatedAt: NOW }), 'ghi lời chúc');
    no(d.write('/members/m09', { name: 'Ma', createdAt: NOW }), 'tạo thành viên');
    no(d.write('/authMap/' + (who ? who.uid : 'x'), 'm01'), 'tự ánh xạ vào thành viên');
    no(d.write('/admins/' + (who ? who.uid : 'x'), true), 'tự phong admin');
  }
});

test('thành viên: đọc được dữ liệu chung, KHÔNG đọc được mã đăng nhập / activity / authMap', () => {
  const d = db().as(AN);
  ok(d.read('/members')); ok(d.read('/wishes')); ok(d.read('/config')); ok(d.read('/attempts')); ok(d.read('/state'));
  ok(d.read('/authMap/uAn'));
  no(d.read('/authMap'), 'không liệt kê authMap');
  no(d.read('/authMap/uBinh'), 'không đọc ánh xạ người khác');
  no(d.read('/adminOnly'), 'mã đăng nhập');
  no(d.read('/adminOnly/codes/m01'));
  no(d.read('/activity'));
  ok(d.read('/admins/uAn') ); // chỉ đọc được mục của chính mình
  no(d.read('/admins'));
});

test('Lucky: thành viên chỉ đọc được chỉ số của mình; chỉ Admin được sửa', () => {
  const d = seed(); d.luck = { m01: 25, m02: -25 };
  const an = db(d).as(AN);
  ok(an.read('/luck/m01'), 'đọc Lucky của mình');
  no(an.read('/luck/m02'), 'đọc Lucky người khác');
  no(an.read('/luck'), 'liệt kê Lucky toàn bộ');
  no(an.write('/luck/m01', 100), 'tự sửa Lucky');
  no(an.write('/luck/m02', -100), 'sửa Lucky người khác');
  ok(db(d).as(ADMIN).read('/luck'), 'Admin đọc toàn bộ');
  ok(db(d).as(ADMIN).write('/luck/m01', 100));
  ok(db(d).as(ADMIN).write('/luck/m02', -100));
  no(db(d).as(ADMIN).write('/luck/m01', 101), 'Lucky vượt 100');
  no(db(d).as(ADMIN).write('/luck/m01', -101), 'Lucky thấp hơn -100');
  no(db(d).as(ADMIN).write('/luck/m01', 20.5), 'Lucky phải là số nguyên');
  no(db(d).as(OFF).read('/luck/m03'), 'tài khoản bị khóa không đọc Lucky');
});

test('thành viên bị khóa mất toàn bộ quyền', () => {
  const d = db().as(OFF);
  no(d.read('/members')); no(d.read('/wishes'));
  no(d.write('/wishes/m03', { text: 'còn viết được?', name: 'Off', updatedAt: NOW }));
});

test('lời chúc: chỉ ghi của chính mình, đúng định dạng, updatedAt = server time', () => {
  const w = { text: 'Chúc cả nhà năm mới an khang', name: 'An', updatedAt: NOW };
  ok(db().as(AN).write('/wishes/m01', w));
  no(db().as(BINH).write('/wishes/m01', w), 'ghi hộ người khác');
  no(db().as(AN).write('/wishes/m01', { ...w, name: 'Người khác' }), 'giả tên');
  no(db().as(AN).write('/wishes/m01', { ...w, updatedAt: NOW - 5 }), 'updatedAt giả');
  no(db().as(AN).write('/wishes/m01', { ...w, text: 'ab' }), 'quá ngắn');
  no(db().as(AN).write('/wishes/m01', { ...w, text: 'x'.repeat(501) }), 'quá dài');
  no(db().as(AN).write('/wishes/m01', { ...w, extra: 1 }), 'trường lạ');
  no(db().as(AN).write('/wishes/m01', null), 'không tự xóa lời chúc');
  ok(db().as(ADMIN).write('/wishes/m01', null), 'admin xóa được');
});

test('ảnh lời chúc: Storage URL phải nằm trong thư mục uid của chính mình', () => {
  const base = { text: 'Chúc mừng năm mới 2027', name: 'An', updatedAt: NOW };
  const good = { kind: 'storage', path: 'wishes/uAn/a1.jpg', url: 'https://firebasestorage.googleapis.com/v0/b/x/o/wishes%2FuAn%2Fa1.jpg?alt=media&token=t', rev: 1 };
  ok(db().as(AN).write('/wishes/m01', { ...base, photo: good }));
  no(db().as(AN).write('/wishes/m01', { ...base, photo: { ...good, path: 'wishes/uBinh/a1.jpg' } }), 'path của người khác');
  no(db().as(AN).write('/wishes/m01', { ...base, photo: { ...good, url: 'https://evil.example/x.jpg' } }), 'URL ngoài Firebase');
  no(db().as(AN).write('/wishes/m01', { ...base, photo: { ...good, url: 'https://firebasestorage.googleapis.com/v0/b/x/o/wishes%2FuBinh%2Fz.jpg?alt=media' } }), 'URL ảnh của người khác');
  ok(db().as(AN).write('/wishes/m01', { ...base, photo: { kind: 'inline', rev: 2 } }));
});

test('avatar: chỉ chủ sở hữu thay đổi metadata/ảnh; cả nhóm đọc được avatar', () => {
  const inline = { kind: 'inline', rev: 123456 };
  const data = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
  const an = db().as(AN);
  ok(an.write('/memberAvatars/m01', inline));
  ok(an.write('/memberAvatarPhotos/m01/123456', data));
  ok(an.read('/memberAvatars'));
  ok(db().as(BINH).read('/memberAvatarPhotos/m01/123456'));
  no(db().as(BINH).write('/memberAvatars/m01', inline));
  no(db().as(BINH).write('/memberAvatarPhotos/m01/123456', data));
  no(an.write('/memberAvatars/m02', inline));
  no(an.write('/memberAvatarPhotos/m02/123456', data));
  const storage = { kind: 'storage', rev: 123457, path: 'avatars/uAn/a1.jpg', url: 'https://firebasestorage.googleapis.com/v0/b/x/o/avatars%2FuAn%2Fa1.jpg?alt=media&token=t' };
  ok(an.write('/memberAvatars/m01', storage));
  no(an.write('/memberAvatars/m01', { ...storage, path: 'avatars/uBinh/a1.jpg' }));
  no(an.write('/memberAvatars/m01', { ...storage, url: 'https://evil.example/avatar.jpg' }));
  no(db().as(STRANGER).read('/memberAvatars'));
  no(db().as(OFF).write('/memberAvatars/m03', inline));
  ok(an.write('/memberAvatars/m01', null));
  ok(db().as(ADMIN).write('/memberAvatars/m01', null), 'admin can remove avatar metadata when deleting member');
  ok(db().as(ADMIN).write('/memberAvatarPhotos/m01', null), 'admin can remove inline avatar data when deleting member');
});
test('ảnh nén inline: đúng định dạng/kích thước, chỉ chủ sở hữu ghi', () => {
  const img = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
  ok(db().as(AN).write('/wishPhotos/m01', img));
  no(db().as(BINH).write('/wishPhotos/m01', img));
  no(db().as(AN).write('/wishPhotos/m01', 'data:image/svg+xml;base64,AAAA'), 'SVG không được');
  no(db().as(AN).write('/wishPhotos/m01', 'data:image/jpeg;base64,' + 'A'.repeat(230000)), 'quá lớn');
  ok(db().as(BINH).read('/wishPhotos/m01'));
  no(db().as(STRANGER).read('/wishPhotos/m01'));
  no(db().as(null).read('/wishPhotos/m01'));
});

test('hồ sơ thành viên: chỉ sửa dấu vết đăng nhập của chính mình', () => {
  ok(db().as(AN).write('/members/m01/lastLoginAt', NOW));
  no(db().as(AN).write('/members/m01/lastLoginAt', NOW - 1000), 'giả giờ đăng nhập');
  ok(db().as(AN).write('/members/m01/loginCount', 1));
  no(db().as(AN).write('/members/m01/loginCount', 50), 'nhảy số lần đăng nhập');
  no(db().as(BINH).write('/members/m01/lastLoginAt', NOW), 'ghi hộ người khác');
  no(db().as(AN).write('/members/m01/name', 'Boss'), 'đổi tên');
  no(db().as(AN).write('/members/m01/disabled', false), 'tự mở khóa');
  no(db().as(AN).write('/members/m01', { name: 'An', createdAt: 1 }), 'ghi cả node');
  no(db().as(AN).write('/members/m09', { name: 'Ma', createdAt: NOW }), 'tạo thành viên');
  ok(db().as(ADMIN).write('/members/m09', { name: 'Ma', createdAt: NOW }), 'admin tạo thành viên');
  ok(db().as(ADMIN).write('/members/m02/disabled', true));
});

test('quản trị: chỉ uid có trong /admins; không ai tự phong admin hay sửa authMap', () => {
  ok(db().as(ADMIN).read('/adminOnly/codes/m01'));
  ok(db().as(ADMIN).read('/activity'));
  ok(db().as(ADMIN).write('/authMap/uNew', 'm09'));
  no(db().as(AN).write('/authMap/uNew', 'm01'));
  no(db().as(AN).write('/admins/uAn', true));
  no(db().as(ADMIN).write('/admins/uAn', true), 'cả admin cũng không sửa /admins từ client');
  no(db().as(AN).write('/config/event/startAt', NOW + 1));
  ok(db().as(ADMIN).write('/config/event/startAt', NOW + 1));
  no(db().as(AN).write('/state/locked', true));
  ok(db().as(ADMIN).write('/state/locked', true));
  no(db().as(AN).write('/final', { x: 1 }));
  ok(db().as(ADMIN).write('/final', { at: NOW, ranking: [] }));
});

test('cấu hình sự kiện/game: kiểm tra giá trị hợp lệ', () => {
  no(db().as(ADMIN).write('/config/games/memory/maxAttempts', 99), 'quá 5 lượt');
  no(db().as(ADMIN).write('/config/games/Bad-Id', game()), 'id sai định dạng');
  ok(db().as(ADMIN).write('/config/games/hunt', game()));
  no(db().as(ADMIN).write('/config/event/lat', 200));
  no(db().as(ADMIN).write('/config/whatever', 1), 'khóa lạ');
});

// ───────── Lượt chơi (chống gian lận) ─────────
const startRec = { startedAt: NOW };
test('lượt chơi: bắt đầu hợp lệ', () => {
  ok(db().as(AN).write('/attempts/memory/m01/a1', startRec));
});
test('lượt chơi: không thể bắt đầu cho người khác / người lạ / người bị khóa', () => {
  no(db().as(BINH).write('/attempts/memory/m01/a1', startRec));
  no(db().as(STRANGER).write('/attempts/memory/m01/a1', startRec));
  no(db().as(OFF).write('/attempts/memory/m03/a1', startRec));
  no(db().as(null).write('/attempts/memory/m01/a1', startRec));
});
test('lượt chơi: không nhét điểm ngay lúc bắt đầu, không giả startedAt', () => {
  no(db().as(AN).write('/attempts/memory/m01/a1', { startedAt: NOW, score: 300 }));
  no(db().as(AN).write('/attempts/memory/m01/a1', { startedAt: NOW - 600000 }), 'lùi giờ để qua minMs');
  no(db().as(AN).write('/attempts/memory/m01/a1', { startedAt: NOW, finishedAt: NOW }));
});
test('lượt chơi: ngoài khung giờ / game tắt / sự kiện khóa thì không chơi được', () => {
  const d1 = seed(); d1.config.games.memory.openAt = NOW + H;
  no(db(d1).as(AN).write('/attempts/memory/m01/a1', startRec), 'chưa mở');
  const d2 = seed(); d2.config.games.memory.closeAt = NOW - 1;
  no(db(d2).as(AN).write('/attempts/memory/m01/a1', startRec), 'đã đóng');
  const d3 = seed(); d3.config.games.memory.enabled = false;
  no(db(d3).as(AN).write('/attempts/memory/m01/a1', startRec), 'tắt');
  const d4 = seed(); d4.state.locked = true;
  no(db(d4).as(AN).write('/attempts/memory/m01/a1', startRec), 'đã khóa');
  no(db().as(AN).write('/attempts/khongco/m01/a1', startRec), 'game không tồn tại');
});
test('lượt chơi: phải đi đúng thứ tự và không vượt maxAttempts', () => {
  no(db().as(AN).write('/attempts/memory/m01/a2', startRec), 'bỏ qua a1');
  const d = seed(); d.attempts = { memory: { m01: { a1: { startedAt: NOW - 20000, finishedAt: NOW - 10000, score: 100 } } } };
  ok(db(d).as(AN).write('/attempts/memory/m01/a2', startRec), 'a2 sau a1');
  no(db(d).as(AN).write('/attempts/memory/m01/a3', startRec), 'a3 khi chỉ cho 2 lượt');
  no(db(d).as(AN).write('/attempts/memory/m01/a1', startRec), 'ghi đè a1');
  const d2 = seed(); d2.attempts = { memory: { m01: { a1: { startedAt: NOW - 3000 } } } };
  ok(db(d2).as(AN).write('/attempts/memory/m01/a2', startRec), 'lượt bỏ dở vẫn bị tính là đã dùng');
});
const running = (ago, extra = {}) => { const d = seed(); d.attempts = { memory: { m01: { a1: { startedAt: NOW - ago, ...extra } } } }; return d; };
test('lượt chơi: kết thúc hợp lệ', () => {
  ok(db(running(30000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 250, detail: 'ok' }));
});
test('lượt chơi: gian lận điểm/thời gian bị chặn', () => {
  no(db(running(30000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 301 }), 'vượt maxScore');
  no(db(running(30000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: -5 }), 'điểm âm');
  no(db(running(30000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 10.5 }), 'điểm lẻ');
  no(db(running(1000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 250 }), 'nhanh hơn minMs');
  no(db(running(500000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 250 }), 'quá maxMs');
  no(db(running(30000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW - 100000, score: 250 }), 'finishedAt giả');
  no(db(running(30000)).as(AN).update('/attempts/memory/m01/a1', { startedAt: NOW - 90000, finishedAt: NOW, score: 250 }), 'đổi startedAt');
  no(db(running(30000)).as(BINH).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 250 }), 'nộp điểm hộ');
  no(db(running(30000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 250, voided: true }), 'tự gắn voided');
  no(db(running(30000)).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 250, evil: 1 }), 'trường lạ');
});
test('lượt chơi: đã có điểm thì khóa chết (không nộp lại / sửa điểm / xóa để chơi lại)', () => {
  const d = running(60000, { finishedAt: NOW - 30000, score: 100 });
  no(db(d).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 300 }), 'sửa điểm');
  no(db(d).as(AN).write('/attempts/memory/m01/a1', null), 'xóa lượt');
  no(db(d).as(AN).write('/attempts/memory/m01/a1/score', 300));
});
test('lượt chơi: admin hủy (voided) hoặc xóa để cấp lại lượt', () => {
  const d = running(60000, { finishedAt: NOW - 30000, score: 100 });
  ok(db(d).as(ADMIN).write('/attempts/memory/m01/a1/voided', true));
  ok(db(d).as(ADMIN).write('/attempts/memory/m01/a1', null));
});
test('khi sự kiện đã khóa: không ghi điểm, không sửa lời chúc', () => {
  const d = running(30000); d.state.locked = true;
  no(db(d).as(AN).update('/attempts/memory/m01/a1', { finishedAt: NOW, score: 250 }));
  no(db(d).as(AN).write('/wishes/m01', { text: 'Sửa sau khi khóa', name: 'An', updatedAt: NOW }));
});

test('presence & activity', () => {
  ok(db().as(AN).write('/presence/m01', { online: true, lastSeen: NOW }));
  no(db().as(AN).write('/presence/m02', { online: true, lastSeen: NOW }));
  no(db().as(AN).write('/presence/m01', { online: true, lastSeen: NOW - 9 }));
  { const d = seed(); d.presence = { m02: { online: true, lastSeen: NOW - 5 } }; ok(db(d).as(ADMIN).write('/presence/m02', null), 'admin xóa được presence khi xóa thành viên'); no(db(d).as(AN).write('/presence/m02', null), 'thành viên không xóa presence người khác'); }
  ok(db().as(AN).write('/activity/p1', { mid: 'm01', type: 'login', at: NOW }));
  no(db().as(AN).write('/activity/p1', { mid: 'm02', type: 'login', at: NOW }), 'giả danh trong nhật ký');
  no(db().as(AN).write('/activity/p1', { mid: 'm01', type: 'hack', at: NOW }), 'loại lạ');
  no(db().as(STRANGER).write('/activity/p1', { mid: 'm01', type: 'login', at: NOW }));
  const d = seed(); d.activity = { p1: { mid: 'm01', type: 'login', at: 5 } };
  no(db(d).as(AN).write('/activity/p1', null), 'xóa vết');
  no(db(d).as(AN).write('/activity/p1', { mid: 'm01', type: 'login', at: NOW }), 'sửa vết');
});

test('kiểm duyệt: chỉ admin ẩn lời chúc', () => {
  ok(db().as(ADMIN).write('/moderation/hidden/m02', true));
  no(db().as(AN).write('/moderation/hidden/m02', true));
  ok(db().as(AN).read('/moderation'));
});
