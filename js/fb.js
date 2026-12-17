// Điểm vào duy nhất tới Firebase SDK. Bản đóng gói sẵn ở vendor/firebase.js (npm run vendor).
// Khi chạy kiểm thử, máy chủ test thay thế module này bằng bản mô phỏng có kiểm tra Rules thật.
export * from '../vendor/firebase.js';
