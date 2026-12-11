'use client'

import type { RefObject } from 'react'
import { useLayoutEffect, useState } from 'react'

import { isHydrationEnded } from '~/components/common/HydrationEndDetector'

import { getShufflePending, notifyShufflePaperMounted } from './_shuffle'

const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const FLAT = 'translateZ(0) translateX(0) translateY(0) rotate(0deg)'
const NEAREST_BACK =
  'translateZ(-8px) translateX(18px) translateY(5px) rotate(2.5deg)'
const DEEPEST_BACK =
  'translateZ(-26px) translateX(16px) translateY(8px) rotate(2.4deg)'
const AIRBORNE =
  '0 4px 12px rgba(0,0,0,0.035), 0 12px 28px rgba(0,0,0,0.05), 0 24px 54px -8px rgba(0,0,0,0.08)'

export const shuffleRate = () =>
  Number(document.documentElement.dataset.shuffleRate || 1)

export function useShuffleEntrance(ref: RefObject<HTMLElement | null>) {
  const [mode] = useState(() => {
    if (!isHydrationEnded()) return 'skip'
    const pending = getShufflePending()
    if (!pending) return 'play'
    return pending.mode === 'next' ? 'await-ready' : 'skip'
  })

  useLayoutEffect(() => {
    const root = ref.current
    if (root) notifyShufflePaperMounted(root)
    if (!root || mode === 'skip') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const layers = Array.from(
      root.querySelectorAll<HTMLElement>('[data-paper-stack-layer]'),
    )
    const sheet = root.querySelector<HTMLElement>(
      '.note-layout-main > .paper-sheet-deckle',
    )
    const content = root.querySelector<HTMLElement>(
      '.note-layout-main > [data-paper-content]',
    )
    const poses = layers.map((layer) => layer.style.transform)
    const start = poses.at(-1) || NEAREST_BACK
    const rate = shuffleRate()
    const timing: KeyframeAnimationOptions = {
      duration: 460 * rate,
      easing: EASING,
      fill: 'both',
    }
    const animations: Animation[] = []

    for (const node of [sheet, content]) {
      if (!node) continue
      node.style.transformOrigin = 'top left'
      animations.push(
        node.animate([{ transform: start }, { transform: FLAT }], timing),
      )
    }
    if (sheet) {
      animations.push(
        sheet.animate(
          [
            { boxShadow: AIRBORNE },
            { boxShadow: getComputedStyle(sheet).boxShadow },
          ],
          timing,
        ),
      )
    }
    layers.forEach((layer, index) => {
      animations.push(
        layer.animate(
          [
            {
              opacity: index === 0 ? 0 : 1,
              transform: index === 0 ? DEEPEST_BACK : poses[index - 1],
            },
            { opacity: 1, transform: poses[index] },
          ],
          {
            delay: (40 + index * 40) * rate,
            duration: 420 * rate,
            easing: EASING,
            fill: 'both',
          },
        ),
      )
    })

    if (mode === 'await-ready') {
      // Document time keeps running while a view transition's update callback
      // holds rendering; unpaused, the entrance would be half spent by `ready`.
      animations.forEach((animation) => animation.pause())
      void getShufflePending()?.ready.then(() =>
        animations.forEach((animation) => animation.play()),
      )
    }

    const release = () => animations.forEach((animation) => animation.cancel())
    void Promise.all(
      animations.map((animation) => animation.finished.catch(() => {})),
    ).then(release)
    return release
  }, [ref, mode])
}
