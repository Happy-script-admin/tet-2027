# Thay hình ảnh của trang

Toàn bộ hình của giao diện và minigame nằm **ngay trong repo** (thư mục này), không đi qua Firebase. Cách thay:

1. Chuẩn bị ảnh theo gợi ý kích thước bên dưới (SVG hoặc PNG/WebP nền trong suốt là đẹp nhất).
2. Chép đè lên **đúng tên tệp** trong bảng (khác đuôi tệp thì sửa `path` tương ứng trong `js/assets.js`).
3. Commit và push, GitHub Pages tự cập nhật sau vài chục giây (nhớ tải lại cứng trang để bỏ cache).

Trò **Đuổi hình bắt chữ** dùng emoji mặc định. Muốn dùng ảnh riêng cho câu thứ N, điền đường dẫn vào khóa `guess_N` trong `js/assets.js`
(ví dụ `path: 'assets/img/game/guess-1.png'`), trò sẽ ưu tiên ảnh đó.

Các hình mặc định do `scripts/gen-game-art.mjs` sinh ra (thẻ lật, nền "Tìm lộc ẩn"); bạn có thể xóa và thay bằng hình của mình.
Tab **Tài nguyên** trong khu vực Admin liệt kê cùng bảng này để tra cứu nhanh.

## Danh sách tài nguyên

### Giao diện

| Khóa | Tệp | Là gì | Gợi ý kích thước |
|---|---|---|---|
| `bg_home` | `assets/img/bg-home.svg` | Phong cảnh phía trước trang chủ (nhà, cây quất, cành đào) | PNG/SVG nền trong suốt, rộng ~1600px, tỷ lệ 400:260; phần dưới chạm đáy |
| `seal` | `assets/img/seal.svg` | Con dấu đỏ “Lộc” | Vuông, nền trong suốt |

### Lá thư

| Khóa | Tệp | Là gì | Gợi ý kích thước |
|---|---|---|---|
| `letter_paper` | `assets/img/letter-paper.svg` | Giấy lá thư (mặt chữ) | 4:5, ví dụ 800×1000 |
| `letter_envelope` | `assets/img/letter-envelope.svg` | Phong thư (thân trước) | 450:340, ví dụ 900×680 |

### Bóc phong bao

| Khóa | Tệp | Là gì | Gợi ý kích thước |
|---|---|---|---|
| `envelope_closed` | `assets/img/game/envelope-closed.svg` | Phong bao đóng | 3:4 trong suốt |
| `envelope_open` | `assets/img/game/envelope-open.svg` | Phong bao mở (có tiền) | 3:4 trong suốt |
| `envelope_cracker` | `assets/img/game/cracker.svg` | Quả pháo | Vuông trong suốt |

### Lật thẻ

| Khóa | Tệp | Là gì | Gợi ý kích thước |
|---|---|---|---|
| `memory_back` | `assets/img/game/memory-back.svg` | Mặt sau thẻ | 3:4 |
| `memory_1` | `assets/img/game/memory-1.svg` | Thẻ 1 – Bánh chưng | Vuông |
| `memory_2` | `assets/img/game/memory-2.svg` | Thẻ 2 – Hoa đào | Vuông |
| `memory_3` | `assets/img/game/memory-3.svg` | Thẻ 3 – Hoa mai | Vuông |
| `memory_4` | `assets/img/game/memory-4.svg` | Thẻ 4 – Đèn lồng | Vuông |
| `memory_5` | `assets/img/game/memory-5.svg` | Thẻ 5 – Pháo | Vuông |
| `memory_6` | `assets/img/game/memory-6.svg` | Thẻ 6 – Mâm ngũ quả | Vuông |
| `memory_7` | `assets/img/game/memory-7.svg` | Thẻ 7 – Dê (Mùi) | Vuông |
| `memory_8` | `assets/img/game/memory-8.svg` | Thẻ 8 – Câu đối | Vuông |

### Hứng lộc

| Khóa | Tệp | Là gì | Gợi ý kích thước |
|---|---|---|---|
| `catch_bg` | `assets/img/game/catch-bg.svg` | Nền sân khấu | Dọc 1080×1920 |
| `catch_basket` | `assets/img/game/catch-basket.svg` | Chiếc mâm hứng lộc | 2:1 trong suốt |
| `catch_red` | `assets/img/game/catch-red.svg` | Lì xì đỏ (+6) | Trong suốt |
| `catch_gold` | `assets/img/game/catch-gold.svg` | Thỏi vàng (+15) | Trong suốt |
| `catch_banh` | `assets/img/game/catch-banh.svg` | Bánh chưng (+10) | Trong suốt |
| `catch_cracker` | `assets/img/game/catch-cracker.svg` | Pháo (−10) | Trong suốt |

### Đuổi hình bắt chữ

| Khóa | Tệp | Là gì | Gợi ý kích thước |
|---|---|---|---|
| `guess_1` | `(chưa có – tùy chọn)` | Câu đố 1 (ảnh tùy chọn) | 4:3 |
| `guess_2` | `(chưa có – tùy chọn)` | Câu đố 2 (ảnh tùy chọn) | 4:3 |
| `guess_3` | `(chưa có – tùy chọn)` | Câu đố 3 (ảnh tùy chọn) | 4:3 |
| `guess_4` | `(chưa có – tùy chọn)` | Câu đố 4 (ảnh tùy chọn) | 4:3 |
| `guess_5` | `(chưa có – tùy chọn)` | Câu đố 5 (ảnh tùy chọn) | 4:3 |
| `guess_6` | `(chưa có – tùy chọn)` | Câu đố 6 (ảnh tùy chọn) | 4:3 |
| `guess_7` | `(chưa có – tùy chọn)` | Câu đố 7 (ảnh tùy chọn) | 4:3 |
| `guess_8` | `(chưa có – tùy chọn)` | Câu đố 8 (ảnh tùy chọn) | 4:3 |

### Tìm lộc ẩn

| Khóa | Tệp | Là gì | Gợi ý kích thước |
|---|---|---|---|
| `hunt_bg` | `assets/img/game/hunt-bg.svg` | Khung cảnh phố Tết (nền để tìm) | 4:5, nên nhiều chi tiết, ví dụ 1200×1500 |
| `hunt_item` | `assets/img/game/hunt-item.svg` | Phong bao nhỏ cần tìm | Vuông trong suốt |

