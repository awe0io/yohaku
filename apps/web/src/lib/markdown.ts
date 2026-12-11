import RemoveMarkdown from 'remove-markdown'

const segmenterCache = new Map<string, Intl.Segmenter>()

const getWordSegmenter = (locale?: string): Intl.Segmenter => {
  const key = locale ?? ''
  let segmenter = segmenterCache.get(key)
  if (!segmenter) {
    segmenter = new Intl.Segmenter(locale, { granularity: 'word' })
    segmenterCache.set(key, segmenter)
  }
  return segmenter
}

export const getWordCountFromText = (text: string, locale?: string): number => {
  if (!text.trim()) return 0

  const segmenter = getWordSegmenter(locale)
  let count = 0
  for (const segment of segmenter.segment(text)) {
    if (segment.isWordLike) count += 1
  }
  return count
}

export const getWordCountFromMd = (text: string, locale?: string): number =>
  getWordCountFromText(RemoveMarkdown(text), locale)

const sliceSurrogateSafe = (text: string, maxUnits: number): string => {
  if (maxUnits <= 0) return ''
  if (text.length <= maxUnits) return text
  const lastCode = text.charCodeAt(maxUnits - 1)
  // Avoid splitting a UTF-16 surrogate pair
  const end =
    lastCode >= 0xD800 && lastCode <= 0xDBFF ? maxUnits - 1 : maxUnits
  return text.slice(0, end)
}

export function getSummaryFromMd(text: string): string
export function getSummaryFromMd(
  text: string,
  options: { count: true; length?: number },
): { description: string; wordCount: number }

export function getSummaryFromMd(
  text: string,
  options: { count?: boolean; length?: number } = {},
) {
  const { count = false, length = 150 } = options
  const rawText = RemoveMarkdown(text)
  const description = sliceSurrogateSafe(rawText, length).replaceAll(/\s/g, ' ')
  if (count) {
    return {
      description,
      wordCount: getWordCountFromText(rawText),
    }
  }
  return description
}
