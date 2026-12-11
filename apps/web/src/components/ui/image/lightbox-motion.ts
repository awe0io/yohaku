import { animate } from 'motion'

let residual = 0
let stop: (() => void) | null = null

export function slideFrom(slides: HTMLElement, delta: number) {
  if (delta === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return
  const width = slides.clientWidth
  const run = () => {
    clearTimeout(timer)
    const shifts = slides.querySelectorAll<HTMLElement>('[data-lightbox-shift]')
    stop?.()
    const controls = animate(delta * width + residual, 0, {
      type: 'spring',
      visualDuration: 0.52,
      bounce: 0.1,
      onUpdate: (offset) => {
        residual = offset
        const transform =
          Math.abs(offset) < 0.5 ? '' : `translateX(${offset}px)`
        for (const shift of shifts) shift.style.transform = transform
      },
    })
    stop = () => controls.stop()
  }
  // ramka jumps the scroller in one step on buttons, keys and thumbnails; its scroll event lands before
  // paint, so the shift starts from where the old slide stood. Snap areas follow transformed boxes, so
  // the shift sits inside each slide, never on the slide itself.
  const timer = setTimeout(() => slides.removeEventListener('scroll', run), 120)
  slides.addEventListener('scroll', run, { once: true })
}

interface Box {
  height: number
  left: number
  top: number
  width: number
}

const CHROME = [
  '.photo-lightbox-bar',
  '.photo-lightbox-edge',
  '.photo-lightbox-thumbnails',
  '.photo-lightbox-dots',
  '[data-ramka-item][data-active] .photo-lightbox-caption',
  '[data-ramka-item][data-active] .photo-lightbox-exif',
].join(', ')
const ACTIVE_PRINT = '[data-ramka-item][data-active] .photo-lightbox-zoom'
const FULL = 'inset(0px 0px 0px 0px)'

let running: Animation[] = []
let hidden: HTMLElement | null = null

const round = (value: number, digits: number) => Number(value.toFixed(digits))

export function morphFrom(source: Box, target: Box) {
  if (
    target.width <= 0 ||
    target.height <= 0 ||
    (source.width <= 0 && source.height <= 0)
  ) {
    return {
      transform: 'none',
      clipPath: FULL,
    }
  }
  const scale = Math.max(
    source.width / target.width,
    source.height / target.height,
  )
  const x =
    source.left + source.width / 2 - target.left - (target.width * scale) / 2
  const y =
    source.top + source.height / 2 - target.top - (target.height * scale) / 2
  const insetX = round(
    Math.max(0, (target.width * scale - source.width) / 2 / scale),
    2,
  )
  const insetY = round(
    Math.max(0, (target.height * scale - source.height) / 2 / scale),
    2,
  )
  if (
    !Number.isFinite(scale) ||
    scale <= 0 ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(insetX) ||
    !Number.isFinite(insetY)
  ) {
    return {
      transform: 'none',
      clipPath: FULL,
    }
  }
  return {
    transform: `translate(${round(x, 2)}px, ${round(y, 2)}px) scale(${round(scale, 4)})`,
    clipPath: `inset(${insetY}px ${insetX}px ${insetY}px ${insetX}px)`,
  }
}

function reveal(source: HTMLElement) {
  if (hidden !== source) return
  source.style.visibility = ''
  hidden = null
}

function conceal(source: HTMLElement) {
  hidden = source
  source.style.visibility = 'hidden'
}

export function stopLightboxMotion() {
  stop?.()
  stop = null
  residual = 0
  for (const animation of running) animation.cancel()
  running = []
  if (hidden) reveal(hidden)
}

const reducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches

const spring = () =>
  getComputedStyle(document.documentElement)
    .getPropertyValue('--ease-spring')
    .trim() || 'ease-out'

function visibleBox(element: HTMLElement | null | undefined) {
  if (!element?.isConnected) return null
  const box = element.getBoundingClientRect()
  const onScreen =
    box.width > 0 &&
    box.height > 0 &&
    box.bottom > 0 &&
    box.right > 0 &&
    box.top < innerHeight &&
    box.left < innerWidth
  return onScreen ? box : null
}

function chromeOf(content: HTMLElement) {
  return [...content.querySelectorAll<HTMLElement>(CHROME)]
}

export function morphIn(
  content: HTMLElement,
  source: HTMLElement | null | undefined,
) {
  stopLightboxMotion()
  if (reducedMotion()) return
  const print = content.querySelector<HTMLElement>(ACTIVE_PRINT)
  const from = visibleBox(source)
  const to = print?.getBoundingClientRect()
  if (!print || !source || !from || !to?.width || !to?.height) {
    running = [
      content.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 220,
        easing: 'ease-out',
      }),
      ...(print
        ? [
            print.animate([{ scale: 0.96 }, { scale: 1 }], {
              duration: 480,
              easing: spring(),
            }),
          ]
        : []),
    ]
    return
  }
  conceal(source)
  const morph = print.animate(
    [
      { ...morphFrom(from, to), transformOrigin: '0 0' },
      { transform: 'none', clipPath: FULL, transformOrigin: '0 0' },
    ],
    { duration: 560, easing: spring() },
  )
  running = [
    morph,
    ...chromeOf(content).map((element) =>
      element.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260,
        delay: 140,
        easing: 'ease-out',
        fill: 'backwards',
      }),
    ),
  ]
  morph.finished.then(
    () => reveal(source),
    () => {},
  )
}

// ramka only waits for animations already running on Content itself when it closes, and a CSS
// transition starts a frame too late, so the exit runs through the Web Animations API and Content
// always carries one animation as long as the exit.
export function morphOut(
  content: HTMLElement | null,
  source: HTMLElement | null | undefined,
) {
  stopLightboxMotion()
  if (!content || content.matches('[data-pull-dismissing]') || reducedMotion())
    return
  const print = content.querySelector<HTMLElement>(ACTIVE_PRINT)
  const backdrop = content
    .closest('.photo-lightbox-portal')
    ?.querySelector<HTMLElement>('.photo-lightbox-backdrop')
  const to = content.matches('[data-zoomed]') ? null : visibleBox(source)
  const from = print?.getBoundingClientRect()
  if (!print || !source || !to || !from?.width || !from?.height) {
    const timing = {
      duration: 180,
      easing: 'ease-in',
      fill: 'forwards',
    } as const
    running = [
      content.animate([{ opacity: 1 }, { opacity: 0 }], timing),
      ...(backdrop
        ? [backdrop.animate([{ opacity: 1 }, { opacity: 0 }], timing)]
        : []),
      ...(print
        ? [print.animate([{ scale: 1 }, { scale: 0.96 }], timing)]
        : []),
    ]
    return
  }
  const duration = 420
  const morph = print.animate(
    [
      { transform: 'none', clipPath: FULL, transformOrigin: '0 0' },
      { ...morphFrom(to, from), transformOrigin: '0 0' },
    ],
    { duration, easing: spring(), fill: 'forwards' },
  )
  conceal(source)
  running = [
    morph,
    content.animate([{ opacity: 1 }, { opacity: 1 }], { duration }),
    ...chromeOf(content).map((element) =>
      element.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 180,
        easing: 'ease-in',
        fill: 'forwards',
      }),
    ),
    ...(backdrop
      ? [
          backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 300,
            easing: 'ease-in',
            fill: 'forwards',
          }),
        ]
      : []),
  ]
  morph.finished.then(
    () => reveal(source),
    () => {},
  )
}
