/**
 * 作息时间。
 * 开始时间来自用户提供的本科课表截图（问题/微信图片_20261129194939_410_3.jpg，
 * 2026-2027 学年第一学期第 13 周课表左侧的时间栏）。
 * 结束时按每节 45 分钟推算，教务处调整时以教务系统为准。
 */

export const PERIOD_START = [
  '08:00',
  '08:50',
  '09:50',
  '10:40',
  '11:30',
  '14:05',
  '14:55',
  '15:45',
  '16:40',
  '17:30',
  '18:30',
  '19:20',
  '20:10',
] as const

export const PERIOD_COUNT = PERIOD_START.length

/** 一个时间段：'1-2 节' -> '08:00–09:35' */
export function periodRange(start: number, end: number): string {
  if (!start) return ''
  const a = PERIOD_START[start - 1]
  const b = PERIOD_START[end - 1] ?? PERIOD_START[start - 1]
  if (!a) return ''
  if (!b) return a
  const [h, m] = b.split(':').map(Number)
  const total = h * 60 + m + 45
  const eh = String(Math.floor(total / 60) % 24).padStart(2, '0')
  const em = String(total % 60).padStart(2, '0')
  return `${a}–${eh}:${em}`
}
