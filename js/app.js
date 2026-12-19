// Vỏ ứng dụng: khởi tạo Firebase, định tuyến theo hash, cổng bảo vệ trang, thanh điều hướng.
import * as DB from './db.js';
import { S, onStore, isConfigured } from './db.js';
import { h, $, clear, store } from './util.js';
import { icon, toast } from './ui.js';

const view = $('#view');
const tabbar = $('#tabbar');
const splash = $('#splash');

const PAGES = {
  login: { load: () => import('./pages/login.js'), bare: true },
  wish: { load: () => import('./pages/wish.js'), bare: true },
  home: { load: () => import('./pages/home.js'), tab: 'home', noPad: true },
  mailbox: { load: () => import('./pages/mailbox.js'), tab: 'mailbox', noPad: true },
  games: { load: () => import('./pages/games.js'), tab: 'games' },
  game: { load: () => import('./pages/game.js?v=20261219-lucky'), bare: true },
  rank: { load: () => import('./pages/rank.js'), tab: 'rank' },
  settings: { load: () => import('./pages/settings.js'), tab: 'settings' },
  rules: { load: () => import('./pages/rules.js'), bare: true },
  admin: { load: () => import('./pages/admin.js'), bare: true, admin: true },
};
const TABS = [
  ['home', 'Trang chủ', 'home'], ['mailbox', 'Hộp thư', 'mail'], ['games', 'Chơi', 'play'], ['rank', 'Xếp hạng', 'rank'], ['settings', 'Cài đặt', 'settings'],
];

export const nav = (path, replace = false) => {
  const target = path.startsWith('#') ? path : '#/' + path.replace(/^\//, '');
  if (location.hash === target) { render(); return; }
  if (replace) location.replace(target); else location.hash = target;
};

let current = null;      // { name, key, page, destroy }
let rendering = 0;

function parse() {
  const m = /^#\/([\w-]*)\/?(.*)$/.exec(location.hash) || [];
  return { name: m[1] || '', args: (m[2] || '').split('/').filter(Boolean) };
}

/** Quyết định trang hiển thị thật sự dựa trên trạng thái đăng nhập/lời chúc. */
function guard({ name, args }) {
  if (!isConfigured()) return { name: 'setup', args: [] };
  if (name === 'admin') return { name, args };
  const s = S.session;
  if (!s) return { name: 'login', args: [] };
  if (s.isAdmin && !s.mid) return { name: 'admin', args: [] };
  if (!DB.allLoaded() && !S.syncError) return { name: '__loading', args: [] };
  if (S.syncError && !S.loaded.members) return { name: '__blocked', args: [] };
  if (!DB.myWish() && name !== 'rules') return { name: 'wish', args: [] };
  if (!PAGES[name] || name === 'login') return { name: 'home', args: [] };
  return { name, args };
}

async function render() {
  const my = ++rendering;
  const target = guard(parse());
  const key = target.name + '/' + target.args.join('/');
  if (current && current.key === key) { updateChrome(target.name); return; }
  if (current) {
    view.firstElementChild?.classList.add('leaving');
    await new Promise((r) => setTimeout(r, 140));
    if (my !== rendering) return;
    try { current.destroy?.(); } catch (e) { console.error(e); }
    current = null;
  }
  clear(view);
  let page;
  try {
    if (target.name === 'setup') page = (await import('./pages/setup.js')).default({ nav, S, DB, args: [] });
    else if (target.name === '__loading') page = { el: h('div.page.bare.center', { style: { paddingTop: '30vh' } }, h('span.seal', 'L'), h('p.muted', { style: { marginTop: '16px' } }, 'Đang mở phong bao', h('span.loading-dots', { 'aria-hidden': 'true' }, '...'))) };
    else if (target.name === '__blocked') page = blocked();
    else { const mod = await PAGES[target.name].load(); if (my !== rendering) return; page = mod.default({ nav, S, DB, args: target.args }); }
  } catch (e) {
    console.error(e);
    page = { el: h('div.page.bare', h('h2.title-l', 'Ôi, có lỗi rồi'), h('p.muted', String(e.message || e)), h('button.btn', { onclick: () => location.reload() }, 'Tải lại')) };
  }
  if (my !== rendering) { page.destroy?.(); return; }
  current = { key, name: target.name, destroy: page.destroy };
  view.append(page.el);
  updateChrome(target.name);
  window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
  document.title = 'HAPPY LỘC XUÂN · Tết Đinh Mùi 2027';
  if (target.name !== location.hash.replace(/^#\//, '').split('/')[0] && !['setup', '__loading', '__blocked'].includes(target.name)) history.replaceState(null, '', '#/' + target.name);
}

function blocked() {
  const e = S.syncError;
  return { el: h('div.page.bare', h('h2.title-l', 'Chưa vào được'),
    h('p.muted', 'Tài khoản này chưa được kích hoạt hoặc đã bị khóa, hoặc Firebase Rules chưa được cài. Hãy nhắn cho chủ xị nhé.'),
    h('p.small.muted', `(${e?.code || 'lỗi'} · ${e?.path || ''})`),
    h('button.btn.paper', { onclick: async () => { await DB.logout(); nav('login'); } }, 'Đăng xuất')) };
}

function updateChrome(name) {
  const p = PAGES[name];
  const show = !!(p && p.tab && S.session?.mid);
  tabbar.classList.toggle('hide', !show);
  if (!tabbar.firstChild) {
    TABS.forEach(([id, label, ic]) => tabbar.append(h('a', { href: '#/' + id, dataset: { tab: id }, 'aria-label': label }, icon(ic), h('span', label))));
  }
  for (const a of tabbar.children) { const on = a.dataset.tab === (p?.tab || ''); a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
  document.body.classList.toggle('no-tabs', !show);
}

// Báo chấm đỏ ở tab Chơi khi có trò đang mở mà mình còn lượt
function refreshBadges() {
  const t = tabbar.querySelector('[data-tab="games"]'); if (!t) return;
  const now = DB.serverNow();
  const mid = S.session?.mid;
  const open = mid && !S.state.locked && Object.entries(S.config.games).some(([id, g]) => g.enabled !== false && now >= g.openAt && now <= g.closeAt && DB.attemptsLeft(id) > 0);
  t.querySelector('.dot')?.remove();
  if (open) t.append(h('i.dot'));
}

let netEl = null;
function refreshNet() {
  const off = S.session && S.ready && !S.online && S.loaded.config;
  if (off && !netEl) { netEl = h('div.net', { role: 'status' }, 'Mất kết nối – đang thử lại…'); document.body.append(netEl); }
  else if (!off && netEl) { netEl.remove(); netEl = null; }
}

function applyPrefs() {
  document.documentElement.classList.toggle('reduce-motion', !!store.get('reduceMotion', false));
}

async function boot() {
  applyPrefs();
  addEventListener('hashchange', render);
  if (!isConfigured()) { await render(); hideSplash(); return; }
  try { DB.init(); } catch (e) { console.error(e); }
  onStore((keys) => {
    if (keys.some((k) => ['session', 'wishes', 'members', 'config', 'state', 'attempts', 'luck', 'error'].includes(k))) {
      const g = guard(parse());
      if (!current || current.key !== g.name + '/' + g.args.join('/')) render();
    }
    if (keys.includes('online')) refreshNet();
    if (keys.some((k) => ['attempts', 'config', 'state', 'session'].includes(k))) refreshBadges();
  });
  DB.onAuth();
  // Chờ phiên đăng nhập (đã lưu) được khôi phục
  await new Promise((res) => { const un = onStore(() => { if (S.ready) { un(); res(); } }); setTimeout(res, 6000); if (S.ready) { un(); res(); } });
  await render();
  hideSplash();
  setInterval(refreshBadges, 20000);
}
function hideSplash() { splash.classList.add('out'); setTimeout(() => splash.remove(), 600); }

boot().catch((e) => { console.error(e); hideSplash(); toast('Không khởi động được: ' + e.message, 'bad'); });
window.addEventListener('error', (e) => console.error('[lỗi]', e.message));
