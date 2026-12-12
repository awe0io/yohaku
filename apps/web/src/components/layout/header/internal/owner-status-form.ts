export const STATUS_DURATIONS = ['30m', '1h', '4h', 'eod', '1d', '1w'] as const

export type StatusDuration = (typeof STATUS_DURATIONS)[number]

export interface RecentStatus {
  desc: string
  emoji: string
}

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const FIXED_TTL: Record<Exclude<StatusDuration, 'eod'>, number> = {
  '30m': 30 * MINUTE,
  '1h': HOUR,
  '4h': 4 * HOUR,
  '1d': DAY,
  '1w': 7 * DAY,
}

export const resolveStatusTtl = (duration: StatusDuration, now: Date) => {
  if (duration !== 'eod') return FIXED_TTL[duration]
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  return Math.max(
    MINUTE,
    Math.round((midnight.getTime() - now.getTime()) / 1000),
  )
}

export const pushRecentStatus = (
  list: RecentStatus[],
  item: RecentStatus,
  max = 5,
): RecentStatus[] => [
  item,
  ...list
    .filter((s) => s.emoji !== item.emoji || s.desc !== item.desc)
    .slice(0, max - 1),
]

const isRecentStatus = (value: unknown): value is RecentStatus =>
  !!value &&
  typeof value === 'object' &&
  typeof (value as RecentStatus).emoji === 'string' &&
  typeof (value as RecentStatus).desc === 'string'

export const parseRecentStatuses = (raw: string | null): RecentStatus[] => {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isRecentStatus) : []
  } catch {
    return []
  }
}
