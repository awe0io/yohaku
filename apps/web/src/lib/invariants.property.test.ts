import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import {
  buildCommentTreeItem,
  groupCommentsByQuote,
} from '~/components/modules/comment/thread'
import { groupTocItems } from '~/components/modules/toc/TocTree'
import {
  isRenderInShadowDOM,
  parseShouldCollapsedFromAttrs,
  shouldInjectHostStyles,
} from '~/components/ui/code-highlighter/attrs'
import { morphFrom } from '~/components/ui/image/lightbox-motion'
import { createContainerRule } from '~/components/ui/markdown/parsers/container'
import { dayOfYear } from '~/lib/datetime'
import {
  detectStops,
  simplifySegmentsToTarget,
  splitTrackSegments,
} from '~/lib/gpx-to-track.client'
import {
  getTweetId,
  isBilibiliUrl,
  isFigmaUrl,
  isMozillaUrl,
  isNpmUrl,
  isTMDBUrl,
  isTweetUrl,
  isWikipediaUrl,
  isXiaoHongShuUrl,
} from '~/lib/link-parser'
import { LiveDeskTransportCoordinator } from '~/lib/live-desk/transport-coordinator'
import { getSummaryFromMd } from '~/lib/markdown'
import {
  buildNotePath,
  getNoteRouteParams,
  parseNotePath,
} from '~/lib/note-route'
import { isLatinOnly } from '~/lib/og-shared'
import { createPhotoGallery } from '~/lib/photo-zoom'
import { routeBuilder, Routes } from '~/lib/route-builder'
import { parseSkillFrontmatter } from '~/lib/skill-frontmatter'
import {
  isNoteModel,
  isPageModel,
  isPostModel,
  urlBuilder,
} from '~/lib/url-builder'
import { shouldSkipIntl } from '~/proxy'
import { shouldApplyLocalizedUpdate } from '~/socket/handlers/util-update'

describe('Implicit invariants — property tests, stateful model checks & exhaustive proofs', () => {
  describe('1. Security monotonicity in ContainerRule', () => {
    it('propagates allowsScript=false and disableParsingRawHTML into nested banner & grid Markdown', () => {
      const rule = createContainerRule({
        allowsScript: false,
        disableParsingRawHTML: true,
        disabledTypes: ['htmlBlock', 'htmlSelfClosing'] as any,
      })

      const bannerMatch = rule.match(
        '::: note\n<script>alert(1)</script>\n:::\n',
        {} as any,
        '',
      )
      expect(bannerMatch).not.toBeNull()
      const bannerNode = rule.parse(bannerMatch!, (() => null) as any, {} as any)
      const bannerEl = rule.render!(bannerNode, (() => null) as any, { key: '0' }) as any
      expect(bannerEl.props.security.allowsScript).toBe(false)
      expect(bannerEl.props.security.disableParsingRawHTML).toBe(true)

      const gridMatch = rule.match(
        '::: grid {cols=2}\n<script>alert(1)</script>\n:::\n',
        {} as any,
        '',
      )
      expect(gridMatch).not.toBeNull()
      const gridNode = rule.parse(gridMatch!, (() => null) as any, {} as any)
      const gridEl = rule.render!(gridNode, (() => null) as any, { key: '1' }) as any
      expect(gridEl.props.children.props.allowsScript).toBe(false)
      expect(gridEl.props.children.props.disableParsingRawHTML).toBe(true)
    })

    it('uses anchored container names so ::: notebook does not match note', () => {
      const rule = createContainerRule({ allowsScript: false })
      expect(
        rule.match('::: notebook\nhello\n:::\n', {} as any, ''),
      ).toBeNull()
    })
  })

  describe('2. Note routing equivalence, round-trip & model guard disjointness', () => {
    it('routeBuilder(Routes.Note, getNoteRouteParams(n)) === buildNotePath(n)', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100_000 }),
          fc.string({ minLength: 1, maxLength: 30 }),
          fc.integer({
            min: Date.UTC(2000, 0, 1),
            max: Date.UTC(2035, 11, 31),
          }),
          (nid, slug, ts) => {
            const note = {
              nid,
              slug,
              createdAt: new Date(ts).toISOString(),
            }
            expect(routeBuilder(Routes.Note, getNoteRouteParams(note))).toBe(
              buildNotePath(note),
            )
          },
        ),
      )
    })

    it('parseNotePath(buildNotePath(note)) round-trips arbitrary slugs & passwords', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100_000 }),
          fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !s.includes('\0')),
          fc.integer({
            min: Date.UTC(1970, 0, 1),
            max: Date.UTC(2099, 11, 31),
          }),
          fc.option(fc.string({ minLength: 1, maxLength: 16 }), { nil: undefined }),
          (nid, slug, ts, password) => {
            const createdAt = new Date(ts)
            const path = buildNotePath({ nid, slug, createdAt, password })
            const parsed = parseNotePath(path)
            expect(parsed).toEqual({
              kind: 'slug',
              year: createdAt.getUTCFullYear(),
              month: createdAt.getUTCMonth() + 1,
              day: createdAt.getUTCDate(),
              slug,
              password,
            })
          },
        ),
      )
    })

    it('routeBuilder never serializes undefined query params', () => {
      const url = routeBuilder(Routes.Posts, {
        page: undefined,
        size: 10,
        sortBy: undefined,
      })
      expect(url).toBe('/posts?size=10')
      expect(url).not.toContain('undefined')
    })

    it('isPostModel, isPageModel, isNoteModel are pairwise disjoint and slugged notes route properly', () => {
      fc.assert(
        fc.property(
          fc.boolean(),
          fc.boolean(),
          fc.boolean(),
          fc.boolean(),
          (hasTitle, hasSlug, hasOrder, hasNid) => {
            const model: any = {
              ...(hasTitle ? { title: 'Title' } : {}),
              ...(hasSlug ? { slug: 'my-slug' } : {}),
              ...(hasOrder ? { order: 1 } : {}),
              ...(hasNid ? { nid: 42, createdAt: '2026-05-01T00:00:00Z' } : {}),
            }
            const matches = [
              isPostModel(model),
              isPageModel(model),
              isNoteModel(model),
            ].filter(Boolean)
            expect(matches.length).toBeLessThanOrEqual(1)
          },
        ),
      )

      const sluggedNote: any = {
        title: 'Diary',
        nid: 42,
        slug: 'diary',
        createdAt: '2026-05-01T00:00:00Z',
      }
      expect(urlBuilder.build(sluggedNote)).toBe('/notes/2026/5/1/diary')
    })
  })

  describe('3. proxy.ts shouldSkipIntl allows dotted content slugs', () => {
    it('does not skip i18n for dotted content slugs while skipping static assets', () => {
      const dottedContentPaths = [
        '/posts/dev/next.js-16',
        '/posts/tag/node.js',
        '/notes/2025/1/1/v2.0',
        '/skills/my.skill',
        '/en/posts/dev/react-19.3',
      ]
      for (const path of dottedContentPaths) {
        expect(shouldSkipIntl(path)).toBe(false)
      }

      const staticPaths = [
        '/favicon.ico',
        '/fonts/kopub.css',
        '/images/cover.webp',
        '/robots.txt',
        '/api/health',
      ]
      for (const path of staticPaths) {
        expect(shouldSkipIntl(path)).toBe(true)
      }
    })
  })

  describe('4. Markdown summary length & surrogate safety', () => {
    it('caps description length at default 150 even with { count: true } and never splits surrogate pairs', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 600 }),
          fc.integer({ min: 1, max: 200 }),
          (text, len) => {
            const withDefault = getSummaryFromMd(text, { count: true })
            expect(withDefault.description.length).toBeLessThanOrEqual(150)

            const withCustom = getSummaryFromMd(`${'😀'.repeat(80)}${text}`, {
              count: true,
              length: len,
            })
            expect(withCustom.description.length).toBeLessThanOrEqual(len)
            const last = withCustom.description.charCodeAt(
              withCustom.description.length - 1,
            )
            expect(last >= 0xD800 && last <= 0xDBFF).toBe(false)
          },
        ),
      )
    })
  })

  describe('5. TocTree heading conservation', () => {
    it('preserves 100% of headings in order regardless of leading depth', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 1, max: 6 }), { minLength: 0, maxLength: 30 }),
          fc.integer({ min: 1, max: 6 }),
          (depths, rootDepth) => {
            const toc = depths.map((depth, index) => ({
              depth,
              index,
              title: `H${index}`,
              anchorId: `h-${index}`,
              $heading: null as any,
            }))
            const groups = groupTocItems(toc, rootDepth)
            const flattened = groups.flatMap((g) => [g.parent, ...g.children])
            expect(flattened.map((x) => x.anchorId)).toEqual(
              toc.map((x) => x.anchorId),
            )
          },
        ),
      )
    })
  })

  describe('6. Photo gallery strict weak ordering', () => {
    it('always orders connected elements by DOM position even when null-element photos are interspersed', () => {
      const prevNode = globalThis.Node
      ;(globalThis as any).Node = {
        DOCUMENT_POSITION_PRECEDING: 2,
        DOCUMENT_POSITION_FOLLOWING: 4,
      }
      try {
        const makeEl = (pos: number) =>
          ({
            pos,
            compareDocumentPosition(other: { pos: number }) {
              if (pos < other.pos) return 4
              if (pos > other.pos) return 2
              return 0
            },
          }) as any

        fc.assert(
          fc.property(
            fc.array(
              fc.record({
                id: fc.uuid(),
                pos: fc.option(fc.integer({ min: 0, max: 100 }), { nil: null }),
              }),
              { minLength: 2, maxLength: 15 },
            ),
            (items) => {
              const gallery = createPhotoGallery()
              for (const item of items) {
                gallery.update({
                  id: item.id,
                  src: `https://img/${item.id}`,
                  element: item.pos === null ? null : makeEl(item.pos),
                } as any)
              }
              const snap = gallery.getSnapshot()
              const connectedPositions = snap
                .filter((p) => p.element !== null)
                .map((p) => (p.element as any).pos as number)
              for (let i = 1; i < connectedPositions.length; i++) {
                expect(connectedPositions[i]!).toBeGreaterThanOrEqual(
                  connectedPositions[i - 1]!,
                )
              }
            },
          ),
        )
      } finally {
        ;(globalThis as any).Node = prevNode
      }
    })
  })

  describe('7. Lightbox morphFrom finiteness', () => {
    it('always produces finite CSS transforms and non-negative insets for any non-negative boxes', () => {
      const boxArb = fc.record({
        left: fc.double({ min: -2000, max: 2000, noNaN: true }),
        top: fc.double({ min: -2000, max: 2000, noNaN: true }),
        width: fc.double({ min: 0, max: 4000, noNaN: true }),
        height: fc.double({ min: 0, max: 4000, noNaN: true }),
      })

      fc.assert(
        fc.property(boxArb, boxArb, (source, target) => {
          const { transform, clipPath } = morphFrom(source, target)
          expect(transform).not.toContain('NaN')
          expect(transform).not.toContain('Infinity')
          expect(clipPath).not.toContain('NaN')
          expect(clipPath).not.toContain('Infinity')
          const insets = [...clipPath.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) =>
            Number(m[0]),
          )
          expect(insets.every((v) => Number.isFinite(v) && v >= 0)).toBe(true)
        }),
      )
    })
  })

  describe('8. dayOfYear DST-proof exhaustive check', () => {
    it('returns exact 1..365 for 2026 and 1..366 for leap year 2024 at 00:30 and 23:30 local time', () => {
      for (const [year, expectedDays] of [
        [2026, 365],
        [2024, 366],
      ] as const) {
        let count = 0
        for (let m = 0; m < 12; m++) {
          const daysInMonth = new Date(year, m + 1, 0).getDate()
          for (let d = 1; d <= daysInMonth; d++) {
            count++
            expect(dayOfYear(new Date(year, m, d, 0, 30, 0))).toBe(count)
            expect(dayOfYear(new Date(year, m, d, 23, 30, 0))).toBe(count)
          }
        }
        expect(count).toBe(expectedDays)
      }
    })
  })

  describe('9. Live Desk transport coordinator stateful model check', () => {
    it('never rolls back a superseded epoch and always clamps setTimeout delays to 32-bit signed int', () => {
      const MAX_INT32 = 2_147_483_647
      const makePayload = (epoch: string, revision: number, expiresInMs: number) => ({
        epoch,
        revision,
        schemaVersion: 2,
        projection: {
          application: { activity: null, displayName: 'Editor', icon: null, window: null },
          availability: 'active' as const,
          expiresAt: new Date(Date.UTC(2026, 6, 16) + expiresInMs).toISOString(),
          media: null,
          updatedAt: new Date(Date.UTC(2026, 6, 16)).toISOString(),
        },
      })

      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              transport: fc.constantFrom<'rest' | 'socket'>('rest', 'socket'),
              epochIdx: fc.integer({ min: 0, max: 4 }),
              revision: fc.integer({ min: 1, max: 20 }),
              expiresInMs: fc.oneof(
                fc.integer({ min: 1000, max: 600_000 }),
                fc.integer({ min: MAX_INT32 + 1000, max: MAX_INT32 * 4 }),
              ),
            }),
            { minLength: 3, maxLength: 30 },
          ),
          (events) => {
            const scheduledDelays: number[] = []
            const nowMs = Date.UTC(2026, 6, 16)
            const coordinator = new LiveDeskTransportCoordinator({
              now: () => nowMs,
              onResync: () => {},
              onStateChange: () => {},
              scheduler: {
                setTimeout: (_cb, delay) => {
                  scheduledDelays.push(delay)
                  return scheduledDelays.length
                },
                clearTimeout: () => {},
              },
            })
            coordinator.setEnabled(true)

            const epochs = [
              '01K0A5P1KD0QAFMZKVFNFC7AF0',
              '01K0A5P1KD0QAFMZKVFNFC7AF1',
              '01K0A5P1KD0QAFMZKVFNFC7AF2',
              '01K0A5P1KD0QAFMZKVFNFC7AF3',
              '01K0A5P1KD0QAFMZKVFNFC7AF4',
            ]
            const retired = new Set<string>()
            let prevEpoch: string | null = null

            for (const ev of events) {
              const payload = makePayload(
                epochs[ev.epochIdx]!,
                ev.revision,
                ev.expiresInMs,
              )
              if (ev.transport === 'rest') coordinator.acceptRest(payload)
              else coordinator.acceptSocket(payload)

              const curEpoch = coordinator.getState().publicState?.epoch ?? null
              if (curEpoch !== null) {
                // Must NEVER regress into a retired epoch
                expect(retired.has(curEpoch)).toBe(false)
                if (prevEpoch !== null && curEpoch !== prevEpoch) {
                  retired.add(prevEpoch)
                }
                prevEpoch = curEpoch
              }
            }

            // Every scheduled delay must fit in 32-bit signed int (no 1ms hot-loop overflow)
            for (const delay of scheduledDelays) {
              expect(delay).toBeGreaterThan(0)
              expect(delay).toBeLessThanOrEqual(MAX_INT32)
            }
          },
        ),
      )
    })
  })

  describe('10. Localized WS update BCP-47 canonical matching', () => {
    it('treats canonical locale aliases as equal', () => {
      const pairs: [string, string, boolean][] = [
        ['zh-CN', 'zh', true],
        ['zh-Hans', 'zh', true],
        ['zh-Hant-TW', 'zh-TW', true],
        ['en-US', 'en', true],
        ['ja-JP', 'ja', true],
        ['ko-KR', 'ko', true],
        ['en-US', 'zh-CN', false],
        ['zh-TW', 'zh', false],
      ]
      for (const [a, b, expected] of pairs) {
        expect(shouldApplyLocalizedUpdate(a, b)).toBe(expected)
        expect(shouldApplyLocalizedUpdate(b, a)).toBe(expected)
      }
    })
  })

  describe('11. Comment tree acyclicity & quote-grouping conservation', () => {
    it('buildCommentTreeItem produces an acyclic tree with exact node conservation despite duplicates & cycles', () => {
      const countNodes = (node: { children: any[] }, seen = new Set<any>()): number => {
        expect(seen.has(node)).toBe(false)
        seen.add(node)
        return 1 + node.children.reduce((acc, c) => acc + countNodes(c, seen), 0)
      }

      const root: any = {
        id: 'root',
        createdAt: '2026-01-01T00:00:00Z',
        replies: [
          { id: 'r1', parentCommentId: 'r2', createdAt: '2026-01-01T00:01:00Z' },
          { id: 'r2', parentCommentId: 'r1', createdAt: '2026-01-01T00:02:00Z' },
          { id: 'r1', parentCommentId: 'root', createdAt: '2026-01-01T00:01:00Z' },
          { id: 'root', parentCommentId: 'root', createdAt: '2026-01-01T00:03:00Z' },
        ],
      }

      const tree = buildCommentTreeItem(root)
      expect((tree.replies ?? []).map((r) => r.id)).toEqual(['r1', 'r2'])
      expect(countNodes(tree)).toBe(1 + (tree.replies ?? []).length)
    })

    it('groupCommentsByQuote conserves all comments including orphaned replies', () => {
      const comments: any[] = [
        { id: 'c1', createdAt: '2026-01-01T00:00:00Z' },
        {
          id: 'orphan-reply',
          rootCommentId: 'deleted-root',
          parentCommentId: 'deleted-root',
          createdAt: '2026-01-01T00:05:00Z',
        },
      ]
      const res = groupCommentsByQuote(comments, [])
      const totalInSections = res.sections.reduce(
        (acc, s) => acc + s.comments.length,
        0,
      )
      expect(totalInSections).toBe(res.counts.total)
      expect(totalInSections).toBe(comments.length)
    })
  })

  describe('12. GPX simplification target bound & stop detection', () => {
    it('always satisfies points.length <= targetPoints on closed-loop tracks', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 10, max: 60 }),
          fc.integer({ min: 3, max: 12 }),
          (n, target) => {
            const loop = Array.from({ length: n }, (_, i) => {
              const angle = (i / (n - 1)) * Math.PI * 2
              return {
                lat: 35.68 + Math.sin(angle) * 0.05,
                lon: 139.76 + Math.cos(angle) * 0.05,
                ele: null,
                timeMs: Date.UTC(2026, 0, 1) + i * 60_000,
              }
            })
            const simplified = simplifySegmentsToTarget([loop], target)
            const count = simplified.reduce((acc, s) => acc + s.length, 0)
            expect(count).toBeLessThanOrEqual(target)
          },
        ),
      )
    })

    it('does not invent false stops across a 10h 10km GPS gap or duplicate-timestamp teleport', () => {
      const points = [
        { lat: 35.68, lon: 139.76, ele: null, timeMs: Date.UTC(2026, 0, 1, 0, 0) },
        { lat: 35.77, lon: 139.76, ele: null, timeMs: Date.UTC(2026, 0, 1, 10, 0) },
        { lat: 36.2, lon: 139.76, ele: null, timeMs: Date.UTC(2026, 0, 1, 10, 0) },
      ]
      const segments = splitTrackSegments(points)
      expect(detectStops(segments)).toEqual([])
    })
  })

  describe('13. OG Korean script detection, skill frontmatter, link parser & code attrs', () => {
    it('detects Korean Hangul, Japanese Kana, and Chinese Han as non-Latin', () => {
      expect(isLatinOnly('안녕하세요')).toBe(false)
      expect(isLatinOnly('こんにちは')).toBe(false)
      expect(isLatinOnly('余白')).toBe(false)
      expect(isLatinOnly('Hello World 2026')).toBe(true)
    })

    it('parses CRLF, empty, and EOF-terminated skill frontmatter', () => {
      expect(parseSkillFrontmatter('---\r\nname: demo\r\n---\r\nBody')).toEqual({
        name: 'demo',
        description: undefined,
        body: 'Body',
      })
      expect(parseSkillFrontmatter('---\n---\nBody')).toEqual({
        name: undefined,
        description: undefined,
        body: 'Body',
      })
      expect(parseSkillFrontmatter('---\nname: eof\n---')).toEqual({
        name: 'eof',
        description: undefined,
        body: '',
      })
    })

    it('rejects lookalike spoofed domains in link-parser and strips trailing slash in getTweetId', () => {
      expect(isBilibiliUrl(new URL('https://bilibili.com.evil.com/video/BV1'))).toBe(false)
      expect(isBilibiliUrl(new URL('https://www.bilibili.com/video/BV1'))).toBe(true)
      expect(isFigmaUrl(new URL('https://notfigma.com/file/1'))).toBe(false)
      expect(isWikipediaUrl(new URL('https://wikipedia.org.evil.com/'))).toBe(false)
      expect(isTMDBUrl(new URL('https://fakethemoviedb.org/'))).toBe(false)
      expect(isNpmUrl(new URL('https://evilnpmjs.com/'))).toBe(false)
      expect(isMozillaUrl(new URL('https://notmozilla.org/'))).toBe(false)
      expect(isXiaoHongShuUrl(new URL('https://xiaohongshu.com.evil.com/'))).toBe(false)
      expect(isTweetUrl(new URL('https://x.com/innei'))).toBe(false)
      expect(isTweetUrl(new URL('https://x.com/innei/status/123456/'))).toBe(true)
      expect(getTweetId(new URL('https://x.com/innei/status/123456/'))).toBe('123456')
    })

    it('ignores flag substrings inside filename="..." in code-highlighter attrs', () => {
      expect(parseShouldCollapsedFromAttrs('filename="expanded.ts"')).toBe(true)
      expect(parseShouldCollapsedFromAttrs('filename="expanded.ts" expand')).toBe(false)
      expect(isRenderInShadowDOM('filename="shadow-dom.ts"')).toBe(false)
      expect(isRenderInShadowDOM('filename="shadow-dom.ts" shadow')).toBe(true)
      expect(shouldInjectHostStyles('filename="with-styles.css"')).toBe(false)
      expect(shouldInjectHostStyles('filename="with-styles.css" with-styles')).toBe(true)
    })
  })
})
