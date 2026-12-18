import crypto from 'node:crypto';
import puppeteer from 'puppeteer-core';
import { createHarness } from '../harness/server.mjs';
import { DEFAULTS, OPTIONS } from '../../js/config.js';

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const credsFor = (code) => { const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^LOC(?=.{10}$)/, ''); return { email: sha('hlx:id:v1:' + c).slice(0, 24) + '@' + OPTIONS.emailDomain, password: sha('hlx:pw:v1:' + c) }; };
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => { let s = ''; for (let i = 0; i < 10; i++) s += ALPHA[crypto.randomInt(ALPHA.length)]; return `LOC-${s.slice(0, 5)}-${s.slice(5)}`; };

export async function startEnv() {
  const h = createHarness();
  await new Promise((r) => h.server.listen(0, r));
  const base = 'http://localhost:' + h.server.address().port;
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const api = async (p, body = {}) => (await fetch(base + '/__test/' + p, { method: 'POST', body: JSON.stringify(body) })).json();
  const env = { base, browser, api, server: h, pages: [] };

  /** Dựng CSDL mẫu: admin + thành viên (có mã) + cấu hình sự kiện tương đối so với "bây giờ" của server. */
  env.seed = async ({ names = ['An', 'Bình', 'Chi'], wishes = true, games = 'live', locked = false } = {}) => {
    const members = names.map((name, i) => ({ mid: 'm' + String(i + 1).padStart(2, '0'), name, code: newCode() }));
    const admin = { email: 'admin@test.vn', password: 'adminpass1' };
    const usersIn = { [admin.email]: admin.password }; for (const m of members) { const c = credsFor(m.code); usersIn[c.email] = c.password; }
    const { users } = await api('reset', { users: usersIn });
    const now = h.now(); const H = 3600000;
    const data = { admins: { [users[admin.email]]: true }, authMap: {}, adminOnly: { codes: {} }, members: {}, wishes: {}, state: { locked } };
    members.forEach((m, i) => {
      const uid = users[credsFor(m.code).email]; m.uid = uid;
      data.authMap[uid] = m.mid; data.members[m.mid] = { name: m.name, createdAt: now - 5 * H }; data.adminOnly.codes[m.mid] = { code: m.code, uid, at: now };
      if (wishes && (wishes === 'all' || i > 0)) {
        data.wishes[m.mid] = { text: ['Chúc cả nhà năm mới an khang thịnh vượng, vạn sự như ý, tiền vào như nước, tình duyên rộn ràng nhé!', 'Năm mới vui khỏe, tiền vào như nước.', 'Chúc mọi người một năm Đinh Mùi thật nhiều niềm vui, bớt deadline, thêm lương thưởng và luôn có nhau bên cạnh.'][i % 3], name: m.name, updatedAt: now - i * H };
        if (i % 2 === 0 && i > 0) data.wishes[m.mid].photo = { kind: 'storage', path: `wishes/${uid}/a.jpg`, url: `https://firebasestorage.googleapis.com/v0/b/test/o/wishes%2F${uid}%2Fa.jpg?alt=media&token=t`, rev: 1 };
      }
    });
    const g = JSON.parse(JSON.stringify(DEFAULTS.games)); const ids = Object.keys(g);
    ids.forEach((id, i) => { const open = games === 'live' ? (i < 3 ? now - H : now + (i - 2) * 20 * H) : now + (i + 1) * 20 * H; g[id].openAt = open; g[id].closeAt = open + 30 * H; });
    data.config = { event: { ...DEFAULTS.event, startAt: games === 'live' ? now - 2 * H : now + 40 * H, endAt: now + 90 * H }, games: g, prizes: DEFAULTS.prizes };
    await api('raw', { data });
    return { admin: { ...admin, uid: users[admin.email] }, members, now };
  };
  env.page = async (w = 390, hgt = 844, { mobile = true } = {}) => {
    const ctx = await (browser.createBrowserContext ? browser.createBrowserContext() : browser.createIncognitoBrowserContext()); // mỗi trang một hồ sơ riêng (localStorage không dùng chung)
    const page = await ctx.newPage();
    await page.setViewport({ width: w, height: hgt, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile });
    const errors = []; page.errors = errors;
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' <- ')));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR_FAILED|firebasestorage/.test(m.text())) errors.push('console: ' + m.text()); });
    page.on('response', (r) => { if (r.status() >= 400 && !/firebasestorage/.test(r.url())) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.setRequestInterception(true);
    page.on('request', (rq) => { const u = rq.url(); if (u.startsWith('https://firebasestorage.googleapis.com/')) { rq.respond({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#a3281f"/><circle cx="2" cy="1.5" r=".8" fill="#d8bd7a"/></svg>' }); } else if (/^https?:\/\/(?!localhost)/.test(u)) rq.abort(); else rq.continue(); });
    await page.goto(base + '/', { waitUntil: 'load' });
    env.pages.push(page);
    return page;
  };
  env.login = async (page, code) => {
    await page.bringToFront();
    await page.waitForFunction(() => !!document.querySelector('input.code'), { polling: 150, timeout: 15000 });
    await page.type('input.code', code);
    await page.click('.login-card button[type=submit]');
  };
  env.close = async () => { await browser.close(); h.server.close(); h.server.closeAllConnections?.(); };
  return env;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
