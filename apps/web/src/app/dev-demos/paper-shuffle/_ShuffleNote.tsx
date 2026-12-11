'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useRef } from 'react'

import { Paper } from '~/components/layout/container/Paper'

import { Article } from './_Article'
import { extraParagraphs, SHUFFLE_NOTES } from './_fixtures'
import { usePeekSheet } from './_PeekSheet'
import { shuffleAcrossRoute } from './_shuffle'
import { useShuffleEntrance } from './_useShuffleEntrance'

const href = (n: number, search: string) =>
  `/dev-demos/paper-shuffle/${n}${search ? `?${search}` : ''}`

export function ShuffleNote({ n }: { n: number }) {
  const router = useRouter()
  const params = useSearchParams()
  const search = params.toString()
  const ref = useRef<HTMLDivElement>(null)
  const openPeek = usePeekSheet()
  useShuffleEntrance(ref)

  const index = n - 1
  const note = SHUFFLE_NOTES[index]
  if (!note) return null
  const hasPrev = index > 0
  const hasNext = index < SHUFFLE_NOTES.length - 1
  const stack = (1 + Number(hasPrev) + Number(hasNext)) as 1 | 2 | 3
  const extra = extraParagraphs(n, params.get('len'))

  const go = (direction: 'next' | 'prev') => {
    const target = direction === 'next' ? n + 1 : n - 1
    shuffleAcrossRoute(direction, () => router.push(href(target, search)))
  }

  return (
    <>
      <div ref={ref}>
        <Paper stackSheetCount={stack}>
          <Article extra={extra} note={note} onPeek={openPeek} />
        </Paper>
      </div>

      <nav className="mx-auto mt-10 flex max-w-[60rem] justify-between gap-4 pb-24 text-copy-14">
        <button
          className="text-neutral-7 hover:text-accent disabled:opacity-30"
          disabled={!hasPrev}
          type="button"
          onClick={() => go('prev')}
        >
          ← 上一篇{hasPrev ? ` · ${SHUFFLE_NOTES[index - 1].title}` : ''}
        </button>
        <button
          className="text-neutral-7 hover:text-accent disabled:opacity-30"
          disabled={!hasNext}
          type="button"
          onClick={() => go('next')}
        >
          {hasNext ? `${SHUFFLE_NOTES[index + 1].title} · ` : ''}下一篇 →
        </button>
      </nav>
    </>
  )
}
