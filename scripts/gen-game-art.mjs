// Sinh các hình SVG mặc định còn thiếu của trò chơi (thẻ lật, nền "Tìm lộc ẩn").
// Chạy: node scripts/gen-game-art.mjs   – bạn có thể thay bằng ảnh riêng, xem assets/img/README.md
import { writeFileSync, mkdirSync } from 'node:fs';
import { rng } from '../js/util.js';
const out = 'assets/img/game/';
mkdirSync(out, { recursive: true });
const INK = '#2a1a14', SON = '#a3281f', DEEP = '#8c2018', GOLD = '#b08a3a', GOLDS = '#d8bd7a', JADE = '#3d6656', DAO = '#cc6a80', MAI = '#d9a62e', PAPER = '#f3e8d2';
const wrap = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" fill="none" stroke-linecap="round" stroke-linejoin="round">\n${body}\n</svg>\n`;
const save = (n, s) => writeFileSync(out + n + '.svg', s);

// ── Mặt sau thẻ
save('memory-back', wrap('0 0 300 400', `
  <rect x="3" y="3" width="294" height="394" rx="22" fill="${SON}" stroke="${INK}" stroke-width="4"/>
  <rect x="20" y="20" width="260" height="360" rx="12" stroke="${GOLDS}" stroke-width="3"/>
  <rect x="30" y="30" width="240" height="340" rx="8" stroke="${GOLDS}" stroke-width="1.4" opacity=".7"/>
  <g stroke="${GOLDS}" stroke-width="2" opacity=".55">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${40 + i * 44} 372 q22 -30 44 0"/>`).join('')}</g>
  <circle cx="150" cy="200" r="64" fill="${DEEP}" stroke="${GOLDS}" stroke-width="3"/>
  <g transform="translate(150 200)" stroke="${GOLDS}" stroke-width="3.5" fill="none">
    <path d="M-30 -22 H30 M0 -22 V-38 M-24 -4 H24 M-24 -4 V22 M24 -4 V22 M-24 22 H24 M-12 8 H12"/></g>
  <circle cx="60" cy="60" r="6" fill="${GOLDS}"/><circle cx="240" cy="60" r="6" fill="${GOLDS}"/><circle cx="60" cy="340" r="6" fill="${GOLDS}"/><circle cx="240" cy="340" r="6" fill="${GOLDS}"/>`));

const V = '0 0 100 100';
const petals = (n, r, w, fill, rot = 0) => Array.from({ length: n }, (_, i) => `<ellipse transform="rotate(${rot + (360 / n) * i} 50 50)" cx="50" cy="${50 - r}" rx="${w}" ry="${r * 0.9}" fill="${fill}" stroke="${INK}" stroke-width="2"/>`).join('');
save('memory-1', wrap(V, `<rect x="20" y="20" width="60" height="60" rx="6" fill="${JADE}" stroke="${INK}" stroke-width="2.4" transform="rotate(45 50 50) scale(.9) translate(5.5 5.5)"/>
  <path d="M30 50 H70 M50 30 V70" stroke="#e8dcb4" stroke-width="3"/><path d="M36 36 L64 64 M64 36 L36 64" stroke="#a5c0a8" stroke-width="1.6" opacity=".7"/>
  <circle cx="50" cy="50" r="5" fill="${SON}" stroke="${INK}" stroke-width="1.6"/><path d="M50 12 q6 -6 10 0" stroke="${INK}" stroke-width="2.4"/>`));
save('memory-2', wrap(V, `<path d="M10 88 C32 70 38 54 62 38 S86 16 92 10" stroke="#5a3a2a" stroke-width="5"/>${petals(5, 15, 10, '#f2a3b6')}<circle cx="50" cy="50" r="7" fill="#f6d27a" stroke="${INK}" stroke-width="2"/>
  <g transform="translate(80 70) scale(.5)">${petals(5, 15, 10, DAO)}<circle cx="50" cy="50" r="7" fill="#f6d27a" stroke="${INK}" stroke-width="2"/></g>`));
save('memory-3', wrap(V, `<path d="M8 90 C30 74 40 56 60 42 S84 18 94 8" stroke="#5a3a2a" stroke-width="5"/>
  ${Array.from({ length: 5 }, (_, i) => `<circle transform="rotate(${72 * i} 50 50)" cx="50" cy="33" r="14" fill="${MAI}" stroke="${INK}" stroke-width="2"/>`).join('')}
  <circle cx="50" cy="50" r="8" fill="#b4691f" stroke="${INK}" stroke-width="2"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path transform="rotate(${60 * i} 50 50)" d="M50 50 V41" stroke="#f6e3a0" stroke-width="2"/>`).join('')}`));
save('memory-4', wrap(V, `<path d="M50 6 V16" stroke="${INK}" stroke-width="3"/><rect x="36" y="14" width="28" height="7" rx="2" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>
  <ellipse cx="50" cy="48" rx="30" ry="27" fill="${SON}" stroke="${INK}" stroke-width="2.6"/><path d="M50 21 C34 30 34 66 50 75 C66 66 66 30 50 21Z M34 26 C24 40 28 58 38 70 M66 26 C76 40 72 58 62 70" stroke="${DEEP}" stroke-width="2"/>
  <rect x="38" y="73" width="24" height="7" rx="2" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><path d="M42 80 V94 M50 80 V96 M58 80 V94" stroke="${GOLD}" stroke-width="3"/>`));
save('memory-5', wrap(V, `<path d="M50 4 V14" stroke="${INK}" stroke-width="3"/>${[0, 1, 2, 3].map((i) => `<g transform="translate(${i % 2 ? 56 : 30} ${18 + i * 19})"><rect width="16" height="24" rx="3" fill="${SON}" stroke="${INK}" stroke-width="2.2"/><rect y="8" width="16" height="5" fill="${GOLD}"/><path d="M8 0 q4 -6 8 -3" stroke="${INK}" stroke-width="2"/></g>`).join('')}
  <path d="M46 14 H58" stroke="${INK}" stroke-width="2"/><g transform="translate(76 14)" stroke="${MAI}" stroke-width="2.4"><path d="M0 -6 V6 M-6 0 H6 M-4 -4 L4 4 M4 -4 L-4 4"/></g>`));
save('memory-6', wrap(V, `<path d="M12 62 H88 C84 82 68 88 50 88 S16 82 12 62Z" fill="${GOLD}" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="30" cy="52" r="13" fill="#e8892a" stroke="${INK}" stroke-width="2.2"/><circle cx="50" cy="40" r="14" fill="#e9c24a" stroke="${INK}" stroke-width="2.2"/><circle cx="70" cy="52" r="13" fill="#b5352b" stroke="${INK}" stroke-width="2.2"/>
  <path d="M50 26 q8 -10 18 -8 q-4 10 -18 8Z" fill="${JADE}" stroke="${INK}" stroke-width="1.8"/><circle cx="50" cy="60" r="10" fill="#7aa86a" stroke="${INK}" stroke-width="2.2"/>`));
save('memory-7', wrap(V, `<path d="M32 30 C14 22 10 38 22 44 M68 30 C86 22 90 38 78 44" stroke="${INK}" stroke-width="2.6" fill="#e8dcb4"/>
  <path d="M34 24 C28 8 18 6 16 12 M66 24 C72 8 82 6 84 12" stroke="${INK}" stroke-width="3"/>
  <path d="M30 32 C30 20 70 20 70 32 L66 64 C64 80 36 80 34 64Z" fill="#f1e6cc" stroke="${INK}" stroke-width="2.6"/>
  <circle cx="41" cy="46" r="3" fill="${INK}"/><circle cx="59" cy="46" r="3" fill="${INK}"/><ellipse cx="50" cy="63" rx="9" ry="6" fill="#e8c9b0" stroke="${INK}" stroke-width="1.8"/><path d="M50 70 V78 M42 82 Q50 90 58 82" stroke="${INK}" stroke-width="2.2"/>
  <path d="M44 74 q6 6 12 0" stroke="${INK}" stroke-width="1.6"/><rect x="40" y="82" width="20" height="8" rx="3" fill="${SON}" stroke="${INK}" stroke-width="1.8"/>`));
save('memory-8', wrap(V, `<rect x="14" y="12" width="26" height="78" rx="3" fill="${SON}" stroke="${INK}" stroke-width="2.4"/><rect x="60" y="12" width="26" height="78" rx="3" fill="${SON}" stroke="${INK}" stroke-width="2.4"/>
  <rect x="44" y="12" width="12" height="30" rx="2" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>
  <g stroke="${GOLDS}" stroke-width="2.6">${[0, 1, 2, 3].map((i) => `<path d="M21 ${22 + i * 17} h12 M27 ${22 + i * 17} v8 M67 ${22 + i * 17} h12 M73 ${22 + i * 17} v8"/>`).join('')}</g>
  <path d="M50 12 V6 M50 42 V48" stroke="${INK}" stroke-width="2.4"/>`));

// ── Nền "Tìm lộc ẩn": phố Tết đông đúc, nhiều chi tiết đỏ để phong bao khó thấy (4:5)
const R = rng('hlx-hunt-bg-v1');
const W = 1200, H = 1500;
const pick = (a) => a[Math.floor(R() * a.length)];
const parts = [];
parts.push(`<rect width="${W}" height="${H}" fill="#efe0bf"/>`);
// bầu trời + nhà hai bên
parts.push(`<rect width="${W}" height="520" fill="#f4e4c2"/>`);
for (let i = 0; i < 6; i++) {
  const x = i * 210 - 20, y = 120 + R() * 140, w = 200, h = 400 - y + 220;
  const c = pick(['#d9b98a', '#c9a074', '#e0c79a', '#b88a5e']);
  parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="${INK}" stroke-width="3"/>`);
  parts.push(`<path d="M${x - 8} ${y} L${x + w / 2} ${y - 50} L${x + w + 8} ${y}Z" fill="#7a3b2a" stroke="${INK}" stroke-width="3"/>`);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) {
    parts.push(`<rect x="${x + 26 + k * 82}" y="${y + 30 + r * 78}" width="52" height="54" fill="#3a2a22" stroke="${INK}" stroke-width="2"/><path d="M${x + 26 + k * 82} ${y + 30 + r * 78} h52" stroke="${SON}" stroke-width="8"/>`);
  }
}
// đường + vỉa hè
parts.push(`<rect y="520" width="${W}" height="${H - 520}" fill="#e2cfa6"/>`);
parts.push(`<path d="M0 560 H${W}" stroke="${INK}" stroke-width="3"/>`);
for (let i = 0; i < 14; i++) parts.push(`<path d="M${R() * W} ${600 + R() * 880} h${40 + R() * 90}" stroke="#c9b283" stroke-width="3" opacity=".7"/>`);
// dây đèn lồng
for (let row = 0; row < 3; row++) {
  const y = 90 + row * 180;
  parts.push(`<path d="M0 ${y} Q${W / 2} ${y + 90} ${W} ${y}" stroke="${INK}" stroke-width="3"/>`);
  for (let k = 0; k < 9; k++) {
    const t = (k + 0.5) / 9, x = t * W, yy = y + 90 * 2 * t * (1 - t) * 1; const s = 0.8 + R() * 0.5;
    const col = pick([SON, SON, DEEP, '#c24a2c', MAI]);
    parts.push(`<g transform="translate(${x} ${yy}) scale(${s})"><path d="M0 0 V14" stroke="${INK}" stroke-width="3"/><ellipse cy="46" rx="30" ry="32" fill="${col}" stroke="${INK}" stroke-width="3"/><path d="M0 14 C-18 26 -18 66 0 78 C18 66 18 26 0 14" stroke="${INK}" stroke-width="1.8" opacity=".5"/><rect x="-11" y="76" width="22" height="8" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><path d="M-6 84 V108 M0 84 V112 M6 84 V108" stroke="${GOLD}" stroke-width="3"/></g>`);
  }
}
// quầy hàng, chậu đào, quất, câu đối, người
const stall = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="0" y="40" width="180" height="90" fill="#8a5a3a" stroke="${INK}" stroke-width="3"/><path d="M-10 40 L20 0 H160 L190 40Z" fill="${c}" stroke="${INK}" stroke-width="3"/>${[0, 1, 2, 3].map((i) => `<path d="M${20 + i * 40} 0 L${10 + i * 40 + 0} 40 H${50 + i * 40}Z" fill="${i % 2 ? '#f3e8d2' : c}" opacity=".9" stroke="${INK}" stroke-width="2"/>`).join('')}${[0, 1, 2, 3, 4].map((i) => `<circle cx="${22 + i * 34}" cy="62" r="13" fill="${pick([SON, MAI, '#e8892a', JADE])}" stroke="${INK}" stroke-width="2"/>`).join('')}</g>`;
for (let i = 0; i < 6; i++) parts.push(stall(30 + (i % 3) * 390 + R() * 20, 640 + Math.floor(i / 3) * 360 + R() * 40, 1.0 + R() * 0.15, pick([SON, JADE, '#b4691f'])));
const peach = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 120 H60 L52 160 H8Z" fill="#9a4a2a" stroke="${INK}" stroke-width="3"/><path d="M30 120 C30 90 14 70 6 40 M30 110 C34 80 50 64 62 30 M30 100 C28 70 34 50 30 20" stroke="#5a3a2a" stroke-width="5"/>${Array.from({ length: 16 }, () => `<circle cx="${-10 + R() * 84}" cy="${R() * 100}" r="${7 + R() * 6}" fill="${pick([DAO, '#f2a3b6', DAO, '#e07890'])}" stroke="${INK}" stroke-width="1.8"/>`).join('')}</g>`;
const quat = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 130 H70 L60 170 H10Z" fill="${SON}" stroke="${INK}" stroke-width="3"/><circle cx="36" cy="70" r="56" fill="#5a8a58" stroke="${INK}" stroke-width="3"/>${Array.from({ length: 14 }, () => `<circle cx="${8 + R() * 56}" cy="${24 + R() * 90}" r="${6 + R() * 3}" fill="#f0a02a" stroke="${INK}" stroke-width="1.8"/>`).join('')}</g>`;
for (let i = 0; i < 5; i++) parts.push(peach(60 + i * 230 + R() * 40, 1060 + R() * 150, 1.1 + R() * 0.3));
for (let i = 0; i < 4; i++) parts.push(quat(150 + i * 280 + R() * 30, 1080 + R() * 190, 1 + R() * 0.3));
for (let i = 0; i < 7; i++) { const x = 30 + R() * 1060, y = 620 + R() * 780; parts.push(`<g transform="translate(${x} ${y})"><rect width="26" height="110" fill="${SON}" stroke="${INK}" stroke-width="2.4"/><path d="M13 14 v14 M13 40 v14 M13 66 v14" stroke="${GOLDS}" stroke-width="4"/></g>`); }
// người đi chợ (bóng đơn giản, áo dài đỏ/vàng)
for (let i = 0; i < 9; i++) { const x = 40 + R() * 1100, y = 880 + R() * 520, c = pick([SON, MAI, JADE, '#b4691f', DAO]); parts.push(`<g transform="translate(${x} ${y})"><circle cx="0" cy="0" r="16" fill="#e8c9b0" stroke="${INK}" stroke-width="2.4"/><path d="M-22 18 H22 L30 96 H-30Z" fill="${c}" stroke="${INK}" stroke-width="2.6"/><path d="M-30 96 L-34 130 M30 96 L34 130" stroke="${INK}" stroke-width="3"/></g>`); }
// bao lì xì "mồi nhử" nhỏ, hoa văn đỏ, bánh chưng chất đống
for (let i = 0; i < 26; i++) { const x = 20 + R() * 1160, y = 580 + R() * 880; const s = 0.5 + R() * 0.5; parts.push(`<g transform="translate(${x} ${y}) scale(${s}) rotate(${(R() - 0.5) * 40})"><rect width="40" height="54" rx="4" fill="${pick([SON, DEEP, '#c24a2c'])}" stroke="${INK}" stroke-width="2.4" opacity="${0.55 + R() * 0.3}"/><path d="M0 12 H40" stroke="${INK}" stroke-width="1.6" opacity=".6"/></g>`); }
parts.push(`<rect x="6" y="6" width="${W - 12}" height="${H - 12}" fill="none" stroke="${INK}" stroke-width="6"/>`);
save('hunt-bg', wrap(`0 0 ${W} ${H}`, parts.join('\n')));
save('hunt-item', wrap('0 0 100 100', `<ellipse cx="50" cy="90" rx="26" ry="5" fill="${INK}" opacity=".18"/><rect x="24" y="10" width="52" height="76" rx="6" fill="${SON}" stroke="${INK}" stroke-width="3.2" transform="rotate(-8 50 50)"/>
  <path d="M24 28 Q50 52 76 28" stroke="${INK}" stroke-width="3" fill="${DEEP}" transform="rotate(-8 50 50)"/><circle cx="50" cy="46" r="8" fill="${GOLDS}" stroke="${INK}" stroke-width="2.4" transform="rotate(-8 50 50)"/>`));
console.log('đã sinh hình');
