# HAPPY LỘC XUÂN · Tết Đinh Mùi 2027

Trang sự kiện lì xì Tết cho nhóm bạn bè (~20 người), thiết kế ưu tiên **điện thoại**, chạy hoàn toàn trên **GitHub Pages** với **Firebase Realtime Database** cho dữ liệu động.

- **Đăng nhập bằng mã cá nhân** (`LOC-XXXXX-XXXXX`) do Admin cấp; lần đầu bắt buộc viết lời chúc (kèm ảnh tùy chọn).
- **Hộp thư** kiểu Locket: vuốt qua từng phong thư; thư có ảnh lật hai mặt (chữ ở mặt trước, ảnh ở mặt sau).
- **Trang chủ** có bầu trời thật: vị trí Mặt Trời và Mặt Trăng, pha trăng, giờ mọc/lặn tính theo thiên văn từ ngày, giờ, múi giờ và địa điểm sự kiện; đếm ngược Giao thừa; lịch minigame.
- **5 minigame**: Bóc phong bao, Lật thẻ, Hứng lộc, Đuổi hình bắt chữ, Tìm lộc ẩn, có khung giờ mở, giới hạn lượt, công thức điểm minh bạch.
- **Bảng xếp hạng Top 20** thời gian thực với bảng thưởng 500.000đ; **khu vực Admin** (xác thực phía Firebase) để cấp mã, đổi lịch, theo dõi, ẩn lời chúc, khóa sự kiện và chốt kết quả.

## Bắt đầu

1. Làm theo **[docs/FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)** (có khối Rules đầy đủ để copy-paste và danh sách các bước thủ công).
2. Thay hình ảnh theo **[assets/img/README.md](assets/img/README.md)** (mọi hình nằm trong repo).
3. Kiến trúc và quy ước mã: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Chạy thử trên máy

```
npm install
npm run serve        # http://localhost:8080
npm test             # Rules, thiên văn, tài nguyên, tài liệu
```

Cần `js/config.js` đã điền `apiKey` và `appId`. Xem thêm `?t=` (ghi đè giờ của bầu trời) ở trang chủ để xem cảnh bình minh/hoàng hôn.

## Cấu trúc

```
index.html  css/  js/  assets/  data/  firebase/  docs/  scripts/  tests/  vendor/
js/pages/   các trang (home, mailbox, games, game, rank, settings, rules, admin*)
js/games/   5 minigame (mỗi trò một mô-đun, cùng một hợp đồng ctx)
firebase/   database.rules.json, storage.rules (sinh từ scripts/build-rules.mjs)
```
