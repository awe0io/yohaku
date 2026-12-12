import { describe, expect, it } from 'vitest'

import {
  parseRecentStatuses,
  pushRecentStatus,
  resolveStatusTtl,
} from './owner-status-form'

describe('resolveStatusTtl', () => {
  const now = new Date(2026, 11, 12, 17, 30, 0)

  it('converts fixed presets to seconds', () => {
    expect(resolveStatusTtl('30m', now)).toBe(30 * 60)
    expect(resolveStatusTtl('1h', now)).toBe(60 * 60)
    expect(resolveStatusTtl('4h', now)).toBe(4 * 60 * 60)
    expect(resolveStatusTtl('1d', now)).toBe(24 * 60 * 60)
    expect(resolveStatusTtl('1w', now)).toBe(7 * 24 * 60 * 60)
  })

  it('runs end-of-day to the next local midnight', () => {
    expect(resolveStatusTtl('eod', now)).toBe(6 * 60 * 60 + 30 * 60)
  })

  it('keeps end-of-day at least one minute just before midnight', () => {
    expect(resolveStatusTtl('eod', new Date(2026, 11, 12, 23, 59, 50))).toBe(60)
  })
})

describe('pushRecentStatus', () => {
  it('puts the newest first and drops duplicates', () => {
    const list = [
      { emoji: '💻', desc: '写代码' },
      { emoji: '🎧', desc: '听歌' },
    ]
    expect(pushRecentStatus(list, { emoji: '🎧', desc: '听歌' })).toEqual([
      { emoji: '🎧', desc: '听歌' },
      { emoji: '💻', desc: '写代码' },
    ])
  })

  it('caps the list length', () => {
    const list = Array.from({ length: 5 }, (_, i) => ({
      emoji: '📖',
      desc: `第 ${i} 本`,
    }))
    const next = pushRecentStatus(list, { emoji: '✈️', desc: '在路上' }, 5)
    expect(next).toHaveLength(5)
    expect(next[0]).toEqual({ emoji: '✈️', desc: '在路上' })
    expect(next.at(-1)).toEqual({ emoji: '📖', desc: '第 3 本' })
  })
})

describe('parseRecentStatuses', () => {
  it('returns an empty list for missing or malformed storage', () => {
    expect(parseRecentStatuses(null)).toEqual([])
    expect(parseRecentStatuses('{oops')).toEqual([])
    expect(parseRecentStatuses('{"emoji":"🎧"}')).toEqual([])
  })

  it('keeps only well-formed entries', () => {
    expect(
      parseRecentStatuses(
        JSON.stringify([{ emoji: '🎧', desc: '听歌' }, { emoji: 1 }, null]),
      ),
    ).toEqual([{ emoji: '🎧', desc: '听歌' }])
  })
})
