// Máy chủ kiểm thử: phục vụ dự án, thay /js/fb.js bằng bản mô phỏng Firebase, và ÁP firebase/database.rules.json THẬT
// (bằng targaryen) cho từng đọc/ghi theo danh tính đăng nhập. Xem README.md.
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, extname, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
const require = createRequire(import.meta.url);
const targaryen = require('targaryen');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.md': 'text/plain; charset=utf-8' };

export function createHarness() {
  let rules = JSON.parse(readFileSync(join(ROOT, 'firebase/database.rules.json'), 'utf8'));
  let data = {}, users = new Map(), tokens = new Map(), uidSeq = 0, clockOffset = 0, pushSeq = 0;
  const listeners = new Map();   // lid -> {cid, path, auth, last}
  const streams = new Map();     // cid -> {res, disc:[]}
  const files = new Map();
  const now = () => Date.now() + clockOffset;

  const segs = (p) => String(p || '').split('/').filter(Boolean);
  const getAt = (root, p) => { let n = root; for (const s of segs(p)) { if (n == null || typeof n !== 'object') return null; n = n[s]; } return n === undefined ? null : n; };
  function setAt(root, p, v) {
    const s = segs(p); if (!s.length) return v == null ? {} : v;
    const out = Array.isArray(root) ? { ...root } : { ...(root || {}) }; let n = out;
    for (let i = 0; i < s.length - 1; i++) { n[s[i]] = (n[s[i]] && typeof n[s[i]] === 'object') ? { ...n[s[i]] } : {}; n = n[s[i]]; }
    if (v == null) delete n[s[s.length - 1]]; else n[s[s.length - 1]] = v;
    return prune(out);
  }
  function prune(o) { // Firebase không lưu nút rỗng
    if (o && typeof o === 'object') { for (const k of Object.keys(o)) { o[k] = prune(o[k]); if (o[k] == null || (typeof o[k] === 'object' && !Object.keys(o[k]).length)) delete o[k]; } }
    return o;
  }
  const resolveSV = (v) => { if (v && typeof v === 'object') { if (v['.sv'] === 'timestamp') return now(); const o = Array.isArray(v) ? [] : {}; for (const k of Object.keys(v)) o[k] = resolveSV(v[k]); return o; } return v; };
  const db = (t) => targaryen.database(rules, data, t);
  const authOf = (token) => { const a = token && tokens.get(token); return a ? { uid: a.uid, token: { email: a.email } } : null; };
  const perm = (msg) => Object.assign(new Error(msg || 'PERMISSION_DENIED: Permission denied'), { code: 'PERMISSION_DENIED' });

  function canRead(auth, path) { const t = now(); return db(t).as(auth).read('/' + segs(path).join('/'), t).allowed; }
  function write(auth, path, value) {
    value = resolveSV(value); const t = now();
    const r = db(t).as(auth).write('/' + segs(path).join('/'), value === undefined ? null : value, { now: t });
    if (!r.allowed) throw perm();
    data = setAt(data, path, value);
  }
  function update(auth, path, patch) {
    const t = now(); const ops = Object.entries(patch).map(([k, v]) => [[...segs(path), ...segs(k)].join('/'), resolveSV(v)]);
    const base = db(t).as(auth); // mọi đường dẫn được đánh giá trên dữ liệu TRƯỚC update (như Firebase)
    for (const [p, v] of ops) { const r = base.write('/' + p, v === undefined ? null : v, { now: t }); if (!r.allowed) throw perm(); }
    for (const [p, v] of ops) data = setAt(data, p, v);
  }
  function pushAll() {
    for (const [lid, l] of listeners) {
      const s = streams.get(l.cid); if (!s) continue;
      if (!canRead(l.auth, l.path)) { if (!l.denied) { l.denied = true; send(s, { lid, error: { code: 'PERMISSION_DENIED', message: 'PERMISSION_DENIED: Permission denied' } }); } continue; }
      l.denied = false;
      const v = getAt(data, l.path), js = JSON.stringify(v);
      if (js !== l.last) { l.last = js; send(s, { lid, value: v }); }
    }
  }
  const send = (s, o) => { try { s.res.write('data: ' + JSON.stringify(o) + '\n\n'); } catch { /* */ } };

  async function body(req) { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c); }
  const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };

  async function rpc(req, res) {
    const b = JSON.parse((await body(req)).toString() || '{}');
    const auth = authOf(b.token);
    try {
      switch (b.op) {
        case 'time': return json(res, 200, { now: now() });
        case 'signUp': {
          if (users.has(b.email)) return json(res, 200, { error: { code: 'auth/email-already-in-use', message: 'email in use' } });
          const uid = 'u' + (++uidSeq) + crypto.randomBytes(3).toString('hex'); users.set(b.email, { uid, password: b.password, email: b.email });
          const token = crypto.randomBytes(12).toString('hex'); tokens.set(token, { uid, email: b.email });
          return json(res, 200, { uid, email: b.email, token });
        }
        case 'signIn': {
          const u = users.get(b.email);
          if (!u || u.password !== b.password) return json(res, 200, { error: { code: 'auth/invalid-credential', message: 'invalid credential' } });
          const token = crypto.randomBytes(12).toString('hex'); tokens.set(token, { uid: u.uid, email: u.email });
          return json(res, 200, { uid: u.uid, email: u.email, token });
        }
        case 'me': { const a = b.token && tokens.get(b.token); return json(res, 200, a ? { uid: a.uid, email: a.email } : { none: true }); }
        case 'get': { if (!canRead(auth, b.path)) throw perm(); return json(res, 200, { value: getAt(data, b.path) }); }
        case 'set': write(auth, b.path, b.value); pushAll(); return json(res, 200, {});
        case 'update': update(auth, b.path, b.value); pushAll(); return json(res, 200, {});
        case 'listen': { listeners.set(b.lid, { cid: b.cid, path: b.path, auth, last: undefined }); pushAll(); return json(res, 200, {}); }
        case 'unlisten': listeners.delete(b.lid); return json(res, 200, {});
        case 'onDisconnect': { const s = streams.get(b.cid); if (s) s.disc.push({ auth, path: b.path, value: b.value }); return json(res, 200, {}); }
        default: return json(res, 400, { error: { code: 'bad-op', message: b.op } });
      }
    } catch (e) { return json(res, 200, { error: { code: e.code || 'error', message: e.message } }); }
  }

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'); const p = decodeURIComponent(u.pathname);
    if (p === '/__rtdb/rpc' && req.method === 'POST') return rpc(req, res);
    if (p === '/__rtdb/stream') {
      const cid = u.searchParams.get('cid');
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); res.write(': ok\n\n');
      const s = { res, disc: [] }; streams.set(cid, s); pushAll(); // listen có thể đến trước khi luồng SSE mở xong
      req.on('close', () => { streams.delete(cid); for (const [lid, l] of listeners) if (l.cid === cid) listeners.delete(lid); for (const d of s.disc) { try { write(d.auth, d.path, d.value); } catch { /* */ } } pushAll(); });
      return;
    }
    if (p.startsWith('/__rtdb/storage/')) { // mô phỏng Storage tối thiểu: chỉ chủ uid được ghi vào wishes/<uid>/
      const key = p.slice('/__rtdb/storage/'.length); const auth = authOf(u.searchParams.get('token'));
      if (req.method === 'PUT') { const m = /^wishes\/([^/]+)\//.exec(key); if (!auth || !m || m[1] !== auth.uid) return json(res, 403, { error: 'denied' }); files.set(key, await body(req)); return json(res, 200, {}); }
      const f = files.get(key); if (!f) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': 'image/jpeg' }); return res.end(f);
    }
    if (p.startsWith('/__test/')) {
      const b = req.method === 'POST' ? JSON.parse((await body(req)).toString() || '{}') : {};
      if (p === '/__test/reset') { rules = JSON.parse(readFileSync(join(ROOT, 'firebase/database.rules.json'), 'utf8')); data = b.data || {}; users = new Map(); tokens = new Map(); clockOffset = 0; for (const [e, pw] of Object.entries(b.users || {})) { const uid = 'u' + (++uidSeq); users.set(e, { uid, password: pw, email: e }); } pushAll(); return json(res, 200, { users: Object.fromEntries([...users].map(([e, x]) => [e, x.uid])) }); }
      if (p === '/__test/raw') { if (b.data) { data = b.data; pushAll(); } return json(res, 200, { data }); }
      if (p === '/__test/user') { const x = users.get(b.email); return json(res, 200, { uid: x?.uid || null }); }
      if (p === '/__test/clock') { clockOffset = b.now != null ? b.now - Date.now() : (b.offset || 0); pushAll(); return json(res, 200, { now: now() }); }
      return json(res, 404, {});
    }
    // tĩnh
    let f = p === '/' ? '/index.html' : p;
    if (f === '/js/fb.js') f = '/tests/harness/mock-fb.js';
    const abs = normalize(join(ROOT, f));
    if (!abs.startsWith(ROOT) || abs.includes('node_modules/.bin') || !existsSync(abs) || statSync(abs).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'content-type': MIME[extname(abs)] || 'application/octet-stream', 'cache-control': 'no-store' });
    let out = readFileSync(abs);
    if (f === '/js/config.js') out = Buffer.from(out.toString().replace('PASTE_API_KEY_HERE', 'test-api-key').replace('PASTE_APP_ID_HERE', 'test-app-id')); // chỉ khi chạy harness
    res.end(out);
  });
  return { server, now: () => now(), raw: () => data };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +(process.argv[process.argv.indexOf('--port') + 1] || 8787);
  createHarness().server.listen(port, () => console.log('Harness: http://localhost:' + port));
}
