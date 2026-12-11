'use client'

export type ShuffleMode = 'next' | 'prev' | 'peek'

interface Pending {
  mode: ShuffleMode
  ready: Promise<void>
}

const OLD = 'paper-old'
const OLD_BACKS = 'paper-old-backs'
const OLD_CONTENT = 'paper-old-content'
const NEW = 'paper-new'
const NEW_BACKS = 'paper-new-backs'
const PEEK = 'paper-peek'

let pending: Pending | null = null
let onMounted: ((main: HTMLElement) => void) | null = null

export const shuffleLog: string[] = []
const log = (line: string) => {
  shuffleLog.push(`${performance.now().toFixed(0)}ms ${line}`)
  if (shuffleLog.length > 12) shuffleLog.shift()
  window.dispatchEvent(new Event('paper-shuffle-log'))
}

export const getShufflePending = () => pending

export const getArrivalTimeout = () =>
  Number(document.documentElement.dataset.shuffleTimeout || 600)

export function notifyShufflePaperMounted(root: HTMLElement) {
  const main = root.querySelector<HTMLElement>('.note-layout-main')
  if (main) onMounted?.(main)
}

const findMain = () => document.querySelector<HTMLElement>('.note-layout-main')

const backsOf = (main: HTMLElement) =>
  main.querySelector<HTMLElement>('[data-paper-stack-layer]')?.parentElement ??
  null

const contentOf = (main: HTMLElement) =>
  main.querySelector<HTMLElement>(':scope > [data-paper-content]')

const splitExit = () => document.documentElement.dataset.shuffleExit === 'split'

function nameOld(previous: HTMLElement) {
  name(previous, OLD)
  name(backsOf(previous), OLD_BACKS)
  if (splitExit()) name(contentOf(previous), OLD_CONTENT)
}

const canAnimate = () =>
  typeof document.startViewTransition === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

function name(element: HTMLElement | null, value: string) {
  if (element) element.style.viewTransitionName = value
}

function arrival(previous: HTMLElement, navigate: () => void) {
  const startedAt = performance.now()
  return new Promise<void>((resolve) => {
    let settled = false
    const settle = (reason: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      onMounted = null
      log(
        `arrival ${reason} after ${(performance.now() - startedAt).toFixed(0)}ms`,
      )
      resolve()
    }
    const timer = setTimeout(() => settle('TIMEOUT'), getArrivalTimeout())
    onMounted = (main) => {
      // Rendering is paused inside a view transition update, so rAF never
      // fires here; a macrotask lets the new paper's children commit.
      if (main !== previous) setTimeout(() => settle('mounted'), 0)
    }
    navigate()
  })
}

function run(mode: ShuffleMode, update: () => Promise<void>) {
  const html = document.documentElement
  html.dataset.paperShuffle = mode
  let markReady!: () => void
  pending = { mode, ready: new Promise((resolve) => (markReady = resolve)) }

  const transition = document.startViewTransition(update)
  transition.ready
    .then(() => log(`${mode}: ready`))
    .catch((error) => log(`${mode}: skipped ${String(error)}`))
    .finally(markReady)
  void transition.finished.finally(() => {
    pending = null
    delete html.dataset.paperShuffle
    document
      .querySelectorAll<HTMLElement>('[style*="view-transition-name"]')
      .forEach((element) => (element.style.viewTransitionName = ''))
    log(`${mode}: finished`)
  })
}

export function shuffleAcrossRoute(
  direction: 'next' | 'prev',
  navigate: () => void,
) {
  const previous = findMain()
  if (!previous || !canAnimate()) {
    navigate()
    return
  }

  nameOld(previous)

  run(direction, async () => {
    await arrival(previous, navigate)
    const next = findMain()
    if (direction === 'prev' && next && next !== previous) {
      name(next, NEW)
      name(backsOf(next), NEW_BACKS)
    }
  })
}

export function expandPeekAcrossRoute(
  sheet: HTMLElement,
  close: () => void,
  navigate: () => void,
) {
  const previous = findMain()
  if (!previous || !canAnimate()) {
    close()
    navigate()
    return
  }

  nameOld(previous)
  name(sheet, PEEK)

  run('peek', async () => {
    sheet.style.viewTransitionName = ''
    close()
    await arrival(previous, navigate)
    const next = findMain()
    if (next && next !== previous) {
      name(next, PEEK)
      name(backsOf(next), NEW_BACKS)
    }
  })
}
