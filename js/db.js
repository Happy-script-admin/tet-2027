// Lớp dữ liệu: đăng nhập bằng mã, đồng bộ thời gian thực, ghi dữ liệu. Mọi quyền hạn do Firebase Rules quyết định;
// phần kiểm tra ở đây chỉ để báo lỗi sớm và thân thiện.
import * as F from './fb.js';
import { FIREBASE, OPTIONS, DEFAULTS } from './config.js';
import { cryptoString, compressImage, blobToDataURL } from './util.js';

export const isConfigured = () => !!FIREBASE.apiKey && !/^PASTE_/.test(FIREBASE.apiKey) && !!FIREBASE.appId && !/^PASTE_/.test(FIREBASE.appId);

/** Kho dữ liệu phản ứng: các trang đọc S.* và đăng ký onStore() để vẽ lại. */
export const S = {
  ready: false, online: false, session: null, authError: null, syncError: null,
  clockOffset: 0,
  members: {}, memberAvatars: {}, wishes: {}, luck: 0, memberLuck: {}, config: { event: null, games: {}, prizes: [] }, state: { locked: false },
  attempts: {}, moderation: { hidden: {} }, presence: {}, final: null, loaded: {},
};
const subs = new Set();
let pending = new Set(), flushQueued = false;
export function onStore(fn) { subs.add(fn); return () => subs.delete(fn); }
function emit(key) {
  pending.add(key);
  if (flushQueued) return;
  flushQueued = true;
  queueMicrotask(() => { const keys = [...pending]; pending = new Set(); flushQueued = false; subs.forEach((f) => { try { f(keys); } catch (e) { console.error(e); } }); });
}
export const serverNow = () => Date.now() + (S.clockOffset || 0);

let app, auth, db, storage;
let unsubs = [];

export function init() {
  if (app) return;
  app = F.initializeApp(FIREBASE);
  auth = F.getAuth(app);
  db = F.getDatabase(app);
  try { storage = F.getStorage(app); } catch { storage = null; }
}
const R = (p) => (p ? F.ref(db, p) : F.ref(db));

// ───────── Mã đăng nhập → thông tin Firebase Auth ─────────
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ 0 O 1 I L cho dễ đọc
export function generateCode() {
  const a = cryptoString(10, CODE_ALPHABET);
  return `LOC-${a.slice(0, 5)}-${a.slice(5)}`;
}
export function normalizeCode(input) {
  let c = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.startsWith('LOC') && c.length === 13) c = c.slice(3);
  return c;
}
export function isValidCodeShape(input) {
  const c = normalizeCode(input);
  return c.length === 10 && [...c].every((ch) => CODE_ALPHABET.includes(ch));
}
async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Danh tính Auth được dẫn xuất từ mã: không có "danh sách mã" nào nằm trong mã nguồn. */
export async function deriveCredentials(code) {
  const c = normalizeCode(code);
  const [a, b] = await Promise.all([sha256Hex('hlx:id:v1:' + c), sha256Hex('hlx:pw:v1:' + c)]);
  return { email: `${a.slice(0, 24)}@${OPTIONS.emailDomain}`, password: b };
}

const AUTH_ERRORS = {
  'auth/invalid-credential': 'Mã chưa đúng. Hãy kiểm tra lại từng ký tự nhé.',
  'auth/user-not-found': 'Mã chưa đúng. Hãy kiểm tra lại từng ký tự nhé.',
  'auth/wrong-password': 'Mã chưa đúng. Hãy kiểm tra lại từng ký tự nhé.',
  'auth/invalid-email': 'Mã chưa đúng. Hãy kiểm tra lại từng ký tự nhé.',
  'auth/too-many-requests': 'Nhập sai nhiều lần quá. Chờ ít phút rồi thử lại nhé.',
  'auth/network-request-failed': 'Mất kết nối mạng. Hãy thử lại.',
  'auth/user-disabled': 'Mã này đã bị khóa. Hãy nhắn cho chủ xị nhé.',
  'auth/operation-not-allowed': 'Đăng nhập bằng Email/Mật khẩu chưa được bật trong Firebase (xem docs/FIREBASE_SETUP.md).',
};
export const authMessage = (e) => AUTH_ERRORS[e?.code] || e?.message || 'Có lỗi xảy ra.';

export async function loginWithCode(code) {
  if (!isValidCodeShape(code)) throw Object.assign(new Error('Mã gồm 10 ký tự, dạng LOC-XXXXX-XXXXX.'), { code: 'local/shape' });
  const { email, password } = await deriveCredentials(code);
  await F.setPersistence(auth, F.browserLocalPersistence).catch(() => {});
  try { await F.signInWithEmailAndPassword(auth, email, password); }
  catch (e) { throw Object.assign(new Error(authMessage(e)), { code: e.code }); }
  // onAuthStateChanged sẽ dựng session; chờ nó xong để biết mã có được kích hoạt không.
  return waitSession();
}
export async function loginAdmin(email, password) {
  try { await F.signInWithEmailAndPassword(auth, email, password); }
  catch (e) { throw Object.assign(new Error(authMessage(e)), { code: e.code }); }
  return waitSession();
}
let sessionWaiters = [];
function waitSession() {
  return new Promise((res, rej) => { sessionWaiters.push({ res, rej }); resolveCurrentUser(); });
}
export async function logout() {
  const mid = S.session?.mid;
  try { if (mid) await F.set(R(`presence/${mid}`), { online: false, lastSeen: F.serverTimestamp() }); } catch { /* */ }
  stopSync();
  S.session = null;
  await F.signOut(auth);
  emit('session');
}

let resolving = null;
function resolveCurrentUser() {
  if (resolving) return resolving;
  // Lưu ý: không đặt resolving = null bên trong hàm async – khi không có await nào, finally chạy TRƯỚC lệnh gán này
  // và cờ sẽ kẹt vĩnh viễn. Dọn cờ ở .finally() bên ngoài.
  const p = (async () => {
    const user = auth.currentUser;
    try {
      if (!user) { S.session = null; flush(null); return; }
      let isAdmin = false, mid = null;
      try { isAdmin = (await F.get(R(`admins/${user.uid}`))).val() === true; } catch { /* không có quyền = không phải admin */ }
      try { mid = (await F.get(R(`authMap/${user.uid}`))).val() || null; } catch { /* */ }
      if (!mid && !isAdmin) {
        await F.signOut(auth);
        S.session = null;
        flush(new Error('Mã này chưa được kích hoạt hoặc đã bị thu hồi. Hãy nhắn cho chủ xị nhé.')); return;
      }
      S.session = { uid: user.uid, mid, isAdmin, email: user.email };
      startSync();
      if (mid) recordLogin(mid).catch((e) => console.warn('recordLogin', e));
      flush(null, S.session);
    } catch (e) { flush(e); }
    finally { S.ready = true; emit('session'); }
  })();
  resolving = p;
  p.finally(() => { if (resolving === p) resolving = null; });
  return p;
}
function flush(err, val) { const w = sessionWaiters; sessionWaiters = []; w.forEach((x) => (err ? x.rej(err) : x.res(val))); }

export function onAuth() {
  F.onAuthStateChanged(auth, () => { resolveCurrentUser(); });
}

async function recordLogin(mid) {
  // Chỉ ghi 1 lần cho mỗi phiên trình duyệt để không tính lại khi tải lại trang.
  const key = 'hlx.loginMarker.' + mid;
  const first = !sessionStorage.getItem(key);
  const me = await F.get(R(`members/${mid}`));
  if (!me.exists()) return;
  if (first) {
    sessionStorage.setItem(key, '1');
    const count = (me.val().loginCount || 0) + 1;
    await F.update(R(''), {
      [`members/${mid}/lastLoginAt`]: F.serverTimestamp(),
      [`members/${mid}/loginCount`]: count,
    });
    F.push(R('activity'), { mid, type: 'login', at: F.serverTimestamp() }).catch(() => {});
  }
  const pr = R(`presence/${mid}`);
  F.onDisconnect(pr).set({ online: false, lastSeen: F.serverTimestamp() }).catch(() => {});
  F.set(pr, { online: true, lastSeen: F.serverTimestamp() }).catch(() => {});
}

// ───────── Đồng bộ thời gian thực ─────────
function listen(path, key, apply) {
  const un = F.onValue(R(path), (snap) => { apply(snap.val()); S.loaded[key] = true; S.syncError = null; emit(key); },
    (err) => { console.warn('listener', path, err); S.syncError = { path, code: err.code, message: err.message }; S.loaded[key] = true; emit('error'); });
  unsubs.push(un);
}
export function startSync() {
  if (unsubs.length) return;
  const s = S.session;
  unsubs.push(F.onValue(R('.info/serverTimeOffset'), (snap) => { S.clockOffset = snap.val() || 0; emit('clock'); }));
  unsubs.push(F.onValue(R('.info/connected'), (snap) => { S.online = !!snap.val(); emit('online'); }));
  listen('members', 'members', (v) => { S.members = v || {}; });
  listen('memberAvatars', 'memberAvatars', (v) => { S.memberAvatars = v || {}; });
  listen('wishes', 'wishes', (v) => { S.wishes = v || {}; });
  listen('config', 'config', (v) => {
    v = v || {};
    S.config = { event: v.event || null, games: v.games || {}, prizes: Object.values(v.prizes || {}) };
  });
  listen('state', 'state', (v) => { S.state = { locked: false, ...(v || {}) }; });
  listen('attempts', 'attempts', (v) => { S.attempts = v || {}; });
  listen('moderation', 'moderation', (v) => { S.moderation = { hidden: {}, ...(v || {}) }; });
  listen('presence', 'presence', (v) => { S.presence = v || {}; });
  listen('final', 'final', (v) => { S.final = v || null; });
  if (s?.isAdmin) {
    listen('activity', 'activity', (v) => { S.activity = v || {}; });
    listen('adminOnly', 'adminOnly', (v) => { S.adminOnly = v || {}; });
    listen('luck', 'memberLuck', (v) => { S.memberLuck = v || {}; });
  }
  if (s?.mid) {
    listen(`luck/${s.mid}`, 'luck', (v) => {
      const n = Number(v);
      S.luck = Number.isFinite(n) ? Math.max(-100, Math.min(100, Math.round(n))) : 0;
    });
  }
}
export function stopSync() {
  unsubs.forEach((u) => { try { u(); } catch { /* */ } });
  unsubs = [];
  for (const k of Object.keys(S.loaded)) delete S.loaded[k];
  Object.assign(S, { members: {}, memberAvatars: {}, wishes: {}, luck: 0, memberLuck: {}, config: { event: null, games: {}, prizes: [] }, state: { locked: false }, attempts: {}, moderation: { hidden: {} }, presence: {}, final: null, activity: undefined, adminOnly: undefined });
}
export const allLoaded = () => ['members', 'wishes', 'config', 'state', 'attempts', 'luck'].every((k) => S.loaded[k]);

// ───────── Lời chúc & ảnh ─────────
export const myWish = () => (S.session?.mid ? S.wishes[S.session.mid] : null);
const inlineCache = new Map();
export async function loadInlinePhoto(mid, rev) {
  const k = mid + ':' + rev;
  if (!inlineCache.has(k)) inlineCache.set(k, F.get(R(`wishPhotos/${mid}`)).then((s) => s.val()).catch(() => null));
  return inlineCache.get(k);
}
export function photoUrlSync(w) { return w?.photo?.kind === 'storage' ? w.photo.url : null; }

const inlineAvatarCache = new Map();
export async function loadInlineAvatar(mid, rev) {
  const key = String(mid) + ':' + String(rev);
  if (!inlineAvatarCache.has(key)) inlineAvatarCache.set(key, F.get(R('memberAvatarPhotos/' + mid + '/' + rev)).then((snap) => snap.val()).catch(() => null));
  return inlineAvatarCache.get(key);
}

export async function setMyAvatar(file) {
  const session = S.session;
  if (!session?.mid || !session.uid) throw new Error('Bạn cần đăng nhập để đổi avatar.');
  if (!file || !/^image\//.test(file.type || '')) throw new Error('Vui lòng chọn một tệp ảnh hợp lệ.');
  const mid = session.mid, old = S.memberAvatars?.[mid] || null, mode = OPTIONS.photoStorage;
  let next = null, uploadedRef = null;
  if (mode !== 'inline' && storage) {
    try {
      const blob = await compressImage(file, { maxSide: 720, quality: 0.82, maxBytes: 700 * 1024 });
      const filename = Date.now().toString(36) + cryptoString(6, 'abcdefghjkmnpqrstuvwxyz23456789') + '.jpg';
      const path = 'avatars/' + session.uid + '/' + filename;
      uploadedRef = F.sRef(storage, path);
      await F.uploadBytes(uploadedRef, blob, { contentType: 'image/jpeg' });
      next = { kind: 'storage', path, url: await F.getDownloadURL(uploadedRef), rev: Date.now() };
    } catch (error) {
      if (uploadedRef) await F.deleteObject(uploadedRef).catch(() => {});
      uploadedRef = null;
      if (mode === 'storage') throw new Error('Không tải được avatar lên Firebase Storage: ' + (error.code || error.message));
      console.warn('Avatar Storage lỗi, chuyển sang ảnh inline:', error.code || error.message);
    }
  } else if (mode === 'storage') throw new Error('Firebase Storage chưa sẵn sàng. Hãy kiểm tra cấu hình Storage.');
  if (!next) {
    const blob = await compressImage(file, { maxSide: 720, quality: 0.72, maxBytes: 150 * 1024 });
    const rev = Math.max(Date.now(), Number(old?.rev || 0) + 1), photoPath = 'memberAvatarPhotos/' + mid + '/' + rev;
    await F.set(R(photoPath), await blobToDataURL(blob));
    next = { kind: 'inline', rev };
    try { await F.set(R('memberAvatars/' + mid), next); }
    catch (error) { await F.remove(R(photoPath)).catch(() => {}); throw error; }
  } else {
    try { await F.set(R('memberAvatars/' + mid), next); }
    catch (error) { if (uploadedRef) await F.deleteObject(uploadedRef).catch(() => {}); throw error; }
  }
  if (old?.kind === 'inline' && old.rev != null && String(old.rev) !== String(next.rev)) await F.remove(R('memberAvatarPhotos/' + mid + '/' + old.rev)).catch(() => {});
  else if (old?.kind === 'storage' && old.path && storage) await F.deleteObject(F.sRef(storage, old.path)).catch((error) => console.warn('Không xóa được avatar cũ:', error.code || error.message));
  for (const key of inlineAvatarCache.keys()) if (key.startsWith(mid + ':')) inlineAvatarCache.delete(key);
}

export async function clearMyAvatar() {
  const session = S.session;
  if (!session?.mid) throw new Error('Bạn cần đăng nhập để xóa avatar.');
  const mid = session.mid, old = S.memberAvatars?.[mid] || null;
  await F.remove(R('memberAvatars/' + mid));
  if (old?.kind === 'inline' && old.rev != null) await F.remove(R('memberAvatarPhotos/' + mid + '/' + old.rev)).catch(() => {});
  else if (old?.kind === 'storage' && old.path && storage) await F.deleteObject(F.sRef(storage, old.path)).catch((error) => console.warn('Không xóa được avatar cũ:', error.code || error.message));
  for (const key of inlineAvatarCache.keys()) if (key.startsWith(mid + ':')) inlineAvatarCache.delete(key);
}
async function uploadPhoto(file) {
  const mode = OPTIONS.photoStorage;
  const uid = S.session.uid;
  if (mode !== 'inline' && storage) {
    try {
      const blob = await compressImage(file, { maxSide: 1280, quality: 0.82, maxBytes: 1400 * 1024 });
      const name = Date.now().toString(36) + cryptoString(6, 'abcdefghjkmnpqrstuvwxyz23456789') + '.jpg';
      const path = `wishes/${uid}/${name}`;
      const r = F.sRef(storage, path);
      await F.uploadBytes(r, blob, { contentType: 'image/jpeg' });
      const url = await F.getDownloadURL(r);
      return { photo: { kind: 'storage', path, url, rev: Date.now() } };
    } catch (e) {
      if (mode === 'storage') throw new Error('Không tải được ảnh lên Firebase Storage: ' + (e.code || e.message));
      console.warn('Storage lỗi, chuyển sang ảnh nén nhỏ:', e.code || e.message);
    }
  }
  const small = await compressImage(file, { maxSide: 900, quality: 0.72, maxBytes: 150 * 1024 });
  return { photo: { kind: 'inline', rev: Date.now() }, inline: await blobToDataURL(small) };
}

/** photo: undefined = giữ nguyên · null = gỡ ảnh · File = ảnh mới */
export async function saveWish(text, photo) {
  const s = S.session; if (!s?.mid) throw new Error('Chưa đăng nhập.');
  text = String(text || '').trim();
  if (text.length < OPTIONS.minWishLength) throw new Error('Lời chúc hơi ngắn, hãy viết thêm một chút nhé.');
  if (text.length > OPTIONS.maxWishLength) throw new Error(`Lời chúc tối đa ${OPTIONS.maxWishLength} ký tự.`);
  const name = S.members[s.mid]?.name;
  if (!name) throw new Error('Chưa tải được hồ sơ thành viên.');
  const cur = S.wishes[s.mid];
  const node = { text, name, updatedAt: F.serverTimestamp() };
  let inline = null;
  if (photo === undefined) { if (cur?.photo) node.photo = cur.photo; }
  else if (photo) { const up = await uploadPhoto(photo); node.photo = up.photo; inline = up.inline || null; }
  if (inline) await F.set(R(`wishPhotos/${s.mid}`), inline);
  else if (photo === null || (photo && node.photo?.kind === 'storage')) await F.remove(R(`wishPhotos/${s.mid}`)).catch(() => {});
  await F.set(R(`wishes/${s.mid}`), node);
  F.push(R('activity'), { mid: s.mid, type: 'wish', at: F.serverTimestamp() }).catch(() => {});
}

// ───────── Lượt chơi ─────────
export function attemptsOf(gameId, mid = S.session?.mid) { return S.attempts?.[gameId]?.[mid] || {}; }
export function attemptsLeft(gameId, mid = S.session?.mid) {
  const g = S.config.games[gameId]; if (!g) return 0;
  return Math.max(0, g.maxAttempts - Object.keys(attemptsOf(gameId, mid)).length);
}
/** Đồng hồ server quyết định; startedAt do Firebase ghi (server timestamp), client không tự đặt được. */
export async function beginAttempt(gameId) {
  const mid = S.session?.mid; if (!mid) throw new Error('Chưa đăng nhập.');
  const g = S.config.games[gameId]; if (!g) throw new Error('Trò chơi không tồn tại.');
  if (S.state.locked) throw new Error('Sự kiện đã khóa.');
  const fresh = (await F.get(R(`attempts/${gameId}/${mid}`))).val() || {};
  const n = Object.keys(fresh).length + 1;
  if (n > g.maxAttempts) throw new Error('Bạn đã dùng hết lượt chơi.');
  const aid = 'a' + n;
  const r = R(`attempts/${gameId}/${mid}/${aid}`);
  try { await F.set(r, { startedAt: F.serverTimestamp() }); }
  catch (e) { throw new Error(e.code === 'PERMISSION_DENIED' || /permission/i.test(e.message) ? 'Trò chơi chưa mở, đã đóng hoặc bạn đã hết lượt.' : e.message); }
  const startedAt = (await F.get(r)).val()?.startedAt;
  F.push(R('activity'), { mid, type: 'game_start', game: gameId, at: F.serverTimestamp() }).catch(() => {});
  return { gameId, aid, startedAt, localStart: performance.now() };
}
export async function finishAttempt(att, score, detail = '') {
  const mid = S.session.mid;
  score = Math.max(0, Math.round(score));
  // Ghi đè nguyên nút lượt chơi bằng set(): Rules thấy data = bản ghi lúc bắt đầu, newData = bản ghi hoàn chỉnh,
  // nên cách đánh giá không phụ thuộc vào việc update() được tách theo từng khóa con hay không.
  await F.set(R(`attempts/${att.gameId}/${mid}/${att.aid}`), { startedAt: att.startedAt, finishedAt: F.serverTimestamp(), score, detail: String(detail).slice(0, 400) });
  F.push(R('activity'), { mid, type: 'game_finish', game: att.gameId, score, at: F.serverTimestamp() }).catch(() => {});
  return score;
}

// ───────── Admin ─────────
const need = (c) => { if (!S.session?.isAdmin) throw new Error('Cần quyền Admin.'); return c; };

export function nextMid() {
  const used = new Set(Object.keys(S.members));
  for (let i = 1; i < 100; i++) { const id = 'm' + String(i).padStart(2, '0'); if (!used.has(id)) return id; }
  throw new Error('Hết mã thành viên.');
}
async function createAuthAccount(code) {
  const { email, password } = await deriveCredentials(code);
  const app2 = F.initializeApp(FIREBASE, 'issuer-' + Date.now());
  try {
    const a2 = F.getAuth(app2);
    const cred = await F.createUserWithEmailAndPassword(a2, email, password);
    const uid = cred.user.uid;
    await F.signOut(a2);
    return uid;
  } finally { await F.deleteApp(app2).catch(() => {}); }
}
export async function adminCreateMember(name) {
  need();
  name = String(name || '').trim();
  if (!name) throw new Error('Nhập tên thành viên.');
  const mid = nextMid();
  const code = generateCode();
  const uid = await createAuthAccount(code);
  await F.update(R(''), {
    [`authMap/${uid}`]: mid,
    [`members/${mid}`]: { name, createdAt: F.serverTimestamp() },
    [`luck/${mid}`]: 0,
    [`adminOnly/codes/${mid}`]: { code, uid, at: F.serverTimestamp() },
  });
  return { mid, code };
}
/** Thu hồi mã cũ (gỡ ánh xạ) và cấp mã mới cho cùng thành viên. */
export async function adminReissueCode(mid) {
  need();
  const old = S.adminOnly?.codes?.[mid];
  const code = generateCode();
  const uid = await createAuthAccount(code);
  const patch = { [`authMap/${uid}`]: mid, [`adminOnly/codes/${mid}`]: { code, uid, at: F.serverTimestamp() } };
  if (old?.uid) patch[`authMap/${old.uid}`] = null;
  await F.update(R(''), patch);
  return code;
}
export async function adminSetDisabled(mid, disabled) { need(); await F.set(R(`members/${mid}/disabled`), disabled ? true : null); }
export async function adminRenameMember(mid, name) { need(); await F.set(R(`members/${mid}/name`), String(name).trim().slice(0, 40)); }
export async function adminSetLuck(mid, value) {
  need();
  const luck = Number(value);
  if (!/^[a-z0-9]{2,16}$/.test(String(mid)) || !Number.isInteger(luck) || luck < -100 || luck > 100) throw new Error('Lucky phải là số nguyên từ -100 đến 100.');
  try {
    await F.set(R(`luck/${mid}`), luck);
  } catch (e) {
    if (e?.code === 'PERMISSION_DENIED' || /permission[_ ]denied/i.test(String(e?.message || ''))) {
      let confirmedAdmin = false;
      try { confirmedAdmin = (await F.get(R(`admins/${S.session.uid}`))).val() === true; } catch { /* giữ lỗi quyền gốc */ }
      if (confirmedAdmin) {
        throw new Error('Tài khoản đã có quyền Admin, nhưng Rules đang áp dụng trên Firebase chưa cho phép ghi /luck. Hãy mở Realtime Database → Rules, dán toàn bộ nội dung mới nhất từ firebase/database.rules.json trong GitHub rồi bấm Publish.');
      }
      throw new Error('Firebase chưa xác nhận UID hiện tại trong /admins. Hãy kiểm tra /admins/<UID> có giá trị true (kiểu boolean), sau đó đăng xuất và đăng nhập lại.');
    }
    throw e;
  }
}
export async function adminDeleteMember(mid) {
  need();
  const patch = { [`members/${mid}`]: null, [`memberAvatars/${mid}`]: null, [`memberAvatarPhotos/${mid}`]: null, [`wishes/${mid}`]: null, [`wishPhotos/${mid}`]: null, [`presence/${mid}`]: null, [`moderation/hidden/${mid}`]: null, [`luck/${mid}`]: null };
  const code = S.adminOnly?.codes?.[mid];
  if (code?.uid) patch[`authMap/${code.uid}`] = null;
  patch[`adminOnly/codes/${mid}`] = null;
  for (const gid of Object.keys(S.attempts || {})) patch[`attempts/${gid}/${mid}`] = null;
  await F.update(R(''), patch);
}
export async function adminSaveEvent(ev) { need(); await F.set(R('config/event'), ev); }
export async function adminSaveGame(id, g) { need(); await F.set(R(`config/games/${id}`), g); }
export async function adminDeleteGame(id) { need(); await F.remove(R(`config/games/${id}`)); }
export async function adminSavePrizes(prizes) { need(); await F.set(R('config/prizes'), prizes); }
export async function adminSeedDefaults() {
  need();
  await F.update(R('config'), { event: DEFAULTS.event, games: DEFAULTS.games, prizes: DEFAULTS.prizes });
  await F.update(R('state'), { locked: false });
}
export async function adminSetLocked(locked, message = '') {
  need();
  const v = { locked: !!locked };
  if (locked) v.lockedAt = F.serverTimestamp(); else v.lockedAt = null;
  if (message) v.message = message; else v.message = null;
  await F.update(R('state'), v);
}
export async function adminFinalize(snapshot) {
  need();
  await F.update(R(''), { final: { ...snapshot, at: F.serverTimestamp() }, 'state/locked': true, 'state/lockedAt': F.serverTimestamp() });
}
export async function adminClearFinal() { need(); await F.remove(R('final')); }
export async function adminHideWish(mid, hidden) { need(); await F.set(R(`moderation/hidden/${mid}`), hidden ? true : null); }
export async function adminDeleteWish(mid) { need(); await F.update(R(''), { [`wishes/${mid}`]: null, [`wishPhotos/${mid}`]: null }); }
export async function adminVoidAttempt(gid, mid, aid, voided) { need(); await F.set(R(`attempts/${gid}/${mid}/${aid}/voided`), voided ? true : null); }
export async function adminDeleteAttempt(gid, mid, aid) { need(); await F.remove(R(`attempts/${gid}/${mid}/${aid}`)); }

// Cho bộ kiểm tra bảo mật trong Admin dùng
export const _internals = () => ({ F, app, auth, db, storage, R });
