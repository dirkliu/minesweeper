/** 计时显示：始终三位，最大 999。 */
export function formatTime(seconds: number): string {
  const value = Math.max(0, Math.min(999, Math.trunc(seconds)))
  return String(value).padStart(3, '0')
}

/** 剩余雷数显示：三位，支持负数（如 -01）。 */
export function formatCounter(value: number): string {
  const rounded = Math.trunc(value)
  if (rounded < 0) {
    return `-${String(Math.min(99, Math.abs(rounded))).padStart(2, '0')}`
  }
  return String(Math.min(999, rounded)).padStart(3, '0')
}
