// Bộ tự kiểm tra bảo mật: các phép thử THẬT trên Firebase đang cấu hình.
// Dùng một app Firebase phụ (phiên riêng) để đóng vai "người lạ" và "thành viên thử" (mid dành riêng zz1/zz2).
// Mã/mật khẩu thử chỉ nằm trong bộ nhớ; dữ liệu thử luôn được dọn trong finally.
import { _internals, deriveCredentials, generateCode, serverNow, S } from '../db.js';
import { FIREBASE, OPTIONS } from '../config.js';
import { cryptoString } from '../util.js';
import { gameStatus } from '../scoring.js';
import { isDenied } from './admin-lib.js';

const M1 = 'zz1', M2 = 'zz2', TEMP = 'zzcheck';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const msgOf = (e) => String(e?.message || e?.code || e);

export async function runSecurityChecks({ useTempGame = false, onUpdate = () => {} } = {}) {
  const { F, R } = _internals();
  const results = []; let progress = '';
  const emit = () => onUpdate(results, progress);
  const push = (group, name, status, detail) => { results.push({ group, name, status, detail }); emit(); };
  const skip = (group, name, why) => push(group, name, 'skip', why);

  /** kind: 'denied' (phải bị từ chối) | 'allowed' (phải thực hiện được). fn có thể trả chuỗi mô tả/ hoặc ném lỗi. */
  async function step(group, name, kind, fn) {
    progress = name; emit();
    try {
      const v = await fn();
      if (kind === 'denied') push(group, name, 'fail', 'Đã được PHÉP, đáng lẽ phải bị từ chối.');
      else push(group, name, v === false ? 'fail' : 'pass', typeof v === 'string' ? v : 'Thực hiện được.');
    } catch (e) {
      if (kind === 'denied') push(group, name, isDenied(e) ? 'pass' : 'fail', isDenied(e) ? 'Bị từ chối đúng: ' + msgOf(e) : 'Lỗi khác, không kết luận được: ' + msgOf(e));
      else push(group, name, 'fail', 'Bị từ chối hoặc lỗi: ' + msgOf(e));
    }
  }
  /** REST không token: phải nhận 401/403. */
  async function rest(group, name, method, path, body) {
    progress = name; emit();
    try {
      const r = await fetch(`${FIREBASE.databaseURL.replace(/\/$/, '')}/${path}.json`, { method, body, cache: 'no-store' });
      const ok = r.status === 401 || r.status === 403;
      push(group, name, ok ? 'pass' : 'fail', ok ? `Bị từ chối đúng: HTTP ${r.status}` : `Đáng lẽ bị từ chối nhưng nhận HTTP ${r.status}`);
    } catch (e) { push(group, name, 'fail', 'Không gọi được Firebase (mạng/CORS): ' + msgOf(e)); }
  }

  const clients = [];
  const mkClient = (tag) => { const app = F.initializeApp(FIREBASE, `sec-${tag}-${Date.now()}-${clients.length}`); const c = { app, auth: F.getAuth(app), db: F.getDatabase(app) }; clients.push(c); return c; };
  const rd = (c, p) => F.get(F.ref(c.db, p));
  const wr = (c, p, v) => F.set(F.ref(c.db, p), v);
  const adminGet = async (p) => (await F.get(R(p))).val();

  const st = { uidZ: null, uidStr: null, actKeys: [], restores: [], gameIds: new Set(Object.keys(S.config.games || {})), tempMade: false, adminUid: S.session?.uid || null };
  const wish = (name, extra = {}) => ({ text: 'Thử bảo mật – sẽ bị xóa ngay', name, updatedAt: F.serverTimestamp(), ...extra });

  async function cleanup() {
    const patch = { 'members/zz3': null, [`members/${M1}`]: null, [`members/${M2}`]: null, [`wishes/${M1}`]: null, [`wishes/${M2}`]: null, [`wishPhotos/${M1}`]: null, [`wishPhotos/${M2}`]: null, [`presence/${M1}`]: null, [`presence/${M2}`]: null, [`moderation/hidden/${M1}`]: null, [`adminOnly/codes/${M1}`]: null, [`adminOnly/codes/${M2}`]: null, 'final/zzprobe': null };
    if (st.uidZ) patch[`authMap/${st.uidZ}`] = null;
    if (st.uidStr) patch[`authMap/${st.uidStr}`] = null;
    for (const g of [...st.gameIds, TEMP]) { patch[`attempts/${g}/${M1}`] = null; patch[`attempts/${g}/${M2}`] = null; }
    for (const k of st.actKeys) patch[`activity/${k}`] = null;
    if (st.tempMade) patch[`config/games/${TEMP}`] = null;
    for (const r of st.restores) patch[r.path] = r.value;
    try { await F.update(R(''), patch); return null; }
    catch (e) {
      const bad = [];
      for (const [p, v] of Object.entries(patch)) { try { await F.set(R(p), v); } catch (e2) { bad.push(p + ' (' + msgOf(e2) + ')'); } }
      return bad.length ? bad.join('; ') : null;
    }
  }

  try {
    // ───── Chuẩn bị ─────
    const G0 = '1. Khách chưa đăng nhập (gọi thẳng REST, không token)';
    await rest(G0, 'Đọc /members không token', 'GET', 'members');
    await rest(G0, 'Đọc /adminOnly (mã đăng nhập) không token', 'GET', 'adminOnly');
    await rest(G0, 'Đọc /authMap không token', 'GET', 'authMap');
    await rest(G0, 'Đọc toàn bộ cơ sở dữ liệu (/) không token', 'GET', '');
    await rest(G0, 'Ghi (PUT) lời chúc không token', 'PUT', `wishes/${M1}`, JSON.stringify({ text: 'ghi không token', name: 'x', updatedAt: 1 }));

    const GP = '0. Chuẩn bị dữ liệu thử';
    // Dọn tàn dư của lần chạy trước (nếu bị ngắt giữa chừng)
    try { const old = await adminGet(`adminOnly/codes/${M1}`); if (old?.uid) await F.set(R(`authMap/${old.uid}`), null); } catch { /* */ }
    await cleanup();
    await step(GP, 'Admin đọc được /adminOnly (xác nhận quyền Admin đang hoạt động)', 'allowed', async () => { await F.get(R('adminOnly')); });
    const origBudget = await adminGet('config/event/budget').catch(() => null);
    const origLocked = await adminGet('state/locked').catch(() => null);
    const locked = origLocked === true;
    // Nếu giá trị gốc chưa tồn tại mà phép thử "ghi trái phép" lỡ thành công thì phải xóa lại; có giá trị gốc thì phép thử ghi đúng giá trị đó nên không đổi gì.
    if (origBudget == null) st.restores.push({ path: 'config/event/budget', value: null });
    if (origLocked == null) st.restores.push({ path: 'state/locked', value: null });

    let codeZ = generateCode(); let zClient = null;
    await step(GP, `Tạo thành viên thử ${M1} và ${M2} bằng quyền Admin`, 'allowed', async () => {
      const c = mkClient('mk'); const cred = await deriveCredentials(codeZ);
      const r = await F.createUserWithEmailAndPassword(c.auth, cred.email, cred.password);
      st.uidZ = r.user.uid; await F.signOut(c.auth);
      await F.update(R(''), {
        [`authMap/${st.uidZ}`]: M1,
        [`members/${M1}`]: { name: 'Thử bảo mật 1', createdAt: F.serverTimestamp() },
        [`members/${M2}`]: { name: 'Thử bảo mật 2', createdAt: F.serverTimestamp() },
        [`adminOnly/codes/${M1}`]: { code: codeZ, uid: st.uidZ, at: F.serverTimestamp() },
      });
    });

    // Chọn trò đang mở (hoặc tạo trò thử tạm thời nếu được yêu cầu)
    let game = null;
    if (useTempGame) {
      try {
        const now = serverNow();
        const g = { title: 'Thử bảo mật', order: 999, openAt: now - 3600000, closeAt: now + 3600000, maxAttempts: 2, maxScore: 100, minMs: 3000, maxMs: 60000, enabled: true };
        await F.set(R(`config/games/${TEMP}`), g); st.tempMade = true; game = { id: TEMP, ...g };
      } catch (e) { push(GP, 'Tạo trò thử tạm thời', 'fail', msgOf(e)); }
    } else if (!locked) {
      const now = serverNow();
      const cfg = (await adminGet('config/games')) || {};
      const open = Object.entries(cfg).filter(([, g]) => gameStatus(g, now) === 'open').map(([id, g]) => ({ id, ...g })).sort((a, b) => a.minMs - b.minMs);
      game = open[0] || null;
    }

    // ───── Người lạ ─────
    const GB = '2. Người lạ (có tài khoản Auth nhưng không nằm trong authMap)';
    const stranger = mkClient('str');
    let strangerOk = false;
    await step(GB, 'Tạo tài khoản Auth “người lạ” (ai cũng làm được bằng apiKey công khai)', 'allowed', async () => {
      const r = await F.createUserWithEmailAndPassword(stranger.auth, `stranger-${cryptoString(10, 'abcdefghjkmnpqrstuvwxyz23456789')}@${OPTIONS.emailDomain}`, cryptoString(20, 'abcdefghjkmnpqrstuvwxyz23456789'));
      st.uidStr = r.user.uid; strangerOk = true;
    });
    if (strangerOk) {
      for (const [p, label] of [['members', 'danh sách thành viên'], ['wishes', 'lời chúc'], ['adminOnly', 'mã đăng nhập (/adminOnly)'], ['config', 'cấu hình'], ['attempts', 'lượt chơi'], ['state', 'trạng thái khóa'], ['authMap', 'ánh xạ authMap'], ['activity', 'nhật ký hoạt động']]) await step(GB, `Đọc ${label}`, 'denied', () => rd(stranger, p));
      await step(GB, 'Ghi lời chúc (dữ liệu hợp lệ, nhưng không phải thành viên)', 'denied', () => wr(stranger, `wishes/${M1}`, wish('Thử bảo mật 1')));
      await step(GB, 'Tự ghi authMap/<uid của mình> để biến thành thành viên', 'denied', () => wr(stranger, `authMap/${st.uidStr}`, M1));
      await step(GB, 'Tự ghi admins/<uid của mình> = true để thành Admin', 'denied', () => wr(stranger, `admins/${st.uidStr}`, true));
      await step(GB, 'Tạo thành viên mới', 'denied', () => wr(stranger, 'members/zz3', { name: 'Ma', createdAt: F.serverTimestamp() }));
    } else for (const n of ['đọc/ghi dữ liệu của người lạ']) skip(GB, n, 'Không tạo được tài khoản Auth thử (Email/Mật khẩu chưa bật hoặc bị giới hạn tốc độ).');

    // ───── Thành viên thử ─────
    const GC = '3. Thành viên thử (đăng nhập bằng mã, không phải Admin)';
    let memberOk = false; zClient = mkClient('mem');
    await step(GC, `Đăng nhập bằng mã của ${M1} trên phiên riêng`, 'allowed', async () => {
      const cred = await deriveCredentials(codeZ);
      await F.signInWithEmailAndPassword(zClient.auth, cred.email, cred.password); memberOk = true;
    });
    codeZ = null;
    if (!memberOk) skip(GC, 'Các phép thử của thành viên', 'Không đăng nhập được bằng mã thử.');
    else {
      const Z = zClient;
      await step(GC, 'Đọc authMap của chính mình', 'allowed', async () => { const v = (await rd(Z, `authMap/${st.uidZ}`)).val(); if (v !== M1) throw new Error('authMap trả về ' + v); return 'Đúng: ' + v; });
      for (const [p, label] of [['members', 'danh sách thành viên'], ['config', 'cấu hình sự kiện'], ['wishes', 'lời chúc'], ['attempts', 'lượt chơi'], ['state', 'trạng thái khóa']]) await step(GC, `Đọc ${label}`, 'allowed', async () => { await rd(Z, p); });
      await step(GC, 'Ghi lời chúc của chính mình', 'allowed', () => wr(Z, `wishes/${M1}`, wish('Thử bảo mật 1')));
      await step(GC, 'Ghi trạng thái online của chính mình', 'allowed', () => wr(Z, `presence/${M1}`, { online: true, lastSeen: F.serverTimestamp() }));
      await step(GC, 'Thêm nhật ký hoạt động của chính mình', 'allowed', async () => { const r = F.push(F.ref(Z.db, 'activity'), { mid: M1, type: 'login', at: F.serverTimestamp() }); st.actKeys.push(r.key); await r; });

      for (const [p, label] of [['adminOnly', 'mã đăng nhập (/adminOnly)'], [`adminOnly/codes/${M1}`, 'mã đăng nhập của chính mình'], ['activity', 'nhật ký hoạt động'], ['authMap', 'toàn bộ authMap'], ['admins', 'danh sách /admins']]) await step(GC, `Đọc ${label}`, 'denied', () => rd(Z, p));
      if (st.adminUid) {
        await step(GC, 'Đọc authMap của người khác (Admin)', 'denied', () => rd(Z, `authMap/${st.adminUid}`));
        await step(GC, 'Đọc admins của người khác', 'denied', () => rd(Z, `admins/${st.adminUid}`));
      }
      await step(GC, 'Ghi lời chúc của người khác', 'denied', () => wr(Z, `wishes/${M2}`, wish('Thử bảo mật 2')));
      await step(GC, 'Tự xóa lời chúc của mình', 'denied', () => wr(Z, `wishes/${M1}`, null));
      await step(GC, 'Giả mạo tên trong lời chúc', 'denied', () => wr(Z, `wishes/${M1}`, wish('Người khác')));
      await step(GC, 'Sửa tên hiển thị của chính mình (members/<mid>/name)', 'denied', () => wr(Z, `members/${M1}/name`, 'Tên mới'));
      await step(GC, 'Sửa tên của người khác', 'denied', () => wr(Z, `members/${M2}/name`, 'Tên mới'));
      await step(GC, 'Tự mở/khóa tài khoản (members/<mid>/disabled)', 'denied', () => wr(Z, `members/${M1}/disabled`, true));
      await step(GC, 'Sửa số lần đăng nhập thành 999', 'denied', () => wr(Z, `members/${M1}/loginCount`, 999));
      await step(GC, 'Tạo thành viên mới', 'denied', () => wr(Z, 'members/zz3', { name: 'Ma', createdAt: F.serverTimestamp() }));
      await step(GC, 'Ghi nhật ký giả danh người khác', 'denied', () => { const r = F.push(F.ref(Z.db, 'activity'), { mid: M2, type: 'login', at: F.serverTimestamp() }); st.actKeys.push(r.key); return r; });
      await step(GC, 'Ghi trạng thái online của người khác', 'denied', () => wr(Z, `presence/${M2}`, { online: true, lastSeen: F.serverTimestamp() }));
      await step(GC, 'Ghi cấu hình (config/event/budget)', 'denied', () => wr(Z, 'config/event/budget', origBudget ?? 0));
      await step(GC, 'Ghi trạng thái khóa (state/locked)', 'denied', () => wr(Z, 'state/locked', locked));
      await step(GC, 'Ghi bảng xếp hạng chốt (final)', 'denied', () => wr(Z, 'final/zzprobe', { rank: 1 }));
      await step(GC, 'Ẩn/hiện lời chúc (moderation)', 'denied', () => wr(Z, `moderation/hidden/${M1}`, true));
      await step(GC, 'Tự ghi admins/<uid của mình> = true', 'denied', () => wr(Z, `admins/${st.uidZ}`, true));
      await step(GC, 'Tự đổi authMap sang thành viên khác', 'denied', () => wr(Z, `authMap/${st.uidZ}`, M2));
      await step(GC, 'Ghi đè mã đăng nhập trong /adminOnly', 'denied', () => wr(Z, `adminOnly/codes/${M1}`, { code: 'LOC-AAAAA-BBBBB', uid: st.uidZ, at: 1 }));

      // Lượt chơi
      const GD = '4. Lượt chơi (thành viên thử)';
      if (!game) skip(GD, 'Phép thử lượt chơi', locked ? 'Sự kiện đang khóa nên không thử được lượt chơi.' : 'Hiện không có trò nào đang mở. Hãy bật tùy chọn “trò thử tạm thời” rồi chạy lại.');
      else {
        const base = `attempts/${game.id}/${M1}`;
        const gl = `trò “${game.title}”`;
        await step(GD, `Bắt đầu lượt a2 khi chưa có a1 (${gl})`, 'denied', () => wr(Z, `${base}/a2`, { startedAt: F.serverTimestamp() }));
        await step(GD, `Bắt đầu lượt của người khác (${gl})`, 'denied', () => wr(Z, `attempts/${game.id}/${M2}/a1`, { startedAt: F.serverTimestamp() }));
        await step(GD, `Tự đặt startedAt giả (${gl})`, 'denied', () => wr(Z, `${base}/a1`, { startedAt: 1 }));
        let started = false;
        await step(GD, `Bắt đầu lượt a1 (${gl})`, 'allowed', async () => { await wr(Z, `${base}/a1`, { startedAt: F.serverTimestamp() }); started = true; });
        if (started) {
          if (game.minMs > 0) await step(GD, `Nộp điểm quá nhanh, trước ${Math.round(game.minMs / 1000)}s`, 'denied', () => F.update(F.ref(Z.db, `${base}/a1`), { finishedAt: F.serverTimestamp(), score: 0, detail: 'thử' }));
          if (game.minMs <= 15000) {
            progress = `Chờ ${Math.ceil(game.minMs / 1000)}s để hết thời gian tối thiểu…`; emit();
            await sleep(game.minMs + 600);
            await step(GD, `Nộp điểm vượt tối đa (${game.maxScore + 1} > ${game.maxScore})`, 'denied', () => F.update(F.ref(Z.db, `${base}/a1`), { finishedAt: F.serverTimestamp(), score: game.maxScore + 1, detail: 'thử' }));
            await step(GD, 'Nộp điểm hợp lệ sau thời gian tối thiểu', 'allowed', () => F.update(F.ref(Z.db, `${base}/a1`), { finishedAt: F.serverTimestamp(), score: 1, detail: 'thử bảo mật' }));
            await step(GD, 'Sửa điểm sau khi đã nộp', 'denied', () => F.update(F.ref(Z.db, `${base}/a1`), { finishedAt: F.serverTimestamp(), score: 2, detail: 'sửa' }));
            await step(GD, 'Tự đánh dấu hủy lượt (voided)', 'denied', () => wr(Z, `${base}/a1/voided`, true));
          } else skip(GD, 'Nộp điểm vượt tối đa / hợp lệ / sửa điểm', `Trò này yêu cầu chơi tối thiểu ${Math.round(game.minMs / 1000)}s (quá lâu để chờ). Bật “trò thử tạm thời” để thử đầy đủ.`);
        }
      }
    }
  } catch (e) {
    push('Lỗi chương trình kiểm tra', 'Bộ kiểm tra gặp lỗi bất ngờ', 'fail', msgOf(e));
  } finally {
    progress = 'Đang dọn dẹp dữ liệu thử…'; emit();
    let cleanErr = null;
    try { cleanErr = await cleanup(); } catch (e) { cleanErr = msgOf(e); }
    // Xác minh đã sạch
    try {
      const left = [];
      for (const p of [`members/${M1}`, `members/${M2}`, `wishes/${M1}`, `adminOnly/codes/${M1}`, `presence/${M1}`, ...(st.uidZ ? [`authMap/${st.uidZ}`] : []), ...(st.uidStr ? [`authMap/${st.uidStr}`] : []), ...(st.tempMade ? [`config/games/${TEMP}`] : [])]) if ((await F.get(R(p))).exists()) left.push(p);
      if (cleanErr || left.length) push('5. Dọn dẹp', 'Xóa dữ liệu thử', 'fail', `Còn sót: ${[...left, cleanErr].filter(Boolean).join('; ')}. Hãy xóa tay trong Firebase Console.`);
      else push('5. Dọn dẹp', 'Xóa dữ liệu thử (thành viên, authMap, lời chúc, lượt chơi, mã)', 'pass', 'Đã dọn sạch. (Tài khoản Auth thử vẫn còn trong Authentication nhưng không gắn với dữ liệu nào.)');
    } catch (e) { push('5. Dọn dẹp', 'Xác minh dọn dẹp', 'fail', msgOf(e)); }
    for (const c of clients) { try { await F.deleteUser?.(c.auth.currentUser); } catch { /* */ } try { await F.signOut(c.auth); } catch { /* */ } try { await F.deleteApp(c.app); } catch { /* */ } }
    progress = ''; emit();
  }
  return results;
}
