/** Đường dẫn ảnh của khóa tài nguyên ('' nếu không có ảnh mặc định). */
export const asset = (key) => ASSETS[key]?.path || '';
export const hasAsset = (key) => !!asset(key);
/** Gán ảnh nền cho phần tử qua biến CSS. */
export function bindBg(el, key, prop = '--bg') { const u = asset(key); el.style.setProperty(prop, u ? `url("${u}")` : 'none'); }
