// Bầu trời sống: màu trời, sao, mây, mặt trời, mặt trăng đều được tính từ thời điểm + vị trí thật (astro.js).
import { skyAt, skyColors, nightness, dayPhaseName, sunPosition, sunEvents, moonEvents } from './astro.js';
import { h, svgFromString, rng, clamp, lerp, prefersReducedMotion } from './util.js';
import { asset } from './assets.js';

const SPAN = 110; // nửa bề rộng bầu trời hiển thị: ±110° quanh hướng Nam

export function moonSVG(fraction, size = 60) {
  const R = 28, k = fraction, rx = Math.abs(2 * k - 1) * R;
  const sweep = k < 0.5 ? 0 : 1;
  const lit = k > 0.995 ? `<circle r="${R}"/>` : k < 0.004 ? '' : `<path d="M0 ${-R}A${R} ${R} 0 0 1 0 ${R}A${rx.toFixed(2)} ${R} 0 0 ${sweep} 0 ${-R}Z"/>`;
  const el = svgFromString(`<svg viewBox="-32 -32 64 64" width="${size}" height="${size}" aria-hidden="true">
    <defs><clipPath id="mclip${size}"><circle r="${R}"/></clipPath></defs>
    <circle r="${R}" class="moon-dark"/>
    <g class="moon-lit" clip-path="url(#mclip${size})">${lit}</g>
    <g clip-path="url(#mclip${size})" class="moon-maria"><circle cx="-8" cy="-9" r="6"/><circle cx="9" cy="6" r="8"/><circle cx="-5" cy="14" r="4"/><circle cx="13" cy="-13" r="3.4"/></g>
    <circle r="${R}" fill="none" class="moon-rim"/></svg>`);
  return el;
}

const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function createSky({ getTime, getPlace, interactive = false } = {}) {
  const canvas = h('canvas.sky-canvas', { 'aria-hidden': 'true' });
  const sun = h('div.sky-body.sun', h('div.sun-disc'));
  const moonHost = h('div.sky-body.moon');
  const hills = svgFromString(`<svg class="sky-hills" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
    <path class="h1" d="M0 70 C40 40 80 52 120 60 S200 30 250 48 S350 62 400 40 V120 H0Z"/>
    <path class="h2" d="M0 90 C50 66 100 80 150 76 S260 58 310 74 S380 86 400 72 V120 H0Z"/>
    <path class="h3" d="M0 108 C60 96 120 104 200 98 S340 94 400 104 V120 H0Z"/></svg>`);
  const fg = h('div.sky-fg');
  const lanterns = svgFromString(lanternString());
  const root = h('div.sky', canvas, sun, moonHost, hills, fg, lanterns);
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, raf = 0, timer = 0, state = null, lastMoonKey = '', alive = true, lastFrame = 0;

  const R = rng('hlx-sky');
  const stars = Array.from({ length: 150 }, () => ({ x: R(), y: Math.pow(R(), 1.35) * 0.8, r: 0.4 + R() * 1.1, tw: R() * 6.28, sp: 0.6 + R() * 1.6 }));
  const clouds = Array.from({ length: 5 }, (_, i) => ({ x: R(), y: 0.12 + R() * 0.38, s: 0.7 + R() * 0.9, v: 0.004 + R() * 0.006, a: 0.5 + R() * 0.3, i }));
  const petals = Array.from({ length: 16 }, () => ({ x: R(), y: R(), s: 0.6 + R() * 0.8, v: 0.02 + R() * 0.03, ph: R() * 6.28, rot: R() * 6.28, c: R() < 0.62 ? 0 : 1 }));

  function layout() {
    const r = root.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    compute(true);
  }
  const horizonY = () => H * 0.8;
  function project(alt, az) {
    const x = clamp(0.5 + (az - 180) / (2 * SPAN), -0.05, 1.05) * W;
    const y = horizonY() - (alt / 90) * (horizonY() * 0.84);
    return { x, y };
  }

  function compute(instant) {
    const p = getPlace();
    const t = getTime();
    const s = skyAt(t, p.lat, p.lon);
    // chiều tăng/giảm của độ cao để phân biệt bình minh / hoàng hôn
    const s2 = sunPosition(t + 60000, p.lat, p.lon);
    const rising = s2.alt > s.sun.alt;
    state = { t, ...s, rising, night: nightness(s.sun.alt), cols: skyColors(s.sun.alt), label: dayPhaseName(s.sun.alt, rising) };
    // Mặt trời & trăng: định vị (CSS transition làm cho chuyển động mượt giữa các lần tính)
    const sp = project(s.sun.alt, s.sun.az), mp = project(s.moon.alt, s.moon.az);
    const dur = instant ? '0s' : '9.5s';
    for (const [el, pos] of [[sun, sp], [moonHost, mp]]) { el.style.transitionDuration = dur; el.style.transform = `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px)`; }
    sun.style.opacity = s.sun.alt < -7 ? 0 : 1;
    sun.style.setProperty('--sun-warm', clamp(1 - s.sun.alt / 25, 0, 1).toFixed(2));
    const above = s.moon.alt > -3;
    moonHost.style.opacity = above ? clamp((s.moon.alt + 3) / 4, 0, 1) * (1 - clamp(s.sun.alt / 14, 0, 0.55)) : 0;
    // hướng phần sáng của trăng = hướng về phía mặt trời (trên màn hình)
    const dx = (s.sun.az - s.moon.az) * Math.cos((s.moon.alt * Math.PI) / 180) * (W / (2 * SPAN));
    const dy = -(s.sun.alt - s.moon.alt) * ((horizonY() * 0.84) / 90);
    const ang = Math.atan2(dy, dx);
    const key = s.moon.fraction.toFixed(3);
    if (key !== lastMoonKey) { lastMoonKey = key; moonHost.replaceChildren(h('div.moon-rot', moonSVG(s.moon.fraction, 58))); }
    const rot = moonHost.firstChild; if (rot) rot.style.transform = `rotate(${ang.toFixed(3)}rad)`;
    root.style.setProperty('--night', state.night.toFixed(3));
    root.style.setProperty('--sky-top', rgb(state.cols.top)); root.style.setProperty('--sky-bot', rgb(state.cols.bottom));
    root.dataset.phase = state.label;
    // đồi núi nhuộm theo màu chân trời
    const ink = [22, 28, 44];
    const k = state.night;
    hills.querySelector('.h1').style.fill = rgb(mix(mix(state.cols.bottom, [120, 140, 150], .25), ink, .25 + k * .4));
    hills.querySelector('.h2').style.fill = rgb(mix(mix(state.cols.bottom, [90, 110, 110], .3), ink, .42 + k * .4));
    hills.querySelector('.h3').style.fill = rgb(mix(mix(state.cols.bottom, [60, 70, 70], .35), ink, .58 + k * .3));
    paint(performance.now());
  }

  function paint(ts) {
    if (!state) return;
    const { cols, night } = state, hz = horizonY();
    const g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, rgb(cols.top)); g.addColorStop(1, rgb(cols.bottom));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rgb(mix(cols.bottom, [20, 24, 40], .35 + night * .4)); ctx.fillRect(0, hz - 1, W, H - hz + 1);
    const sec = ts / 1000;
    if (night > 0.05) {
      for (const st of stars) {
        const tw = 0.55 + 0.45 * Math.sin(sec * st.sp + st.tw);
        const a = night * tw * clamp((1 - st.y / 0.8) * 1.6, 0.15, 1);
        ctx.fillStyle = `rgba(255,244,222,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(st.x * W, st.y * hz, st.r, 0, 6.283); ctx.fill();
      }
    }
    const cc = mix(cols.bottom, night > 0.5 ? [90, 100, 140] : [255, 252, 244], night > 0.5 ? 0.45 : 0.7);
    for (const c of clouds) {
      const x = (((c.x + sec * c.v) % 1.3) - 0.15) * W, y = c.y * hz, s = c.s * W * 0.16;
      ctx.fillStyle = rgb(cc, c.a * (0.35 + 0.55 * (1 - night * 0.6)));
      ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.22, 0, 0, 6.283); ctx.ellipse(x - s * 0.45, y + s * 0.07, s * 0.55, s * 0.17, 0, 0, 6.283); ctx.ellipse(x + s * 0.5, y + s * 0.06, s * 0.6, s * 0.16, 0, 0, 6.283); ctx.fill();
    }
    // cánh hoa đào/mai bay
    const mood = 1 - night * 0.5;
    for (const p of petals) {
      const y = ((p.y + sec * p.v) % 1.1) * H, x = (p.x + Math.sin(sec * 0.6 + p.ph) * 0.06) * W;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + sec * 0.8 * p.v * 20);
      ctx.fillStyle = p.c ? `rgba(224,170,52,${0.8 * mood})` : `rgba(226,128,150,${0.85 * mood})`;
      ctx.beginPath(); ctx.ellipse(0, 0, 3.4 * p.s, 5.6 * p.s, 0, 0, 6.283); ctx.fill(); ctx.restore();
    }
  }

  function loop(ts) {
    if (!alive) return;
    if (ts - lastFrame > 60) { lastFrame = ts; paint(ts); }
    raf = requestAnimationFrame(loop);
  }

  function start() {
    layout();
    new ResizeObserver(layout).observe(root);
    applyFg();
    if (!prefersReducedMotion()) raf = requestAnimationFrame(loop);
    timer = setInterval(() => compute(false), 10000);
    document.addEventListener('visibilitychange', onVis);
  }
  const onVis = () => { if (!document.hidden) compute(false); };
  function applyFg() { const u = asset('bg_home'); fg.style.backgroundImage = u ? `url("${u}")` : 'none'; }
  function destroy() { alive = false; cancelAnimationFrame(raf); clearInterval(timer); document.removeEventListener('visibilitychange', onVis); }

  return {
    el: root, start, destroy, recompute: (instant) => compute(instant),
    get state() { return state; },
    events(dayStartMs) { const p = getPlace(); return { ...sunEvents(dayStartMs, p.lat, p.lon), ...moonEvents(dayStartMs, p.lat, p.lon) }; },
  };
}

function lanternString() {
  const lantern = (x, y, s, d) => `<g class="lantern" style="--d:${d}s" transform="translate(${x} ${y}) scale(${s})">
    <line x1="0" y1="-60" x2="0" y2="0" stroke="#5a1510" stroke-width="1.2"/>
    <g class="swing"><rect x="-6" y="0" width="12" height="4" rx="1" fill="#b08a3a"/>
    <path d="M-17 4C-26 18 -26 40 -17 54H17C26 40 26 18 17 4Z" fill="#a3281f"/>
    <path d="M-5 4C-12 18 -12 40 -5 54H5C12 40 12 18 5 4Z" fill="#c23a2a" opacity=".65"/>
    <ellipse class="lit" cx="0" cy="29" rx="9" ry="16" fill="#f0c15a"/>
    <rect x="-9" y="53" width="18" height="4" rx="1" fill="#b08a3a"/>
    <path d="M0 57v22" stroke="#d8bd7a" stroke-width="1.6"/><path d="M-3 70h6l-1 12h-4z" fill="#d8bd7a" opacity=".8"/></g></g>`;
  return `<svg class="sky-lanterns" viewBox="0 0 400 200" preserveAspectRatio="xMaxYMin meet" aria-hidden="true">
    <path d="M150 -4 Q270 22 410 -2" fill="none" stroke="#5a1510" stroke-width="1.4"/>
    ${lantern(196, 22, .72, 4.4)}${lantern(290, 33, .9, 5.2)}${lantern(366, 18, .6, 3.8)}</svg>`;
}
