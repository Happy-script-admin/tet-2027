// Hệ thống tài nguyên hình ảnh THAY ĐƯỢC – toàn bộ ảnh giao diện/minigame nằm TRONG REPO (thư mục assets/img/),
// không đi qua Firebase. Thay ảnh = chép ảnh của bạn đè lên đúng tên tệp (cùng đuôi, hoặc sửa `path` bên dưới) rồi commit.
// Thêm tài nguyên mới: khai báo một dòng trong ASSETS rồi gọi asset('khóa').
// Với ảnh được thay tại cùng đường dẫn, cập nhật `version` để trình duyệt bỏ cache ảnh cũ.
export const ASSETS = {
  // Giao diện chung
  bg_home:         { path: 'assets/img/bg-home.svg',         group: 'Giao diện', label: 'Phong cảnh phía trước trang chủ (nhà, cây quất, cành đào)', hint: 'PNG/SVG nền trong suốt, rộng ~1600px, tỷ lệ 400:260; phần dưới chạm đáy' },
  seal:            { path: 'assets/img/seal.svg',            group: 'Giao diện', label: 'Con dấu đỏ “Lộc”', hint: 'Vuông, nền trong suốt' },
  letter_paper:    { path: 'assets/img/letter-paper.svg',    group: 'Lá thư', label: 'Giấy lá thư (mặt chữ)', hint: '4:5, ví dụ 800×1000' },
  letter_envelope: { path: 'assets/img/letter-envelope.svg', group: 'Lá thư', label: 'Phong thư (thân trước)', hint: '450:340, ví dụ 900×680' },
  // Bóc phong bao
  envelope_closed: { path: 'assets/img/game/envelope-closed.svg', group: 'Bóc phong bao', label: 'Phong bao đóng', hint: '3:4 trong suốt' },
  envelope_open:   { path: 'assets/img/game/envelope-open.svg',   group: 'Bóc phong bao', label: 'Phong bao mở (có tiền)', hint: '3:4 trong suốt' },
  envelope_cracker:{ path: 'assets/img/game/cracker.svg',         group: 'Bóc phong bao', label: 'Quả pháo', hint: 'Vuông trong suốt' },
  // Lật thẻ
  memory_back: { path: 'assets/img/game/memory-back.svg', group: 'Lật thẻ', label: 'Mặt sau thẻ', hint: '3:4' },
  memory_1: { path: 'assets/img/game/memory-1.svg', group: 'Lật thẻ', label: 'Thẻ 1 – Bánh chưng', hint: 'Vuông' },
  memory_2: { path: 'assets/img/game/memory-2.svg', group: 'Lật thẻ', label: 'Thẻ 2 – Hoa đào', hint: 'Vuông' },
  memory_3: { path: 'assets/img/game/memory-3.svg', group: 'Lật thẻ', label: 'Thẻ 3 – Hoa mai', hint: 'Vuông' },
  memory_4: { path: 'assets/img/game/memory-4.svg', group: 'Lật thẻ', label: 'Thẻ 4 – Đèn lồng', hint: 'Vuông' },
  memory_5: { path: 'assets/img/game/memory-5.svg', group: 'Lật thẻ', label: 'Thẻ 5 – Pháo', hint: 'Vuông' },
  memory_6: { path: 'assets/img/game/memory-6.svg', group: 'Lật thẻ', label: 'Thẻ 6 – Mâm ngũ quả', hint: 'Vuông' },
  memory_7: { path: 'assets/img/game/memory-7.svg', group: 'Lật thẻ', label: 'Thẻ 7 – Dê (Mùi)', hint: 'Vuông' },
  memory_8: { path: 'assets/img/game/memory-8.svg', group: 'Lật thẻ', label: 'Thẻ 8 – Câu đối', hint: 'Vuông' },
  // Hứng lộc
  catch_bg:      { path: 'assets/img/game/catch-bg.svg',      group: 'Hứng lộc', label: 'Nền sân khấu', hint: 'Dọc 1080×1920' },
  catch_basket:  { path: 'assets/img/game/catch-basket.svg',  group: 'Hứng lộc', label: 'Chiếc mâm hứng lộc', hint: '2:1 trong suốt' },
  catch_red:     { path: 'assets/img/game/catch-red.svg',     group: 'Hứng lộc', label: 'Lì xì đỏ (+6)', hint: 'Trong suốt' },
  catch_gold:    { path: 'assets/img/game/catch-gold.svg',    group: 'Hứng lộc', label: 'Thỏi vàng (+15)', hint: 'Trong suốt' },
  catch_banh:    { path: 'assets/img/game/catch-banh.svg',    group: 'Hứng lộc', label: 'Bánh chưng (+10)', hint: 'Trong suốt' },
  catch_cracker: { path: 'assets/img/game/catch-cracker.svg', group: 'Hứng lộc', label: 'Pháo (−10)', hint: 'Trong suốt' },
  // Đuổi hình bắt chữ: guess_1..guess_8 (không có mặc định – trò chơi tự dùng biểu tượng; đặt `path` để dùng ảnh của bạn)
  guess_1: { path: 'assets/img/game/guess-1.png', group: 'Đuổi hình bắt chữ', label: 'Câu đố 1 (ảnh tùy chọn)', hint: '4:3' },
  guess_2: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 2 (ảnh tùy chọn)', hint: '4:3' },
  guess_3: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 3 (ảnh tùy chọn)', hint: '4:3' },
  guess_4: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 4 (ảnh tùy chọn)', hint: '4:3' },
  guess_5: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 5 (ảnh tùy chọn)', hint: '4:3' },
  guess_6: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 6 (ảnh tùy chọn)', hint: '4:3' },
  guess_7: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 7 (ảnh tùy chọn)', hint: '4:3' },
  guess_8: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 8 (ảnh tùy chọn)', hint: '4:3' },
  guess_9: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 9 (ảnh tùy chọn)', hint: '4:3' },
  guess_10: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 10 (ảnh tùy chọn)', hint: '4:3' },
  guess_11: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 11 (ảnh tùy chọn)', hint: '4:3' },
  guess_12: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 12 (ảnh tùy chọn)', hint: '4:3' },
  guess_13: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 13 (ảnh tùy chọn)', hint: '4:3' },
  guess_14: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 14 (ảnh tùy chọn)', hint: '4:3' },
  guess_15: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 15 (ảnh tùy chọn)', hint: '4:3' },
  guess_16: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 16 (ảnh tùy chọn)', hint: '4:3' },
  guess_17: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 17 (ảnh tùy chọn)', hint: '4:3' },
  guess_18: { path: '', group: 'Đuổi hình bắt chữ', label: 'Câu đố 18 (ảnh tùy chọn)', hint: '4:3' },
  // Tìm lộc ẩn
  hunt_bg:   { path: 'assets/img/game/hunt-bg.png', version: '51853ea7b4a19597817af4da4ac8d003bdea6da7', group: 'Tìm lộc ẩn', label: 'Khung cảnh phố Tết (nền để tìm)', hint: '4:5, nên nhiều chi tiết, ví dụ 1200×1500' },
  hunt_item: { path: 'assets/img/game/hunt-item.png', version: '86e07451a3937ffa0fa1c849b18830fa57168f62', group: 'Tìm lộc ẩn', label: 'Phong bao nhỏ cần tìm', hint: 'Vuông trong suốt' },
};

/** Đường dẫn ảnh của khóa tài nguyên ('' nếu không có ảnh mặc định). */
export const asset = (key) => ASSETS[key]?.path || '';
export const hasAsset = (key) => !!asset(key);
/** URL tuyệt đối (an toàn khi đặt trong biến CSS: url() trong custom property được tính theo file CSS, không theo trang). */
export const assetUrl = (key) => {
  const a = ASSETS[key];
  if (!a?.path) return '';
  const url = new URL(a.path, document.baseURI);
  if (a.version) url.searchParams.set('v', a.version);
  return url.href;
};
/** Gán ảnh nền cho phần tử qua biến CSS. */
export function bindBg(el, key, prop = '--bg') { const u = assetUrl(key); el.style.setProperty(prop, u ? `url("${u}")` : 'none'); }
