// Tìm lộc ẩn – 12 phong bao nhỏ giấu trong khung cảnh phố Tết. 75 giây, tìm càng sớm càng nhiều điểm.
import { h, rng, clamp } from '../util.js';
import { clampLuck } from '../luck.js';

export const DURATION = 75000;
export const COUNT = 12;
export const MAX_SCORE = COUNT * 50;
export const ASPECT = 1.25;            // cao / rộng của ảnh nền (4:5)
export const WRONG = 5;
export const RADAR_COST = 10;
export const COOLDOWN = 250;
export const tapRadius = (base, luck = 0) => base * clamp(1 + (clampLuck(luck) / 100) * 0.75, 0.2, 1.75);

/** Vị trí 12 phong bao theo seed, toạ độ chuẩn hoá (x: 0..1 theo bề rộng, y: 0..1 theo bề cao). Cách nhau tối thiểu, tránh mép. */
export function place(seed) {
  const r = rng(seed + ':hunt'); const pts = []; let guard = 0;
  while (pts.length < COUNT && guard++ < 5000) {
    const x = 0.08 + r() * 0.84; const y = 0.11 + r() * 0.8; const rot = Math.round((r() - 0.5) * 50);
    const gap = guard > 3000 ? 0.09 : 0.16;
    if (pts.every((p) => Math.hypot((p.x - x), (p.y - y) * ASPECT) >= gap)) pts.push({ x, y, rot, ox: (r() - 0.5) * 0.13, oy: (r() - 0.5) * 0.1 });
  }
  return pts;
}
export const foundPoints = (remainMs) => 35 + Math.ceil((15 * clamp(remainMs, 0, DURATION)) / DURATION);
export const scoreOf = ({ found, wrong, radar }) => Math.max(0, found.reduce((s, ms) => s + foundPoints(ms), 0) - wrong * WRONG - radar * RADAR_COST);

export default {
  id: 'hunt',
  maxScore: MAX_SCORE,
  rules: [
    'Trong khung cảnh phố Tết có 12 phong bao lì xì bé xíu đang trốn. Chạm vào chỗ bạn thấy để nhặt.',
    'Bạn có 75 giây. Chạm nhầm sẽ bị trừ 5 điểm (các cú chạm liên tiếp trong chớp mắt được bỏ qua).',
    'Bí quá, bấm “Ra-đa” (−10 điểm) để khoanh vùng một phong bao gần chỗ bạn vừa chạm nhất; mỗi phong bao chỉ có một lần ra-đa.',
  ],
  scoring: ['Tìm thấy: 35 + 15 × (giây còn lại / 75) điểm, làm tròn lên (tối đa 50 mỗi phong bao).', 'Chạm nhầm −5, ra-đa −10. Điểm cuối không thấp hơn 0. Tối đa 600 điểm cho 12 phong bao.'],
  create(ctx) {
    const { root } = ctx;
    const spots = place(ctx.seed);
    const got = new Set(); const radared = new Set();
    const foundAt = []; let wrong = 0; let radar = 0; let over = false; let t0 = 0; let raf = 0; let lastWrong = -1e9; let last = { x: 0.5, y: 0.5 };
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    if (ctx.reduceMotion) root.classList.add('rm');

    const fEl = h('b', `0/${COUNT}`); const sEl = h('b', '0'); const tEl = h('b', String(DURATION / 1000));
    const tChip = h('div.g-chip.col', h('span.g-chip-l', 'Còn lại'), tEl);
    const fill = h('i.g-hunt-barfill');
    const getImageAsset = (key) => ctx.assetUrl?.(key) || ctx.asset(key);
    const bgSrc = getImageAsset('hunt_bg'); const itemSrc = getImageAsset('hunt_item');
    const bgEl = h('img.g-hunt-bg', { src: bgSrc, alt: '', draggable: 'false' });
    const loadingText = h('p.g-hunt-loading-text', 'Đang tải khung cảnh Tết…');
    const retryBtn = h('button.btn.paper', { type: 'button', hidden: true }, 'Thử tải lại');
    const loadingEl = h('div.g-hunt-loading', loadingText, retryBtn);
    const stage = h('div.g-hunt-stage', { role: 'application', 'aria-label': 'Khung cảnh phố Tết, chạm để tìm phong bao' }, bgEl);
    const items = spots.map((p) => {
      const el = h('img.g-hunt-item', { src: itemSrc, alt: '', draggable: 'false', style: { left: (p.x * 100) + '%', top: (p.y * 100) + '%', '--rot': p.rot + 'deg' } });
      stage.append(el); return el;
    });
    stage.append(loadingEl);
    let ready = false; let loadAttempt = 0;
    const radarBtn = h('button.btn.paper', { type: 'button', disabled: true, onclick: () => useRadar() }, `Ra-đa (−${RADAR_COST})`);
    root.append(h('div.g-game.g-hunt',
      h('div.g-hud.three', h('div.g-chip.col', h('span.g-chip-l', 'Tìm thấy'), fEl), h('div.g-chip.col', h('span.g-chip-l', 'Điểm'), sEl), tChip),
      h('div.g-hunt-bar', fill),
      h('div.g-hunt-wrap', stage),
      h('div.g-hunt-actions', radarBtn)));

    const total = () => scoreOf({ found: foundAt, wrong, radar });
    const showScore = () => { const raw = foundAt.reduce((s, ms) => s + foundPoints(ms), 0) - wrong * WRONG - radar * RADAR_COST; sEl.textContent = String(raw); sEl.classList.remove('pop'); void sEl.offsetWidth; sEl.classList.add('pop'); };
    const remain = () => DURATION - (performance.now() - t0);
    function fit() {
      const W = root.clientWidth || 360; const Hh = (root.clientHeight || 640) - 56 - 12 - 70 - 30;
      const w = Math.floor(clamp(Math.min(W - 24, Hh / ASPECT), 200, 640));
      stage.style.width = w + 'px'; stage.style.height = Math.round(w * ASPECT) + 'px';
      const sz = Math.round(w * 0.075); stage.style.setProperty('--sz', sz + 'px');
    }
    const onResize = () => fit();

    function waitForImage(img) {
      return new Promise((resolve, reject) => {
        const cleanup = () => {
          img.removeEventListener('load', onLoad);
          img.removeEventListener('error', onError);
        };
        const decode = () => {
          if (!img.naturalWidth) { cleanup(); reject(new Error('Ảnh không hợp lệ')); return; }
          cleanup();
          if (typeof img.decode === 'function') img.decode().then(resolve, reject);
          else resolve();
        };
        const onLoad = () => decode();
        const onError = () => { cleanup(); reject(new Error('Không tải được ảnh')); };
        if (img.complete) decode();
        else {
          img.addEventListener('load', onLoad, { once: true });
          img.addEventListener('error', onError, { once: true });
        }
      });
    }

    async function loadScene() {
      const attempt = ++loadAttempt;
      ready = false;
      stage.classList.remove('ready');
      loadingText.textContent = 'Đang tải khung cảnh Tết…';
      retryBtn.hidden = true;
      radarBtn.disabled = true;
      try {
        await Promise.all([waitForImage(bgEl), ...items.map(waitForImage)]);
        if (over || attempt !== loadAttempt) return;
        ready = true;
        stage.classList.add('ready');
        loadingEl.remove();
        radarBtn.disabled = false;
        // Chỉ bắt đầu tính giờ sau khi toàn bộ hình đã tải và giải mã xong.
        t0 = performance.now();
        raf = requestAnimationFrame(loop);
      } catch {
        if (over || attempt !== loadAttempt) return;
        loadingText.textContent = 'Chưa tải được hình ảnh. Hãy kiểm tra mạng rồi thử lại.';
        retryBtn.hidden = false;
      }
    }

    function retryScene() {
      if (over) return;
      const bust = (src) => {
        const u = new URL(src, document.baseURI);
        u.searchParams.set('retry', String(Date.now()));
        return u.href;
      };
      bgEl.src = bust(bgSrc);
      const itemRetrySrc = bust(itemSrc);
      items.forEach((img) => { img.src = itemRetrySrc; });
      loadScene();
    }

    function fx(text, x, y, cls) {
      const el = h('span.g-fx.g-hunt-fx' + (cls ? '.' + cls : ''), { style: { left: x * 100 + '%', top: y * 100 + '%' } }, text); stage.append(el);
      const a = el.animate([{ transform: 'translate(-50%,-10px)', opacity: 1 }, { transform: 'translate(-50%,-56px)', opacity: 0 }], { duration: ctx.reduceMotion ? 300 : 850, easing: 'ease-out' }); a.onfinish = () => el.remove();
    }
    function onTap(e) {
      if (over || !ready) return;
      const r = stage.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      last = { x, y };
      const rad = tapRadius(Math.max(24, r.width * 0.075), ctx.luck); let hit = -1; let best = Infinity;
      spots.forEach((p, i) => { if (got.has(i)) return; const d = Math.hypot((p.x - x) * r.width, (p.y - y) * r.height); if (d <= rad && d < best) { best = d; hit = i; } });
      const now = performance.now();
      if (hit >= 0) {
        got.add(hit); const rem = remain(); foundAt.push(rem); items[hit].classList.add('found');
        fEl.textContent = `${got.size}/${COUNT}`; showScore(); fx('+' + foundPoints(rem), spots[hit].x, spots[hit].y, 'good'); ctx.vibrate(15);
        stage.querySelector('.g-hunt-ring')?.remove();
        if (got.size >= COUNT) end('đủ');
        return;
      }
      if (now - lastWrong < COOLDOWN) return;
      lastWrong = now; wrong++; showScore(); fx('−' + WRONG, x, y, 'bad'); ctx.vibrate(20);
      const m = h('i.g-hunt-miss', { style: { left: x * 100 + '%', top: y * 100 + '%' } }); stage.append(m); later(() => m.remove(), 500);
    }
    function useRadar() {
      if (over || !ready) return;
      const pool = spots.map((p, i) => ({ p, i })).filter(({ i }) => !got.has(i) && !radared.has(i));
      if (!pool.length) { radarBtn.disabled = true; return; }
      pool.sort((a, b) => Math.hypot(a.p.x - last.x, (a.p.y - last.y) * ASPECT) - Math.hypot(b.p.x - last.x, (b.p.y - last.y) * ASPECT));
      const { p, i } = pool[0]; radared.add(i); radar++; showScore();
      stage.querySelector('.g-hunt-ring')?.remove();
      const d = 0.25 * clamp(1 + (clampLuck(ctx.luck) / 100) * 0.4, 0.5, 1.5); const ring = h('i.g-hunt-ring', { style: { left: (p.x + p.ox) * 100 + '%', top: (p.y + p.oy) * 100 + '%', width: d * 100 + '%' } });
      stage.append(ring); later(() => ring.remove(), 4500); ctx.vibrate(10);
      if (radar >= COUNT) radarBtn.disabled = true;
    }
    function end(why) {
      if (over) return; over = true; cancelAnimationFrame(raf); radarBtn.disabled = true;
      spots.forEach((p, i) => { if (!got.has(i)) items[i].classList.add('reveal'); });
      const score = total();
      later(() => ctx.finish(score, `${got.size}/${COUNT} tìm thấy · ${wrong} chạm nhầm · ${radar} ra-đa${why === 'time' ? ' · hết giờ' : ''}`), why === 'time' ? 1500 : 800);
    }
    function loop() {
      if (over || !ready) return;
      const r = remain(); tEl.textContent = String(Math.max(0, Math.ceil(r / 1000))); fill.style.transform = `scaleX(${clamp(r / DURATION, 0, 1).toFixed(4)})`; tChip.classList.toggle('warn', r < 10000);
      if (r <= 0) return end('time');
      raf = requestAnimationFrame(loop);
    }
    return {
      start() {
        fit();
        addEventListener('resize', onResize);
        stage.addEventListener('click', onTap);
        retryBtn.addEventListener('click', retryScene);
        loadScene();
      },
      destroy() {
        over = true; ready = false; loadAttempt++;
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout); timers.clear();
        removeEventListener('resize', onResize);
        stage.removeEventListener('click', onTap);
        retryBtn.removeEventListener('click', retryScene);
        root.replaceChildren();
      },
    };
  },
};
