// Đóng gói Firebase SDK (modular) thành MỘT file ES module để GitHub Pages phục vụ trực tiếp,
// không cần CDN và không cần bước build khi triển khai. Chạy lại: npm run vendor
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'vendor'), { recursive: true });

const entry = `
export { initializeApp, deleteApp } from 'firebase/app';
export { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, setPersistence, browserLocalPersistence } from 'firebase/auth';
export { getDatabase, ref, get, set, update, remove, push, onValue, onChildAdded, onDisconnect, serverTimestamp, runTransaction, query, orderByChild, limitToLast } from 'firebase/database';
export { getStorage, ref as sRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
`;

await build({
  stdin: { contents: entry, resolveDir: root, sourcefile: 'entry.js' },
  bundle: true, format: 'esm', minify: true, target: ['es2020'],
  outfile: join(root, 'vendor/firebase.js'), legalComments: 'none', logLevel: 'info',
});

// Font: chép các tệp woff2 (latin + vietnamese) và sinh fonts.css
const fonts = [
  { pkg: 'be-vietnam-pro', family: 'Be Vietnam Pro', weights: [400, 500, 600, 700], styles: ['normal'] },
  { pkg: 'playfair-display', family: 'Playfair Display', weights: [500, 700, 900], styles: ['normal', 'italic'] },
  { pkg: 'playwrite-vn', family: 'Playwrite VN', weights: [300, 400], styles: ['normal'] },
];
let css = '/* Sinh tự động bởi scripts/build-vendor.mjs – tự lưu trữ font, không gọi Google Fonts */\n';
const range = {
  vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
};
for (const f of fonts) {
  const dir = join(root, 'node_modules/@fontsource', f.pkg, 'files');
  for (const w of f.weights) for (const st of f.styles) for (const sub of ['vietnamese', 'latin-ext', 'latin']) {
    const name = `${f.pkg}-${sub}-${w}-${st}.woff2`;
    if (!existsSync(join(dir, name))) continue;
    copyFileSync(join(dir, name), join(root, 'assets/fonts', name));
    const ur = f.pkg === 'playwrite-vn' ? range.latin + ',' + range.vietnamese : range[sub]; // font viết tay chứa sẵn glyph tiếng Việt trong tệp latin
    css += `@font-face{font-family:'${f.family}';font-style:${st};font-weight:${w};font-display:swap;src:url('./${name}') format('woff2');unicode-range:${ur};}\n`;
  }
}
writeFileSync(join(root, 'assets/fonts/fonts.css'), css);
console.log('fonts:', readdirSync(join(root, 'assets/fonts')).length - 1, 'files');
