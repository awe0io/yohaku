'use client'

import './_shuffle.css'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { PropsWithChildren } from 'react'
import { useEffect, useState } from 'react'

import { HydrationEndDetector } from '~/components/common/HydrationEndDetector'
import { clsxm } from '~/lib/helper'

import { PeekSheetProvider } from './_PeekSheet'
import { shuffleLog } from './_shuffle'

function Pill({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={clsxm(
        'rounded border px-2.5 py-1 font-mono text-label-12 transition-colors',
        active
          ? 'border-accent text-accent'
          : 'border-neutral-4 text-neutral-7 hover:text-neutral-9',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function Label({ children }: { children: string }) {
  return (
    <span className="ml-3 font-mono text-caption-10 uppercase tracking-[0.2em] text-neutral-5">
      {children}
    </span>
  )
}

export default function PaperShuffleLayout({ children }: PropsWithChildren) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [rate, setRate] = useState(1)
  const [arrivalTimeout, setArrivalTimeout] = useState(600)
  const [exit, setExit] = useState<'whole' | 'split'>('split')
  const [lines, setLines] = useState<string[]>([])

  useEffect(() => {
    const html = document.documentElement
    html.dataset.shuffleRate = String(rate)
    html.dataset.shuffleTimeout = String(arrivalTimeout)
    html.dataset.shuffleExit = exit
    html.style.setProperty('--shuffle-rate', String(rate))
  }, [rate, arrivalTimeout, exit])

  useEffect(() => {
    const sync = () => setLines([...shuffleLog])
    window.addEventListener('paper-shuffle-log', sync)
    return () => window.removeEventListener('paper-shuffle-log', sync)
  }, [])

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString())
    if (value === null) next.delete(key)
    else next.set(key, value)
    const query = next.toString()
    router.replace(`${pathname}${query ? `?${query}` : ''}`)
  }
  const lag = params.get('lag') ?? '150'
  const length = params.get('len') ?? 'short'

  return (
    <PeekSheetProvider>
      <HydrationEndDetector />
      <div
        style={{ viewTransitionName: 'shuffle-toolbar' }}
        className="fixed inset-x-0 top-0 z-50 flex flex-wrap items-center gap-2 border-b border-neutral-3 bg-neutral-1/90 px-6 py-3 backdrop-blur"
      >
        <span className="mr-2 font-mono text-label-12 text-neutral-8">
          paper-shuffle spike
        </span>
        <Label>speed</Label>
        {[1, 4].map((value) => (
          <Pill
            active={rate === value}
            key={value}
            onClick={() => setRate(value)}
          >
            {value === 1 ? '×1' : '×¼'}
          </Pill>
        ))}
        <Label>server lag</Label>
        {['0', '150', '800'].map((value) => (
          <Pill
            active={lag === value}
            key={value}
            onClick={() => setParam('lag', value)}
          >
            {`${value}ms`}
          </Pill>
        ))}
        <Label>arrival timeout</Label>
        {[600, 2500].map((value) => (
          <Pill
            active={arrivalTimeout === value}
            key={value}
            onClick={() => setArrivalTimeout(value)}
          >
            {`${value}ms`}
          </Pill>
        ))}
        <Label>old exit</Label>
        {(['whole', 'split'] as const).map((value) => (
          <Pill
            active={exit === value}
            key={value}
            onClick={() => setExit(value)}
          >
            {value === 'whole' ? '整张淡出' : '字先退'}
          </Pill>
        ))}
        <Label>length</Label>
        {['short', 'long', 'mixed'].map((value) => (
          <Pill
            active={length === value}
            key={value}
            onClick={() => setParam('len', value === 'short' ? null : value)}
          >
            {value}
          </Pill>
        ))}
      </div>

      <div className="mx-auto mt-28 max-w-[60rem] px-4">{children}</div>

      <pre className="pointer-events-none fixed bottom-3 right-3 z-50 max-w-[28rem] whitespace-pre-wrap rounded bg-neutral-1/90 p-3 font-mono text-caption-10 text-neutral-7 shadow-xs">
        {lines.join('\n') || 'log: 点下一篇 / 上一篇 / 正文链接'}
      </pre>
    </PeekSheetProvider>
  )
}
