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
