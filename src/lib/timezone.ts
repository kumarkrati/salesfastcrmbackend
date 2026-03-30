/**
 * Timezone helpers for IST (Asia/Kolkata, UTC+5:30).
 *
 * IMPORTANT: The database stores timestamps WITHOUT timezone info.
 * The phone app sends IST times via toIso8601String(), and Prisma stores
 * them as-is. So DB values like "13:40:00" mean 1:40 PM IST, not UTC.
 *
 * When querying "today's calls", we need to match against IST midnight
 * as a raw timestamp value (not UTC-adjusted).
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000

/**
 * Get today's date in IST as YYYY-MM-DD
 */
function getISTDateParts(): { year: number; month: number; day: number } {
  const nowUTC = Date.now()
  const istTime = new Date(nowUTC + IST_OFFSET_MS)
  return {
    year: istTime.getUTCFullYear(),
    month: istTime.getUTCMonth(),
    day: istTime.getUTCDate(),
  }
}

/**
 * Get today's start (midnight IST) as a Date for DB queries.
 * Since DB stores IST values as if they were UTC, we return a Date
 * representing midnight with no offset adjustment.
 */
export function todayStartIST(): Date {
  const { year, month, day } = getISTDateParts()
  return new Date(Date.UTC(year, month, day, 0, 0, 0, 0))
}

/**
 * Get tomorrow's start (midnight IST) as a Date for DB queries.
 */
export function tomorrowStartIST(): Date {
  const today = todayStartIST()
  return new Date(today.getTime() + 24 * 60 * 60 * 1000)
}

/**
 * Convert a DB timestamp (stored as IST without tz) to IST date string.
 * Since the value is already IST, we just extract the UTC parts.
 */
export function toISTDateString(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
