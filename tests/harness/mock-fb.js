// Bản mô phỏng Firebase SDK chạy trong trình duyệt, nói chuyện với tests/harness/server.mjs. Cùng tên export với vendor/firebase.js.
const rpc = async (o) => { const r = await fetch('/__rtdb/rpc', { method: 'POST', body: JSON.stringify(o) }); const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error.message), { code: j.error.code }); return j; };
const norm = (p) => String(p || '').split('/').filter(Boolean).join('/');
const cid = Math.random().toString(36).slice(2);
let es = null; const handlers = new Map(); let lseq = 0;
function stream() {
  if (es) return;
  es = new EventSource('/__rtdb/stream?cid=' + cid);
  es.onmessage = (m) => { const d = JSON.parse(m.data); const h = handlers.get(d.lid); if (!h) return; if (d.error) h.err?.(Object.assign(new Error(d.error.message), { code: d.error.code })); else h.ok(snap(d.value)); };
}
const snap = (v) => ({ val: () => (v === undefined ? null : v), exists: () => v != null, key: null });

const apps = new Map();
export function initializeApp(config, name = '[DEFAULT]') { const app = { config, name, token: null, user: null, authCbs: new Set() }; apps.set(name, app); app.stored = name === '[DEFAULT]'; return app; }
export async function deleteApp(app) { apps.delete(app.name); }
export function getAuth(app) {
  if (app._auth) return app._auth;
  const a = { app, get currentUser() { return app.user; } };
  app._auth = a;
  if (app.stored) { const t = localStorage.getItem('mock.token'); if (t) { app.token = t; rpc({ op: 'me', token: t }).then((j) => { if (!j.none) { app.user = { uid: j.uid, email: j.email }; } fire(app); }).catch(() => fire(app)); app._pending = true; } }
  return a;
}
const fire = (app) => { app._pending = false; app.authCbs.forEach((cb) => cb(app.user)); };
export const browserLocalPersistence = {};
export async function setPersistence() {}
export function onAuthStateChanged(auth, cb) { const app = auth.app; app.authCbs.add(cb); if (!app._pending) queueMicrotask(() => cb(app.user)); return () => app.authCbs.delete(cb); }
function session(app, j) { app.token = j.token; app.user = { uid: j.uid, email: j.email }; if (app.stored) localStorage.setItem('mock.token', j.token); fire(app); return { user: app.user }; }
export async function signInWithEmailAndPassword(auth, email, password) { return session(auth.app, await rpc({ op: 'signIn', email, password })); }
export async function createUserWithEmailAndPassword(auth, email, password) { return session(auth.app, await rpc({ op: 'signUp', email, password })); }
export async function signOut(auth) { const app = auth.app; app.token = null; app.user = null; if (app.stored) localStorage.removeItem('mock.token'); fire(app); }

export function getDatabase(app) { return { app }; }
export function ref(db, path) { const p = norm(path); return { db, path: p, key: p.split('/').pop() || null, toString: () => '/' + p }; }
const tok = (r) => r.db.app.token;
export async function get(r) { const j = await rpc({ op: 'get', token: tok(r), path: r.path }); return snap(j.value); }
export async function set(r, value) { await rpc({ op: 'set', token: tok(r), path: r.path, value: value === undefined ? null : value }); }
export async function update(r, value) { await rpc({ op: 'update', token: tok(r), path: r.path, value }); }
export async function remove(r) { await set(r, null); }
export function push(r, value) {
  const key = '-' + Date.now().toString(36) + (++lseq).toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 5);
  const child = ref(r.db, r.path + '/' + key);
  const p = value === undefined ? Promise.resolve(child) : set(child, value).then(() => child);
  return Object.assign(p, child);
}
export function onValue(r, ok, err) {
  if (r.path === '.info/serverTimeOffset') { fetch('/__rtdb/rpc', { method: 'POST', body: JSON.stringify({ op: 'time' }) }).then((x) => x.json()).then((j) => ok(snap(j.now - Date.now()))); return () => {}; }
  if (r.path === '.info/connected') { queueMicrotask(() => ok(snap(true))); return () => {}; }
  stream(); const lid = 'l' + (++lseq) + cid; handlers.set(lid, { ok, err });
  rpc({ op: 'listen', token: tok(r), cid, lid, path: r.path }).catch((e) => err?.(e));
  return () => { handlers.delete(lid); rpc({ op: 'unlisten', lid }).catch(() => {}); };
}
export const onChildAdded = onValue;
export function onDisconnect(r) { const reg = (value) => rpc({ op: 'onDisconnect', token: tok(r), cid, path: r.path, value }); stream(); return { set: (v) => reg(v), remove: () => reg(null) }; }
export const serverTimestamp = () => ({ '.sv': 'timestamp' });
export const runTransaction = async (r, fn) => { const cur = (await get(r)).val(); const nv = fn(cur); await set(r, nv); return { committed: true, snapshot: snap(nv) }; };
export const query = (r) => r; export const orderByChild = () => null; export const limitToLast = () => null;

export function getStorage(app) { return { app }; }
export const sRef = (st, path) => ({ st, path });
export async function uploadBytes(r, blob) { const x = await fetch(`/__rtdb/storage/${r.path}?token=${r.st.app.token}`, { method: 'PUT', body: blob }); if (!x.ok) throw Object.assign(new Error('storage/unauthorized'), { code: 'storage/unauthorized' }); return {}; }
export async function getDownloadURL(r) { return `https://firebasestorage.googleapis.com/v0/b/test/o/${encodeURIComponent(r.path)}?alt=media&token=t`; }
export async function deleteObject() {}
