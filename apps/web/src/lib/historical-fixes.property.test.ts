import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { resolveRangeAnchor } from '~/components/modules/comment/anchor-resolve'
import {
  entitlementReasonOf,
  shouldUnlockPaywalledContent,
} from '~/components/modules/membership/should-unlock-paywall'
import {
  PEEK_PARAM,
  withoutPeekParam,
  withPeekParam,
} from '~/components/modules/peek/peek-url'
import { type Locale, locales, toAppLocale } from '~/i18n/config'
import { articleMetaOf, narrowMetaForItem } from '~/lib/api/article-meta'
import {
  getContentLocaleRedirect,
  isAppLocale,
  resolveTranslationLanguages,
} from '~/lib/content-locale'
import {
  isValidNoteNidSegment,
  isValidNoteSlugDateParts,
  noteShuffleDirection,
} from '~/lib/note-route'
import { resolveOgLocale } from '~/lib/og-locale'
import { assemblePageMetadata, resolveTwitterCreator } from '~/lib/seo/metadata'

const appLocaleArb = fc.constantFrom<Locale>(...locales)
const bcp47TagArb = fc.constantFrom(
  'zh',
  'zh-CN',
  'zh-Hans',
  'zh-Hans-CN',
  'zh-TW',
  'zh-HK',
  'zh-Hant',
  'zh-Hant-TW',
  'en',
  'en-US',
  'en-GB',
  'ja',
  'ja-JP',
  'ko',
  'ko-KR',
  'fr',
  'de-DE',
  '',
  'invalid-tag',
)

describe('Historical bug fixes — property-based tests', () => {
  describe('BCP-47 locale canonicalization & redirects (a7bfb738d, 98adbf505)', () => {
    it('toAppLocale is idempotent and always returns a valid app locale or null', () => {
      fc.assert(
        fc.property(fc.oneof(bcp47TagArb, fc.string()), (raw) => {
          const mapped = toAppLocale(raw)
          if (mapped !== null) {
            expect(isAppLocale(mapped)).toBe(true)
            expect(toAppLocale(mapped)).toBe(mapped)
          }
        }),
      )
    })

    it('resolveTranslationLanguages emits deduplicated app locales with at most one original', () => {
      fc.assert(
        fc.property(
          appLocaleArb,
          fc.option(bcp47TagArb, { nil: null }),
          fc.array(bcp47TagArb, { maxLength: 8 }),
          (appLocale, sourceLang, availableTranslations) => {
            const res = resolveTranslationLanguages({
              appLocale,
              sourceLang,
              availableTranslations,
            })
            const codes = res.languages.map((l) => l.code)
            expect(new Set(codes).size).toBe(codes.length)
            expect(codes.every((c) => isAppLocale(c))).toBe(true)
            expect(
              res.languages.filter((l) => l.isOriginal).length,
            ).toBeLessThanOrEqual(1)
            expect(isAppLocale(res.displayedLanguage)).toBe(true)
          },
        ),
      )
    })

    it('getContentLocaleRedirect never loops and always converges in at most one hop', () => {
      fc.assert(
        fc.property(
          appLocaleArb,
          fc.option(bcp47TagArb, { nil: undefined }),
          fc.array(bcp47TagArb, { maxLength: 6 }),
          fc.boolean(),
          fc.option(bcp47TagArb, { nil: undefined }),
          (
            requestedLocale,
            sourceLang,
            availableTranslations,
            isTranslated,
            targetLang,
          ) => {
            const translation = {
              sourceLang: sourceLang ?? 'zh',
              availableTranslations,
              isTranslated,
              targetLang: targetLang ?? requestedLocale,
            } as any
            const target = getContentLocaleRedirect(
              requestedLocale,
              translation,
            )
            if (target !== null) {
              expect(target).not.toBe(requestedLocale)
              expect(isAppLocale(target)).toBe(true)
              // Second hop must settle (no redirect chains or loops)
              expect(getContentLocaleRedirect(target, translation)).toBeNull()
            }
          },
        ),
      )
    })
  })

  describe('OG Accept-Language negotiation (a522fb4de)', () => {
    it('always returns a valid app locale for arbitrary Accept-Language headers', () => {
      fc.assert(
        fc.property(fc.option(fc.string(), { nil: null }), (header) => {
          const locale = resolveOgLocale(header)
          expect(isAppLocale(locale)).toBe(true)
        }),
      )
    })

    it('prefers the highest-q supported tag regardless of header order', () => {
      fc.assert(
        fc.property(
          appLocaleArb,
          appLocaleArb.filter((l) => l !== 'zh'),
          fc.integer({ min: 1, max: 4 }),
          fc.integer({ min: 5, max: 9 }),
          (lowLocale, highLocale, lowQ, highQ) => {
            fc.pre(lowLocale !== highLocale)
            const h1 = `${lowLocale};q=0.${lowQ}, ${highLocale};q=0.${highQ}`
            const h2 = `${highLocale};q=0.${highQ}, ${lowLocale};q=0.${lowQ}`
            expect(resolveOgLocale(h1)).toBe(highLocale)
            expect(resolveOgLocale(h2)).toBe(highLocale)
          },
        ),
      )
    })
  })

  describe('Peek modal query parameter preservation (f7895a144)', () => {
    const paramKeyArb = fc
      .stringMatching(/^[a-z][a-z0-9_-]{0,8}$/)
      .filter((k) => k !== PEEK_PARAM)
    const paramValArb = fc.stringMatching(/^[a-zA-Z0-9._-]{0,12}$/)

    it('preserves unrelated query params across withPeekParam -> withoutPeekParam round-trip', () => {
      fc.assert(
        fc.property(
          fc.array(fc.tuple(paramKeyArb, paramValArb), { maxLength: 5 }),
          fc.stringMatching(/^\/[a-z0-9/_-]{1,20}$/),
          (entries, target) => {
            const base = new URL('https://example.com/timeline')
            for (const [k, v] of entries) base.searchParams.set(k, v)
            const withPeek = withPeekParam(base.toString(), target)
            const parsedWith = new URL(withPeek, 'https://example.com')

            expect(parsedWith.searchParams.get(PEEK_PARAM)).toBe(target)
            for (const [k, v] of base.searchParams.entries()) {
              expect(parsedWith.searchParams.get(k)).toBe(v)
            }

            // Idempotent
            expect(
              withPeekParam(
                new URL(withPeek, 'https://example.com').toString(),
                target,
              ),
            ).toBe(withPeek)

            // Round-trip removal restores original query
            const restored = withoutPeekParam(
              new URL(withPeek, 'https://example.com').toString(),
            )
            expect(restored).toBe(`${base.pathname}${base.search}`)
          },
        ),
      )
    })
  })

  describe('Note nid/date validation & shuffle direction (7ac83bd8e, e388c76fe)', () => {
    it('isValidNoteNidSegment matches positive safe integers without leading zeros', () => {
      fc.assert(
        fc.property(fc.integer({ min: 1, max: 1_000_000 }), (n) => {
          expect(isValidNoteNidSegment(String(n))).toBe(true)
          expect(isValidNoteNidSegment(`0${n}`)).toBe(false)
          expect(isValidNoteNidSegment(`-${n}`)).toBe(false)
          expect(isValidNoteNidSegment(`+${n}`)).toBe(false)
        }),
      )
    })

    it('isValidNoteSlugDateParts matches exact UTC calendar validity', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1000, max: 9999 }),
          fc.integer({ min: 1, max: 12 }),
          fc.integer({ min: 1, max: 35 }),
          (y, m, d) => {
            const probe = new Date(Date.UTC(y, m - 1, d))
            const isRealDate =
              probe.getUTCFullYear() === y &&
              probe.getUTCMonth() + 1 === m &&
              probe.getUTCDate() === d
            expect(
              isValidNoteSlugDateParts(String(y), String(m), String(d)),
            ).toBe(isRealDate)
          },
        ),
      )
    })

    it('noteShuffleDirection is antisymmetric and irreflexive', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100_000 }),
          fc.integer({ min: 1, max: 100_000 }),
          (a, b) => {
            expect(noteShuffleDirection(a, a)).toBeNull()
            if (a !== b) {
              const ab = noteShuffleDirection(a, b)
              const ba = noteShuffleDirection(b, a)
              expect(ab).not.toBeNull()
              expect(ab).not.toBe(ba)
            }
          },
        ),
      )
    })
  })

  describe('Multilingual SEO metadata & alternates.types merge (41c2d7709, 75d481f65, 58a45f8fb)', () => {
    it('always produces self-sufficient OG/Twitter blocks and preserves base RSS feed type', () => {
      fc.assert(
        fc.property(
          appLocaleArb,
          fc.stringMatching(/^\/[a-z0-9/-]{0,20}$/),
          fc.option(fc.string({ minLength: 1, maxLength: 30 }), {
            nil: undefined,
          }),
          fc.string({ minLength: 1, maxLength: 30 }),
          fc.string({ minLength: 1, maxLength: 40 }),
          fc.option(fc.stringMatching(/^@?[a-zA-Z0-9_]{1,15}$/), {
            nil: undefined,
          }),
          (locale, path, title, siteTitle, siteDesc, rawHandle) => {
            const meta = assemblePageMetadata({
              locale,
              path,
              title,
              seo: { title: siteTitle, description: siteDesc },
              twitterCreator: rawHandle
                ? resolveTwitterCreator({ x: rawHandle })
                : undefined,
              types: {
                'application/rss+xml': [
                  { url: 'notes/feed', title: 'Notes RSS' },
                ],
              },
            })

            expect(meta.openGraph?.url).toBe(meta.alternates?.canonical)
            expect(meta.openGraph?.images).toBeDefined()
            expect(meta.twitter?.images).toBeDefined()

            const rssEntries = meta.alternates?.types?.['application/rss+xml']
            expect(Array.isArray(rssEntries)).toBe(true)
            expect((rssEntries as unknown[]).length).toBe(2)

            if (rawHandle) {
              expect(meta.twitter?.creator).toMatch(/^@[^@]/)
            }
          },
        ),
      )
    })
  })

  describe('Detail meta narrowing & unwrapping (e2c1b3901, d20659de9, 7c75eaf48)', () => {
    it('narrowMetaForItem isolates target item interaction & translation without leaking siblings', () => {
      const idArb = fc.stringMatching(/^[a-z0-9]{4,12}$/)
      fc.assert(
        fc.property(
          idArb,
          idArb,
          fc.integer({ min: 0, max: 10_000 }),
          fc.integer({ min: 0, max: 10_000 }),
          fc.boolean(),
          (idA, idB, readsA, readsB, likedA) => {
            fc.pre(idA !== idB)
            const rawMeta: any = {
              interaction: {
                [idA]: { readCount: readsA, likeCount: 1, isLiked: likedA },
                [idB]: { readCount: readsB, likeCount: 99, isLiked: !likedA },
              },
              translation: {
                [idA]: {
                  article: {
                    sourceLang: 'zh',
                    targetLang: 'en',
                    isTranslated: true,
                    availableTranslations: ['en'],
                  },
                },
                [idB]: {
                  article: {
                    sourceLang: 'ja',
                    targetLang: 'ja',
                    isTranslated: false,
                    availableTranslations: [],
                  },
                },
              },
            }

            const narrowed = narrowMetaForItem(rawMeta, { id: idA })
            const view = articleMetaOf(narrowed)
            expect(view.readCount).toBe(readsA)
            expect(view.isLiked).toBe(likedA)
            expect(view.translation?.sourceLang).toBe('zh')
            expect(view.translation?.isTranslated).toBe(true)
          },
        ),
      )
    })
  })

  describe('Paywall unlock guard (870b9a6a9)', () => {
    it('unlocks iff reason === locked and (isMember || isOwner), and tolerates missing entitlement', () => {
      const reasonArb = fc.constantFrom(
        undefined,
        'locked' as const,
        'public' as const,
        'membership' as const,
        'owner' as const,
        'free-window' as const,
        'purchase' as const,
      )
      fc.assert(
        fc.property(
          reasonArb,
          fc.boolean(),
          fc.boolean(),
          (reason, isMember, isOwner) => {
            expect(
              shouldUnlockPaywalledContent({ reason, isMember, isOwner }),
            ).toBe(reason === 'locked' && (isMember || isOwner))
          },
        ),
      )

      expect(entitlementReasonOf(undefined)).toBeUndefined()
      expect(entitlementReasonOf({ locked: true } as any)).toBe('locked')
      expect(entitlementReasonOf({ locked: false } as any)).toBeUndefined()
    })
  })

  describe('Myers bit-parallel fuzzy anchor resolver — exact equivalence to brute-force spec', () => {
    const naiveLevenshtein = (a: string, b: string): number => {
      const m = a.length
      const n = b.length
      const dp = Array.from({ length: m + 1 }, () =>
        new Array<number>(n + 1).fill(0),
      )
      for (let i = 0; i <= m; i++) dp[i]![0] = i
      for (let j = 0; j <= n; j++) dp[0]![j] = j
      for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
          dp[i]![j] =
            a[i - 1] === b[j - 1]
              ? dp[i - 1]![j - 1]!
              : 1 + Math.min(dp[i - 1]![j - 1]!, dp[i - 1]![j]!, dp[i]![j - 1]!)
        }
      }
      return dp[m]![n]!
    }

    const naiveContextScore = (
      text: string,
      start: number,
      end: number,
      prefix: string,
      suffix: string,
    ): number => {
      let score = 0
      if (prefix.length > 0) {
        const before = text.slice(Math.max(0, start - prefix.length), start)
        let matched = 0
        for (let i = 0; i < Math.min(before.length, prefix.length); i++) {
          if (before[before.length - 1 - i] === prefix[prefix.length - 1 - i])
            matched++
          else break
        }
        score += matched / prefix.length
      }
      if (suffix.length > 0) {
        const after = text.slice(end, end + suffix.length)
        let matched = 0
        for (let i = 0; i < Math.min(after.length, suffix.length); i++) {
          if (after[i] === suffix[i]) matched++
          else break
        }
        score += matched / suffix.length
      }
      const parts = (prefix.length > 0 ? 1 : 0) + (suffix.length > 0 ? 1 : 0)
      return parts > 0 ? score / parts : 0
    }

    const naiveBestFuzzy = (
      text: string,
      quote: string,
      prefix: string,
      suffix: string,
    ) => {
      const qLen = quote.length
      if (qLen === 0 || text.length === 0) return null
      const minW = Math.max(1, Math.floor(qLen * 0.6))
      const maxW = Math.min(text.length, Math.ceil(qLen * 1.4))
      let best: {
        start: number
        end: number
        sim: number
        combined: number
      } | null = null
      for (let w = minW; w <= maxW; w++) {
        for (let s = 0; s <= text.length - w; s++) {
          const cand = text.slice(s, s + w)
          const sim = 1 - naiveLevenshtein(cand, quote) / Math.max(w, qLen)
          if (sim < 0.6) continue
          const combined =
            sim * 0.7 + naiveContextScore(text, s, s + w, prefix, suffix) * 0.3
          if (!best || combined > best.combined + 1e-12) {
            best = { start: s, end: s + w, sim, combined }
          }
        }
      }
      return best
    }

    it('matches brute-force global optimum with zero false negatives on random ASCII & CJK inputs', () => {
      const alphabet = ['a', 'b', 'c', 'd', 'e', '纸', '墨', '风']
      const smallStr = (min: number, max: number) =>
        fc
          .array(fc.constantFrom(...alphabet), {
            minLength: min,
            maxLength: max,
          })
          .map((chars) => chars.join(''))

      fc.assert(
        fc.property(
          smallStr(1, 24),
          smallStr(2, 10),
          smallStr(0, 3),
          smallStr(0, 3),
          (text, quote, prefix, suffix) => {
            // Skip exact-substring cases (handled by Layer 2 before fuzzy)
            fc.pre(!text.includes(quote))

            const expected = naiveBestFuzzy(text, quote, prefix, suffix)
            const actual = resolveRangeAnchor(
              {
                mode: 'range',
                blockId: 'b1',
                blockType: 'paragraph',
                blockFingerprint: 'stale',
                startOffset: 0,
                endOffset: 1,
                quote,
                prefix,
                suffix,
                snapshotText: quote,
              },
              [
                {
                  blockId: 'b1',
                  fingerprint: 'fresh',
                  index: 0,
                  textContent: text,
                  type: 'paragraph',
                },
              ],
            )

            if (!expected) {
              expect(actual.status).toBe('block-fallback')
            } else {
              expect(actual.status).toBe('fuzzy')
              const actualCombined =
                (actual.similarity ?? 0) * 0.7 +
                naiveContextScore(
                  text,
                  actual.startOffset,
                  actual.endOffset,
                  prefix,
                  suffix,
                ) *
                  0.3
              expect(actualCombined).toBeCloseTo(expected.combined, 10)
            }
          },
        ),
        { numRuns: 300 },
      )
    })
  })
})
