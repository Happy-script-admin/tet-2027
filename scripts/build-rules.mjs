// Sinh firebase/database.rules.json từ các điều kiện dùng chung (RTDB Rules không có hàm/biến dùng lại).
// Chạy lại: node scripts/build-rules.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// ───────── Khối điều kiện dùng chung ─────────
const ADMIN = "(auth != null && root.child('admins').child(auth.uid).val() === true)";
const MID = "root.child('authMap').child(auth.uid).val()";
// Thành viên hợp lệ = tài khoản Auth đã được Admin ánh xạ tới một mã thành viên và chưa bị khóa.
// (Không chỉ "auth != null": ai cũng có thể tự đăng ký Auth bằng apiKey công khai, nhưng sẽ không có trong authMap.)
const MEMBER = `(auth != null && root.child('authMap').child(auth.uid).exists() && root.child('members').child(${MID}).child('disabled').val() !== true)`;
const ME = (v) => `(auth != null && ${MID} === ${v})`;
const READER = `${MEMBER} || ${ADMIN}`;
const OPEN = "root.child('state').child('locked').val() !== true";
const str = (min, max) => `newData.isString() && newData.val().length >= ${min} && newData.val().length <= ${max}`;
const num = (min, max) => `newData.isNumber() && newData.val() >= ${min} && newData.val() <= ${max}`;
const int = (min, max) => `${num(min, max)} && newData.val() % 1 === 0`;

// Cấu hình trò chơi hiện hành trong attempts/$gameId/...
const G = "root.child('config').child('games').child($gameId)";
const WINDOW = `${G}.child('enabled').val() === true && now >= ${G}.child('openAt').val() && now <= ${G}.child('closeAt').val()`;
// a1..a5: lượt n chỉ được mở khi lượt n-1 ĐÃ ĐƯỢC BẮT ĐẦU (lượt bỏ dở vẫn bị tính là đã dùng) và n <= maxAttempts.
const P = 'data.parent()';
const MAXA = `${G}.child('maxAttempts').val()`;
const SEQ = `($aid === 'a1' || ($aid === 'a2' && ${P}.child('a1').exists() && ${MAXA} >= 2) || ($aid === 'a3' && ${P}.child('a2').exists() && ${MAXA} >= 3) || ($aid === 'a4' && ${P}.child('a3').exists() && ${MAXA} >= 4) || ($aid === 'a5' && ${P}.child('a4').exists() && ${MAXA} >= 5))`;

const START = `!data.exists() && newData.exists() && ${ME('$mid')} && ${MEMBER} && ${OPEN} && ${WINDOW} && ${SEQ} && !newData.child('score').exists() && !newData.child('finishedAt').exists() && !newData.child('voided').exists()`;
const FINISH = `data.exists() && newData.exists() && ${ME('$mid')} && ${MEMBER} && ${OPEN} && !data.child('score').exists() && !data.child('voided').exists() && newData.child('score').exists() && now - data.child('startedAt').val() >= ${G}.child('minMs').val() && now - data.child('startedAt').val() <= ${G}.child('maxMs').val() + 5000`;

const rules = {
  rules: {
    '.read': false,
    '.write': false,

    // Danh sách quản trị: CHỈ sửa thủ công trong Firebase Console. Không client nào ghi được.
    admins: {
      $uid: { '.read': "auth != null && auth.uid === $uid" },
    },

    // Bản đồ uid Firebase Auth -> mã thành viên. Chỉ Admin ghi.
    authMap: {
      '.read': ADMIN,
      '.write': ADMIN,
      $authUid: {
        '.read': "auth != null && auth.uid === $authUid",
        '.validate': "newData.isString() && newData.val().matches(/^[a-z0-9]{2,16}$/)",
      },
    },

    // Mã đăng nhập gốc (để Admin xem lại/in lại). Không thành viên nào đọc được.
    adminOnly: {
      '.read': ADMIN,
      '.write': ADMIN,
    },

    members: {
      '.read': READER,
      '.write': ADMIN,
      $mid: {
        '.validate': "$mid.matches(/^[a-z0-9]{2,16}$/) && newData.hasChildren(['name', 'createdAt'])",
        name: { '.validate': str(1, 40) },
        createdAt: { '.validate': 'newData.isNumber()' },
        // Thành viên CHỈ được ghi hai trường dấu vết đăng nhập của chính mình; mọi trường khác chỉ Admin.
        lastLoginAt: {
          '.write': `${ME('$mid')} && ${MEMBER} && data.parent().exists()`,
          '.validate': 'newData.isNumber() && newData.val() === now',
        },
        loginCount: {
          '.write': `${ME('$mid')} && ${MEMBER} && data.parent().exists()`,
          '.validate': "newData.isNumber() && newData.val() >= 1 && newData.val() === (data.exists() ? data.val() + 1 : 1)",
        },
        disabled: { '.validate': 'newData.isBoolean()' },
        note: { '.validate': str(0, 200) },
        $other: { '.validate': false },
      },
    },

    // Lucky: Admin đọc toàn bộ; thành viên chỉ đọc chỉ số của chính mình; chỉ Admin được ghi.
    luck: {
      '.read': ADMIN,
      '.write': ADMIN,
      $mid: {
        '.read': `${ME('$mid')} && ${MEMBER}`,
        '.validate': int(-100, 100),
      },
    },

    config: {
      '.read': READER,
      '.write': ADMIN,
      event: {
        name: { '.validate': str(1, 80) },
        startAt: { '.validate': 'newData.isNumber()' },
        endAt: { '.validate': 'newData.isNumber()' },
        tz: { '.validate': str(3, 60) },
        lat: { '.validate': num(-90, 90) },
        lon: { '.validate': num(-180, 180) },
        place: { '.validate': str(0, 80) },
        budget: { '.validate': num(0, 1000000000) },
        $other: { '.validate': false },
      },
      games: {
        $gameId: {
          '.validate': "newData.hasChildren(['title', 'openAt', 'closeAt', 'maxAttempts', 'maxScore', 'minMs', 'maxMs', 'enabled']) && $gameId.matches(/^[a-z][a-z0-9_]{1,23}$/)",
          title: { '.validate': str(1, 60) },
          desc: { '.validate': str(0, 300) },
          order: { '.validate': 'newData.isNumber()' },
          openAt: { '.validate': 'newData.isNumber()' },
          closeAt: { '.validate': 'newData.isNumber()' },
          maxAttempts: { '.validate': int(1, 5) },
          maxScore: { '.validate': int(1, 5000) },
          minMs: { '.validate': int(0, 3600000) },
          maxMs: { '.validate': int(1000, 3600000) },
          enabled: { '.validate': 'newData.isBoolean()' },
          $other: { '.validate': false },
        },
      },
      prizes: {
        $i: {
          '.validate': "newData.hasChildren(['from', 'to', 'amount'])",
          from: { '.validate': int(1, 100) },
          to: { '.validate': int(1, 100) },
          amount: { '.validate': int(0, 100000000) },
          $other: { '.validate': false },
        },
      },
      $other: { '.validate': false },
    },

    state: {
      '.read': READER,
      '.write': ADMIN,
      locked: { '.validate': 'newData.isBoolean()' },
      lockedAt: { '.validate': 'newData.isNumber()' },
      message: { '.validate': str(0, 300) },
      $other: { '.validate': false },
    },

    // Bảng xếp hạng đã chốt (do Admin ghi).
    final: { '.read': READER, '.write': ADMIN },

    wishes: {
      '.read': READER,
      '.write': ADMIN,
      $mid: {
        '.write': `${ME('$mid')} && ${MEMBER} && ${OPEN} && newData.exists()`,
        '.validate': "newData.hasChildren(['text', 'updatedAt', 'name'])",
        text: { '.validate': str(3, 500) },
        name: { '.validate': "newData.isString() && newData.val() === root.child('members').child($mid).child('name').val()" },
        updatedAt: { '.validate': `newData.isNumber() && (${ADMIN} || newData.val() === now)` },
        photo: {
          '.validate': "newData.hasChildren(['kind'])",
          kind: { '.validate': "newData.val() === 'storage' || newData.val() === 'inline'" },
          url: { '.validate': "newData.isString() && newData.val().length <= 900 && newData.val().beginsWith('https://firebasestorage.googleapis.com/') && newData.val().contains('wishes%2F' + auth.uid + '%2F')" },
          path: { '.validate': "newData.isString() && newData.val().length <= 200 && newData.val().beginsWith('wishes/' + auth.uid + '/')" },
          rev: { '.validate': 'newData.isNumber()' },
          $other: { '.validate': false },
        },
        $other: { '.validate': false },
      },
    },

    // Ảnh nhỏ (đã nén ở trình duyệt) khi KHÔNG dùng Firebase Storage. Chỉ đọc theo từng thành viên, không đọc cả nhánh.
    wishPhotos: {
      $mid: {
        '.read': READER,
        '.write': `${ADMIN} || (${ME('$mid')} && ${MEMBER} && ${OPEN})`,
        '.validate': "newData.isString() && newData.val().length <= 220000 && newData.val().beginsWith('data:image/jpeg;base64,')",
      },
    },

    // Ẩn lời chúc khỏi hộp thư (kiểm duyệt).
    moderation: {
      '.read': READER,
      '.write': ADMIN,
      hidden: { $mid: { '.validate': 'newData.isBoolean()' } },
    },

    attempts: {
      '.read': READER,
      '.write': ADMIN,
      $gameId: {
        $mid: {
          $aid: {
            '.write': `${START} || ${FINISH}`,
            '.validate': "$aid.matches(/^a[1-5]$/) && newData.hasChildren(['startedAt'])",
            startedAt: { '.validate': `newData.isNumber() && (${ADMIN} || (data.exists() ? newData.val() === data.val() : newData.val() === now))` },
            finishedAt: { '.validate': `newData.isNumber() && (${ADMIN} || newData.val() === now)` },
            score: { '.validate': `${int(0, 5000)} && newData.val() <= ${G}.child('maxScore').val()` },
            detail: { '.validate': str(0, 400) },
            voided: { '.validate': `newData.isBoolean() && ${ADMIN}` },
            $other: { '.validate': false },
          },
        },
      },
    },

    presence: {
      '.read': READER,
      $mid: {
        // Admin cần xóa được dòng này khi xóa thành viên (nếu không, update nhiều đường dẫn của adminDeleteMember sẽ bị từ chối cả gói).
        '.write': `(${ME('$mid')} && ${MEMBER}) || ${ADMIN}`,
        '.validate': "newData.hasChildren(['online', 'lastSeen'])",
        online: { '.validate': 'newData.isBoolean()' },
        lastSeen: { '.validate': 'newData.val() === now' },
        $other: { '.validate': false },
      },
    },

    // Nhật ký hoạt động: thành viên chỉ THÊM bản ghi của chính mình (không sửa/xóa); chỉ Admin đọc.
    activity: {
      '.read': ADMIN,
      '.write': ADMIN,
      $id: {
        '.write': `${MEMBER} && !data.exists() && newData.exists() && newData.child('mid').val() === ${MID}`,
        '.validate': "newData.hasChildren(['mid', 'type', 'at'])",
        mid: { '.validate': 'newData.isString()' },
        type: { '.validate': "newData.isString() && newData.val().matches(/^(login|logout|wish|game_start|game_finish)$/)" },
        at: { '.validate': `newData.val() === now || ${ADMIN}` },
        game: { '.validate': str(1, 24) },
        score: { '.validate': 'newData.isNumber()' },
        $other: { '.validate': false },
      },
    },
  },
};

mkdirSync(join(root, 'firebase'), { recursive: true });
writeFileSync(join(root, 'firebase/database.rules.json'), JSON.stringify(rules, null, 2) + '\n');
console.log('Đã ghi firebase/database.rules.json');
