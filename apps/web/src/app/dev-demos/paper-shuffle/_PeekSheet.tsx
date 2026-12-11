'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import type { PropsWithChildren } from 'react'
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

import { Paper } from '~/components/layout/container/Paper'

import { Article } from './_Article'
import { extraParagraphs, SHUFFLE_NOTES } from './_fixtures'
import { expandPeekAcrossRoute } from './_shuffle'
import { shuffleRate } from './_useShuffleEntrance'

const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const LOOSE = 'translateX(28px) translateY(52px) rotate(-0.7deg)'
const SET_DOWN = 'translateX(30px) translateY(82px) rotate(-1.6deg)'
const LIFT =
  '0 0 0 0.5px rgba(0,0,0,0.03), 0 6px 14px rgba(0,0,0,0.05), 0 18px 40px rgba(0,0,0,0.08), 0 32px 72px -12px rgba(0,0,0,0.1)'
const TOP = 64

type Open = (n: number) => void
const PeekContext = createContext<Open>(() => {})
export const usePeekSheet = () => use(PeekContext)

interface PeekState {
  left: number
  n: number
  width: number
}

export function PeekSheetProvider({ children }: PropsWithChildren) {
  const [peek, setPeek] = useState<PeekState | null>(null)
  const open = useCallback<Open>((n) => {
    const main = document.querySelector('.note-layout-main')
    if (!main) return
    const { left, width } = main.getBoundingClientRect()
    setPeek({ left, n, width })
  }, [])
  const dismiss = useCallback(() => setPeek(null), [])

  return (
    <PeekContext value={open}>
      {children}
      {peek && <PeekSheet key={peek.n} {...peek} onDismiss={dismiss} />}
    </PeekContext>
  )
}

function PeekSheet({
  left,
  n,
  onDismiss,
  width,
}: PeekState & { onDismiss: () => void }) {
  const router = useRouter()
  const params = useSearchParams()
  const search = params.toString()
  const sheetRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const leavingRef = useRef(false)

  useLayoutEffect(() => {
    const sheet = sheetRef.current
    const backdrop = backdropRef.current
    if (!sheet || !backdrop) return
    const rate = shuffleRate()
    const animations = [
      sheet.animate(
        [
          { opacity: 0, transform: SET_DOWN },
          { offset: 0.35, opacity: 1 },
          { opacity: 1, transform: LOOSE },
        ],
        { duration: 480 * rate, easing: EASING, fill: 'backwards' },
      ),
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 280 * rate,
        fill: 'backwards',
      }),
    ]
    return () => animations.forEach((animation) => animation.cancel())
  }, [])

  const close = useCallback(() => {
    const sheet = sheetRef.current
    const backdrop = backdropRef.current
    if (leavingRef.current || !sheet || !backdrop) return
    leavingRef.current = true
    const rate = shuffleRate()
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 280 * rate,
      fill: 'forwards',
    })
    sheet
      .animate(
        [
          { opacity: 1, transform: LOOSE },
          { opacity: 0, transform: SET_DOWN },
        ],
        {
          duration: 280 * rate,
          easing: 'cubic-bezier(0.4, 0, 1, 1)',
          fill: 'forwards',
        },
      )
      .finished.then(onDismiss, onDismiss)
  }, [onDismiss])

  const expand = () => {
    const sheet = sheetRef.current
    if (leavingRef.current || !sheet) return
    leavingRef.current = true
    expandPeekAcrossRoute(sheet, onDismiss, () =>
      router.push(`/dev-demos/paper-shuffle/${n}${search ? `?${search}` : ''}`),
    )
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  const note = SHUFFLE_NOTES[n - 1]
  if (!note) return null

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[60] bg-[rgba(245,243,237,0.62)] dark:bg-[rgba(28,28,30,0.6)]"
        ref={backdropRef}
        onClick={close}
      />
      <div
        className="fixed z-[61] overflow-hidden"
        ref={sheetRef}
        style={{
          boxShadow: LIFT,
          height: `calc(100vh - ${TOP + 52 + 32}px)`,
          left,
          top: TOP,
          transform: LOOSE,
          transformOrigin: '0 0',
          width,
        }}
      >
        <div className="scrollbar-none h-full overflow-y-auto overscroll-contain">
          <Paper as="div" className="min-h-full">
            <Article
              extra={extraParagraphs(n, params.get('len'))}
              note={note}
            />
          </Paper>
        </div>
        <div className="bg-paper absolute right-3 top-3 z-10 flex items-center overflow-hidden rounded-full shadow-xs ring-1 ring-neutral-3">
          <button
            className="center flex h-8 w-9 hover:bg-neutral-2"
            type="button"
            onClick={expand}
          >
            <i className="i-mingcute-fullscreen-2-line text-copy-16" />
            <span className="sr-only">展开</span>
          </button>
          <div aria-hidden className="h-4 w-px bg-neutral-3" />
          <button
            className="center flex h-8 w-9 hover:bg-neutral-2"
            type="button"
            onClick={close}
          >
            <i className="i-mingcute-close-line text-copy-16" />
            <span className="sr-only">关闭</span>
          </button>
        </div>
      </div>
    </>,
    document.body,
  )
}
