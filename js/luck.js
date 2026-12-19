// Điều chỉnh xác suất theo chỉ số Lucky riêng của từng thành viên.
export const clampLuck = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(Math.max(-100, Math.min(100, n))) : 0;
};

/**
 * Điều chỉnh xác suất của một kết quả có lợi.
 * 0% giữ nguyên xác suất gốc; +100% tăng mạnh; -100% giảm mạnh.
 * Tính theo odds để kết quả vẫn nằm trong [0, 1].
 */
export function chanceWithLuck(baseChance, luck = 0) {
  const p = Math.max(0, Math.min(1, Number(baseChance) || 0));
  if (p === 0 || p === 1) return p;
  const l = clampLuck(luck);
  if (!l) return p;
  const odds = p / (1 - p);
  const adjustedOdds = odds * Math.exp((l / 100) * 9);
  return adjustedOdds / (1 + adjustedOdds);
}
