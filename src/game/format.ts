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

const dateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** 将 ISO 时间格式化为本地可读时间；非法值回退为 --。 */
export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '--'
  return dateTimeFormatter.format(date)
}
