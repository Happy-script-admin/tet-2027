// Tiện ích dùng chung. Không dùng innerHTML với dữ liệu người dùng: mọi chuỗi đi qua textContent.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const pad2 = (n) => String(n).padStart(2, '0');

const SVG_NS = 'http://www.w3.org/2000/svg';
/** h('div.class#id', {onclick, style:{}, dataset:{}}, ...children) – tạo DOM an toàn. */
export function h(tag, attrs, ...kids) {
  let name = tag, cls = '', id = '';
  const m = /^([a-zA-Z0-9]+)((?:[.#][\w-]+)*)$/.exec(tag);
  if (m) {
    name = m[1];
    for (const t of m[2].match(/[.#][\w-]+/g) || []) t[0] === '.' ? (cls += ' ' + t.slice(1)) : (id = t.slice(1));
  }
  const svg = ['svg', 'g', 'path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon', 'defs', 'linearGradient', 'radialGradient', 'stop', 'mask', 'clipPath', 'use', 'text', 'tspan', 'filter', 'feTurbulence', 'feColorMatrix', 'pattern', 'image'].includes(name);
  const el = svg ? document.createElementNS(SVG_NS, name) : document.createElement(name);
  if (cls) el.setAttribute('class', cls.trim());
  if (id) el.id = id;
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs) || typeof attrs === 'string')) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', ((cls ? cls + ' ' : '') + v).trim());
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sv == null) continue; if (sk.startsWith('--')) el.style.setProperty(sk, String(sv)); else el.style[sk] = sv; } }
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'text') el.textContent = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) return c.forEach(add);
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
export function mount(el, ...kids) { clear(el); kids.forEach((k) => k && el.append(k)); return el; }

/** Dựng SVG tĩnh từ chuỗi do CHÍNH MÃ NGUỒN viết (không bao giờ truyền dữ liệu người dùng vào đây). */
export function svgFromString(str) {
  const t = document.createElement('template');
  t.innerHTML = str.trim();
  return t.content.firstElementChild;
}

export const fmtMoney = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(n || 0)) + 'đ';
export const fmtNum = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(n || 0));

// ───────── Múi giờ ─────────
const dtfCache = new Map();
function dtf(tz) {
  if (!dtfCache.has(tz)) dtfCache.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' }));
  return dtfCache.get(tz);
}
/** Tách mốc epoch thành các thành phần ngày giờ THEO múi giờ tz. */
export function zonedParts(ms, tz) {
  const o = {};
  for (const p of dtf(tz).formatToParts(new Date(ms))) o[p.type] = p.value;
  return { year: +o.year, month: +o.month, day: +o.day, hour: +o.hour % 24, minute: +o.minute, second: +o.second, weekday: o.weekday };
}
export function tzOffsetMs(ms, tz) {
  const p = zonedParts(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
/** Giờ địa phương trong tz -> epoch ms (xử lý đúng cả khi múi giờ có DST). */
export function zonedToEpoch(y, mo, d, hh, mm, tz) {
  const guess = Date.UTC(y, mo - 1, d, hh, mm);
  let t = guess - tzOffsetMs(guess, tz);
  t = guess - tzOffsetMs(t, tz);
  return t;
}
export function fmtZoned(ms, tz, style = 'full') {
  const p = zonedParts(ms, tz);
  const t = `${pad2(p.hour)}:${pad2(p.minute)}`;
  const d = `${pad2(p.day)}/${pad2(p.month)}/${p.year}`;
  if (style === 'time') return t;
  if (style === 'date') return d;
  if (style === 'short') return `${t} · ${pad2(p.day)}/${pad2(p.month)}`;
  return `${t} · ${d}`;
}
/** yyyy-MM-ddTHH:mm (cho <input type=datetime-local>) theo tz. */
export function toLocalInput(ms, tz) {
  const p = zonedParts(ms, tz);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`;
}
export function fromLocalInput(v, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || '');
  return m ? zonedToEpoch(+m[1], +m[2], +m[3], +m[4], +m[5], tz) : NaN;
}
export function fmtDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Chuỗi ngắn gọn: "2 ngày 3 giờ", "3 giờ 12 phút", "12 phút 5 giây". */
export function fmtDurText(ms) {
  const { d, h, m, s } = fmtDuration(ms);
  if (d) return `${d} ngày ${h} giờ`;
  if (h) return `${h} giờ ${m} phút`;
  return `${m} phút ${s} giây`;
}

// ───────── Ngẫu nhiên có hạt giống ─────────
export function hashStr(str) { // cyrb53
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
export function rng(seed) { // mulberry32
  let a = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(arr, rand = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Chuỗi ngẫu nhiên mật mã (dùng cho mã đăng nhập) – không dùng Math.random. */
export function cryptoString(len, alphabet) {
  const out = []; const limit = 256 - (256 % alphabet.length);
  while (out.length < len) {
    const buf = crypto.getRandomValues(new Uint8Array(len * 2));
    for (const b of buf) { if (b < limit && out.length < len) out.push(alphabet[b % alphabet.length]); }
  }
  return out.join('');
}

export function normalizeVN(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
}
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const graphemeSegmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;
const graphemes = (value) => graphemeSegmenter ? Array.from(graphemeSegmenter.segment(value), (part) => part.segment) : Array.from(value);
export function initials(name) {
  const words = String(name || '?').trim().split(/\s+/u).filter(Boolean);
  if (!words.length) return '?';
  const first = (word) => graphemes(word)[0] || '';
  return (words.length > 1 ? first(words[0]) + first(words[words.length - 1]) : graphemes(words[0]).slice(0, 2).join('')).toLocaleUpperCase('vi');
}
export function hueFor(key) { return hashStr(String(key)) % 360; }

// ───────── Ảnh ─────────
/** Thu nhỏ + nén ảnh người dùng chọn thành JPEG. EXIF xoay được xử lý bởi createImageBitmap. */
export async function compressImage(file, { maxSide = 1280, quality = 0.82, maxBytes = 0 } = {}) {
  if (!/^image\//.test(file.type)) throw new Error('Tệp không phải ảnh.');
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error('Không đọc được ảnh này. Hãy thử ảnh JPG hoặc PNG khác.'); }
  let side = maxSide, q = quality, blob;
  for (let i = 0; i < 8; i++) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', q));
    if (!maxBytes || blob.size <= maxBytes) break;
    q = Math.max(0.45, q - 0.1); side = Math.round(side * 0.85);
  }
  bmp.close?.();
  if (maxBytes && blob.size > maxBytes) throw new Error('Ảnh vẫn quá lớn sau khi nén.');
  return blob;
}
export const blobToDataURL = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });

// ───────── Lưu trữ cục bộ an toàn ─────────
export const store = {
  get(k, d = null) { try { const v = localStorage.getItem('hlx.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hlx.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
  del(k) { try { localStorage.removeItem('hlx.' + k); } catch { /* */ } },
};
export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches || store.get('reduceMotion', false);
export const vibrate = (p) => { if (store.get('haptics', true)) try { navigator.vibrate?.(p); } catch { /* */ } };
