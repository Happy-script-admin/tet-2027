# Kiến trúc HAPPY LỘC XUÂN

Site **tĩnh** (ES modules, không framework, không bước build khi triển khai) chạy trên GitHub Pages + Firebase
(Realtime Database, Authentication Email/Mật khẩu, Storage tùy chọn). Firebase SDK được đóng gói sẵn ở `vendor/firebase.js`
(`npm run vendor`), font tự lưu trữ ở `assets/fonts/`. Định tuyến bằng hash (`#/home`, `#/game/memory`, `#/admin`).

```
index.html            vỏ ứng dụng
css/base.css          token thiết kế + thành phần chung (btn, card, sheet, toast, tabbar…)
css/home.css, letter.css, pages.css   trang người chơi
css/games.css         CSS các trò chơi (tiền tố .g-<id>)
css/admin.css         CSS khu vực Admin
js/config.js          cấu hình Firebase + DEFAULTS (sự kiện, trò chơi, giải thưởng)
js/fb.js              điểm vào Firebase SDK (test thay bằng bản mô phỏng)
js/db.js              lớp dữ liệu: đăng nhập bằng mã, đồng bộ (store S), ghi dữ liệu, thao tác Admin
js/scoring.js         bảng xếp hạng + giải thưởng (hàm thuần)
js/astro.js, lunar.js, sky.js   thiên văn, âm lịch, bầu trời
js/assets.js          danh mục tài nguyên (đường dẫn tĩnh trong repo)
js/util.js, ui.js     tiện ích, thành phần UI
js/luck.js             điều chỉnh xác suất theo Lucky thành viên
js/pages/*.js         mỗi trang: export default function(ctx) -> { el, destroy?() }
js/games/*.js         mỗi trò chơi (hợp đồng bên dưới)
firebase/database.rules.json, storage.rules   luật bảo mật (database.rules.json sinh từ scripts/build-rules.mjs)
tests/                kiểm thử (node --test) + harness mô phỏng Firebase có áp Rules thật
```

## Quy ước chung (BẮT BUỘC)
- Giao diện tiếng Việt, **mobile-first** (thiết kế 360–430px trước), chạm tối thiểu 44px, hỗ trợ `prefers-reduced-motion`.
- Dựng DOM bằng `h()` trong `js/util.js`. **Không dùng innerHTML với dữ liệu người dùng/Firebase.** Chuỗi SVG tĩnh do mã nguồn viết dùng `svgFromString`.
- Màu/chữ lấy từ biến CSS trong `css/base.css` (`--son`, `--gold`, `--paper`, `--ink`, `--f-display`, `--f-body`, `--f-hand`…). Phong cách: giấy dó, mực tàu, đỏ son, vàng đồng; **không neon, không glow, không lạm dụng gradient, không giống dashboard quản trị**.
- Không thêm thư viện ngoài. Không gọi CDN/Google Fonts.
- **Ảnh/tài nguyên giao diện nằm TRONG REPO** (`assets/img/…`), không lưu ở Firebase. Mọi hình đi qua `asset('khóa')` (`js/assets.js`, chỉ trả đường dẫn tĩnh) để người dùng thay bằng cách chép đè tệp rồi commit. Thêm khóa mới trong `ASSETS`. Firebase giữ dữ liệu động: tài khoản, lời chúc (kèm ảnh người chơi tự đính), lịch/cấu hình, lượt chơi, điểm, nhật ký và Lucky riêng từng thành viên tại `/luck/<mid>` (chỉ Admin ghi, thành viên chỉ đọc của mình).
- Đọc dữ liệu qua `S` (store) trong `js/db.js`, đăng ký `onStore(fn)` để vẽ lại. Thời gian dùng `serverNow()` (đã bù lệch đồng hồ), không dùng `Date.now()` cho logic sự kiện.
- Chỉ **chủ dự án** sửa `js/db.js`, `js/config.js`, `firebase/*`, `index.html`, `js/app.js`. Cần thêm gì ở đó thì ghi chú lại trong báo cáo.

## Hợp đồng trò chơi `js/games/<id>.js`
```js
export default {
  id: 'memory',            // trùng khóa trong config/games và DEFAULTS.games
  maxScore: 300,           // PHẢI bằng DEFAULTS.games[id].maxScore (điểm tối đa có thể đạt được)
  rules: ['…'],            // gạch đầu dòng luật chơi (tiếng Việt, ngắn, rõ)
  scoring: ['…'],          // công thức tính điểm minh bạch
  create(ctx) { return { start(), destroy() }; },
};
```
`ctx` do host (`js/pages/game.js`) truyền vào:
- `ctx.root` – phần tử trống, `position:relative`, rộng 100%, cao ≈ phần còn lại của màn hình. Trò chơi tự dựng toàn bộ UI trong đó.
- `ctx.seed` – chuỗi duy nhất mỗi lượt (`mid:game:aid:startedAt`). **Mọi ngẫu nhiên dùng `rng(ctx.seed)` / `shuffle(arr, rng)` từ util.js** để bố cục tái lập được và không tải lại để "quay số".
- `ctx.cfg` – cấu hình trò từ Firebase (`maxMs`, `minMs`, `maxScore`, `title`…).
- `ctx.luck` – Lucky của thành viên, số nguyên từ −100 đến 100; 0 giữ xác suất gốc.
- `ctx.asset(key)`, `ctx.hasAsset(key)`, `ctx.vibrate(pattern)`, `ctx.reduceMotion`, `ctx.elapsed()` (ms từ lúc `start()`).
- `ctx.finish(score, detail)` – gọi **đúng một lần**. `score` số nguyên 0..maxScore (host kẹp lại), `detail` ≤ 400 ký tự dạng tóm tắt người đọc được, ví dụ `8/8 cặp · 14 lượt · 52s` (Admin dùng để soát gian lận).
- Trò chơi **tự kết thúc trước `cfg.maxMs - 4000` ms** (rules ghi điểm từ chối nếu quá hạn). Đồng hồ server vẫn chạy khi tab ẩn → **không tạm dừng** khi chuyển tab.
- `destroy()` phải dừng mọi timer/rAF/listener.
- Điểm được tính từ sự kiện thô ở cuối lượt, không để lộ đáp án/điểm trong thuộc tính DOM (`data-*`).

## Công thức điểm các trò (khớp `DEFAULTS.games`)
| id | maxScore | luật |
|---|---|---|
| `envelope` Bóc phong bao | 570 | Lucky +100% đẩy pháo về cuối (gần như luôn mở an toàn), −100% đẩy pháo lên đầu; 0% giữ nguyên ngẫu nhiên. 16 thẻ xáo theo seed: 14 bao có lộc {20,20,20,30,30,30,40,40,40,50,50,60,60,80} + 2 quả pháo. Có thể giữ lộc bất kỳ lúc nào; mở đủ 14 bao mà không trúng pháo thì nhận trọn 570 điểm. Trúng pháo: mất một nửa số đã gom (làm tròn xuống) và kết thúc. |
| `memory` Lật thẻ | 300 | Lucky tác động sau khi lật thẻ đầu và chọn thẻ thứ hai; thẻ mới chỉ được gán hình khi bắt đầu lượt. lưới 4×4 (8 cặp), tối đa 120s. Điểm = cặp×15 + thưởng thời gian `clamp(round(120 − giây×1.5),0,120)` (chỉ khi ghép đủ 8 cặp) + thưởng ít lượt `clamp(60 − 4×(lượt−8),0,60)` (lượt = một lần lật 2 thẻ). |
| `catch` Hứng lộc | 450 | Lucky điều chỉnh số pháo từng chặng; +100% không có pháo, −100% toàn pháo; 0% giữ nguyên tỉ lệ gốc. 45s, túi 75 vật phẩm xáo theo seed: 40 lì xì đỏ +6, 10 thỏi vàng +15, 5 bánh chưng +10, 20 pháo −10. Ở mức 0%, bốn chặng lần lượt có 3, 4, 6, 7 quả pháo; vật phẩm vẫn xuất hiện mỗi 560ms. Thời gian rơi ban đầu 2,1–2,6s và nhanh dần tối đa 10% về cuối. Điểm = max(0, tổng). Kéo ngang để di chuyển mâm; phím ←/→ trên máy tính. |
| `guess` Đuổi hình bắt chữ | 400 | Lucky chọn câu theo độ khó 1–5 trong ngân hàng (`data/puzzles.js`); +100% ưu tiên câu dễ, −100% ưu tiên câu khó. 8 câu lấy theo seed, 25s/câu, nhập đáp án (bỏ dấu, không phân biệt hoa thường). Đúng: 30 + ceil(20×giây còn lại/25) (tối đa 50). Dùng gợi ý (chữ cái đầu + số chữ): −10 cho câu đó. Hết giờ: 0 điểm (chỉ hiện gợi ý dạng chữ cái đầu, không hiện đáp án vì mã nguồn không chứa đáp án thô). Đáp án lưu **dạng băm SHA-256** (không có chuỗi đáp án thô trong JS). |
| `hunt` Tìm lộc ẩn | 600 | Lucky tăng/giảm bán kính chạm và kích thước vùng ra-đa. 75s, 12 phong bao nhỏ đặt ngẫu nhiên theo seed (cách nhau tối thiểu, tránh mép) trên ảnh `hunt_bg`. Tìm thấy: 35 + ceil(15×giây còn lại/75) (tối đa 50 mỗi bao, tối đa 600). Chạm sai: −5 (không âm tổng), bỏ qua chạm liên tiếp <250ms. Nút gợi ý "Ra-đa" (−10, một lần mỗi phong bao) khoanh vùng 25% chiều rộng quanh phong bao gần nhất chưa tìm. |

## Hợp đồng trang Admin
`js/pages/admin.js` export default `function(ctx)` → `{ el, destroy }`. `ctx = { nav(path), S, DB }`. Trang tự lo cổng đăng nhập Admin
(`DB.loginAdmin(email, password)`; kiểm tra `S.session?.isAdmin`). Mọi thao tác ghi dùng các hàm `admin*` trong `js/db.js`
(đã có `adminCreateMember`, `adminReissueCode`, `adminSetDisabled`, `adminSaveEvent`, `adminSaveGame`, `adminSavePrizes`,
`adminSeedDefaults`, `adminSetLocked`, `adminFinalize`, `adminHideWish`, `adminVoidAttempt`, `adminSetLuck`…). Tab Thành viên quản lý Lucky −100..100% cho từng tài khoản. Không còn tải/ghi đè tài nguyên qua Firebase: tab "Tài nguyên" chỉ là **bảng tra cứu** các khóa trong `ASSETS` (xem trước ảnh hiện có trong repo, đường dẫn cần thay, kích thước gợi ý) kèm hướng dẫn thay ảnh bằng commit.
Quyền thực sự do Firebase Rules (`admins/<uid>`), UI chỉ để thân thiện.

## Máy chủ kiểm thử (tests/harness)
`node tests/harness/server.mjs [--port 8787]` phục vụ thư mục dự án và **thay `/js/fb.js` bằng bản mô phỏng** triển khai cùng API với
`vendor/firebase.js` (xem danh sách export trong `scripts/build-vendor.mjs`). Phía server giữ một CSDL trong bộ nhớ và **áp
`firebase/database.rules.json` bằng targaryen cho từng đọc/ghi theo danh tính đăng nhập**, hỗ trợ ServerValue.TIMESTAMP,
`.info/serverTimeOffset`, `onValue` thời gian thực (SSE), multi-path `update`, `onDisconnect`. Điều này cho phép chạy đúng mã
ứng dụng thật trên trình duyệt thật và kiểm chứng luồng đăng nhập, phân quyền, ghi dữ liệu, đồng bộ.

## Ghi chú triển khai đã kiểm chứng

- **Nộp điểm dùng `set()` cả nút lượt chơi** (`startedAt` giữ nguyên + `finishedAt` + `score` + `detail`) thay vì `update()` theo từng khóa con.
  Lý do: cách Rules đánh giá `update()` nhiều khóa con có thể khác nhau giữa các trình mô phỏng; `set()` cho `data` = bản ghi lúc bắt đầu và `newData` = bản ghi hoàn chỉnh, nên luôn rõ ràng. Bộ kiểm tra bảo mật tích hợp (tab Bảo mật) dùng đúng cách ghi này.
- `presence/<mã>` cho phép Admin ghi (để xóa khi xóa thành viên); thiếu quyền này, `adminDeleteMember` (một lệnh `update` nhiều đường dẫn) bị từ chối cả gói. Đã có test trong `tests/rules.test.mjs`.
- Phần chứa số điểm trong DOM của "Bóc phong bao" chỉ được điền khi phong bao đã mở (không lộ bố cục bằng cách xem DOM).
- Thứ tự lớp hiển thị: tab bar 50 < khung chơi game (`.gh`) 60 < hộp thoại 100 < toast.

## Cách chạy các bộ kiểm thử

```
npm install
node --test tests/*.test.mjs                 # Rules (targaryen), thiên văn, tài nguyên, tài liệu
node tests/e2e/games-play.mjs                # chơi tự động 5 trò trong tests/game-sandbox.html (cần Chrome)
node tests/e2e/play-flow.mjs                 # đăng nhập → chơi → ghi điểm → xếp hạng, có áp Rules thật
node tests/e2e/admin.mjs                     # Admin ↔ người chơi, tấn công quyền, khóa/chốt, tự kiểm tra bảo mật
node tests/e2e/realtime-shots.mjs            # đồng bộ hai máy + ảnh chụp 360px / 1100px
```

Các bài e2e chạy trang thật trên Chrome với `tests/harness/` thay Firebase bằng bản mô phỏng **áp Security Rules thật** (targaryen) theo từng danh tính.
Harness **không thay thế** việc thử trên Firebase thật: 5 phép thử REST "không token" của tab Bảo mật chỉ chạy được khi có mạng tới Firebase.
