// ──────────────────────────────────────────────────────────────────────────────
// CẤU HÌNH FIREBASE – điền 2 giá trị còn thiếu (apiKey, appId) lấy từ:
//   Firebase Console → ⚙ Project settings → General → "Your apps" → Web app → SDK setup and configuration
// Các giá trị này KHÔNG phải bí mật (bất kỳ web app Firebase nào cũng để lộ chúng trên trình duyệt).
// An toàn dữ liệu đến từ Security Rules + Authentication, không phải từ việc giấu các giá trị này.
// Xem docs/FIREBASE_SETUP.md.
// ──────────────────────────────────────────────────────────────────────────────
export const FIREBASE = {
  apiKey: 'AIzaSyD-ebaaBu_umIKzLCaGYjzmu355dDWSmKQ',
  authDomain: 'savepassword-a1933.firebaseapp.com',
  databaseURL: 'https://savepassword-a1933-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'savepassword-a1933',
  storageBucket: 'savepassword-a1933.firebasestorage.app', // hoặc savepassword-a1933.appspot.com – theo đúng Console hiển thị
  appId: '1:46820717659:web:e4cdb766ad67391c83fb7e',
};

export const OPTIONS = {
  // Tên miền "ảo" dùng để biến mã đăng nhập thành email Firebase Auth. KHÔNG gửi thư thật. Đổi sau khi đã cấp mã = mất hết mã.
  emailDomain: 'hlx.example.com',
  // 'auto': thử Firebase Storage trước, nếu lỗi (chưa bật / chưa nâng Blaze) tự chuyển sang ảnh nén ≤150KB lưu nhánh riêng.
  // 'storage': chỉ Storage.  'inline': luôn dùng ảnh nén trong Realtime Database (không cần Storage).
  photoStorage: 'inline',
  maxWishLength: 500,
  minWishLength: 3,
};

// Giá trị mặc định cho Admin bấm "Nạp cấu hình mẫu". Sau đó mọi thứ chỉnh trong khu vực Admin (lưu ở Firebase).
// Mốc thời gian dùng giờ địa phương của sự kiện (tz bên dưới).
export const DEFAULTS = {
  event: {
    name: 'HAPPY LỘC XUÂN – Tết Đinh Mùi 2027',
    startAt: Date.UTC(2027, 1, 5, 13, 0),   // 20:00 ngày 05/02/2027 giờ VN = Giao thừa Đinh Mùi
    endAt: Date.UTC(2027, 1, 9, 16, 59),    // 23:59 ngày 09/02/2027 giờ VN (mùng 4)
    tz: 'Asia/Ho_Chi_Minh',
    lat: 21.0285, lon: 105.8542, place: 'Hà Nội',
    budget: 500000,
  },
  games: {
    envelope: { title: 'Bóc phong bao', desc: '14 bao có lộc, 2 quả pháo ẩn. Mở hết bao an toàn để nhận trọn 570 điểm!', order: 1,
      openAt: Date.UTC(2027, 1, 5, 13, 0), closeAt: Date.UTC(2027, 1, 6, 16, 59), maxAttempts: 2, maxScore: 570, minMs: 2000, maxMs: 300000, enabled: true },
    memory: { title: 'Lật thẻ Tết', desc: 'Ghi nhớ 8 cặp biểu tượng ngày Tết – càng nhanh, càng ít lượt, điểm càng cao.', order: 2,
      openAt: Date.UTC(2027, 1, 6, 1, 0), closeAt: Date.UTC(2027, 1, 7, 16, 59), maxAttempts: 3, maxScore: 300, minMs: 8000, maxMs: 600000, enabled: true },
    catch: { title: 'Hứng lộc', desc: 'Kéo chiếc mâm hứng lì xì và vàng rơi từ trời. Tránh pháo tăng dần về cuối!', order: 3,
      openAt: Date.UTC(2027, 1, 7, 1, 0), closeAt: Date.UTC(2027, 1, 8, 16, 59), maxAttempts: 3, maxScore: 450, minMs: 44000, maxMs: 120000, enabled: true },
    guess: { title: 'Đuổi hình bắt chữ', desc: '8 câu đố hình về ngày Tết. Trả lời nhanh để được nhiều điểm.', order: 4,
      openAt: Date.UTC(2027, 1, 7, 13, 0), closeAt: Date.UTC(2027, 1, 8, 16, 59), maxAttempts: 2, maxScore: 400, minMs: 15000, maxMs: 600000, enabled: true },
    hunt: { title: 'Tìm lộc ẩn', desc: '12 phong bao nhỏ giấu trong khung cảnh phố Tết. Tìm ra trước khi hết giờ.', order: 5,
      openAt: Date.UTC(2027, 1, 8, 1, 0), closeAt: Date.UTC(2027, 1, 9, 16, 59), maxAttempts: 2, maxScore: 600, minMs: 8000, maxMs: 180000, enabled: true },
  },
  prizes: [
    { from: 1, to: 1, amount: 100000 }, { from: 2, to: 2, amount: 70000 }, { from: 3, to: 3, amount: 50000 },
    { from: 4, to: 4, amount: 40000 }, { from: 5, to: 5, amount: 30000 }, { from: 6, to: 10, amount: 20000 },
    { from: 11, to: 15, amount: 12000 }, { from: 16, to: 20, amount: 10000 },
  ],
};
