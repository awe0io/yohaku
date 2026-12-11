'use client'

import type { MouseEvent } from 'react'

import type { ShuffleNote } from './_fixtures'

export function Article({
  extra = [],
  note,
  onPeek,
}: {
  extra?: string[]
  note: ShuffleNote
  onPeek?: (n: number, event: MouseEvent<HTMLAnchorElement>) => void
}) {
  const body = [...note.body, ...extra]
  return (
    <article className="mx-auto max-w-[42rem] py-6">
      <p className="mb-3 text-label-12 tracking-[0.08em] text-neutral-6">
        {note.date}
      </p>
      <h1 className="mb-10 font-serif text-title-28 font-medium text-neutral-10">
        {note.title}
      </h1>
      {body.map((paragraph) => {
        const [before, after] = paragraph.split('{peek}')
        return (
          <p
            className="mb-5 indent-[2em] font-serif text-copy-16 leading-[2] text-neutral-9"
            key={paragraph}
          >
            {before}
            {after !== undefined && note.peek && (
              <>
                <a
                  className="border-b border-neutral-4 pb-px hover:border-accent hover:text-accent"
                  href={`/dev-demos/paper-shuffle/${note.peek.n}`}
                  onClick={(event) => {
                    if (!onPeek || event.metaKey) return
                    event.preventDefault()
                    onPeek(note.peek!.n, event)
                  }}
                >
                  {note.peek.text}
                </a>
                {after}
              </>
            )}
          </p>
        )
      })}
    </article>
  )
}
