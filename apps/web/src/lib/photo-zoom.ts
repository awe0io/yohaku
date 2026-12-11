'use client'

import { createHandle } from '@ramka/react/lightbox'
import { flushSync } from 'react-dom'

export interface Photo {
  accent?: string
  alt: string
  caption?: string
  element?: HTMLImageElement | null
  height?: number
  id: string
  src: string
  width?: number
}

const emptyPhotos: Photo[] = []

export function formatPhotoCounter(current: number, total: number) {
  const width = Math.max(2, String(total).length)
  const pad = (n: number) => String(n).padStart(width, '0')
  return `${pad(current)} / ${pad(total)}`
}

export function exifLineOf(
  rows: { device: string | null; params: string | null } | null,
) {
  if (!rows) return null
  return [rows.device, rows.params].filter(Boolean).join(' · ') || null
}

export function sizedPhoto(photo: Photo): Photo {
  if (photo.width && photo.height) return photo
  const { naturalWidth, naturalHeight } = photo.element ?? {}
  if (!naturalWidth || !naturalHeight) return photo
  return { ...photo, width: naturalWidth, height: naturalHeight }
}

const CLICK_ZOOMABLE_RATIO = 1.1

export function clickZoomTarget({
  naturalWidth,
  naturalHeight,
  boxWidth,
  boxHeight,
  dpr,
}: {
  boxHeight: number
  boxWidth: number
  dpr: number
  naturalHeight: number
  naturalWidth: number
}) {
  const ratio = Math.max(naturalWidth / boxWidth, naturalHeight / boxHeight)
  if (!Number.isFinite(ratio) || ratio < CLICK_ZOOMABLE_RATIO) return null
  return Math.min(ratio, Math.max(2, ratio / dpr))
}

export function captionOf({ alt, caption }: Pick<Photo, 'alt' | 'caption'>) {
  if (caption) return caption
  if (alt.startsWith('!') || alt.startsWith('¡')) return alt.slice(1)
}

export function createPhotoGallery() {
  const handle = createHandle()
  const listeners = new Set<() => void>()
  let photos = emptyPhotos
  let focusTarget: HTMLElement | null = null
  const publish = (next: Photo[]) => {
    photos = next
    listeners.forEach((listener) => listener())
  }

  return {
    handle,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => photos,
    getServerSnapshot: () => emptyPhotos,
    update(photo: Photo) {
      publish(
        [...photos.filter((item) => item.id !== photo.id), photo].sort(
          (a, b) => {
            if (!a.element && !b.element) return 0
            if (!a.element) return 1
            if (!b.element) return -1
            const position = a.element.compareDocumentPosition(b.element)
            return position & Node.DOCUMENT_POSITION_FOLLOWING
              ? -1
              : position & Node.DOCUMENT_POSITION_PRECEDING
                ? 1
                : 0
          },
        ),
      )
    },
    remove(id: string) {
      if (!photos.some((photo) => photo.id === id)) return
      if (handle.isOpen) handle.close()
      publish(photos.filter((photo) => photo.id !== id))
    },
    setFocusTarget(target: HTMLElement | null) {
      focusTarget = target
    },
    restoreFocus() {
      if (!focusTarget?.isConnected) return
      const target = focusTarget
      focusTarget = null
      const tabIndex = target.getAttribute('tabindex')
      if (tabIndex === null) target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
      if (tabIndex === null) target.removeAttribute('tabindex')
    },
    replace: publish,
  }
}

export type PhotoGallery = ReturnType<typeof createPhotoGallery>

// Rich-content hosts can open images without React triggers (including images
// inside a shadow root). Keep their gallery separate from page image groups.
export const richContentPhotoGallery = createPhotoGallery()

export interface PhotoGalleryItem {
  alt?: string
  caption?: string
  height?: number
  src: string
  width?: number
}

export function watchNaturalSize(
  image: HTMLImageElement,
  onSize: (width: number, height: number) => void,
) {
  const report = () => {
    if (image.naturalWidth && image.naturalHeight)
      onSize(image.naturalWidth, image.naturalHeight)
  }
  if (image.complete) {
    report()
    return () => {}
  }
  image.addEventListener('load', report, { once: true })
  return () => image.removeEventListener('load', report)
}

export function openPhotoGallery({
  images,
  index: clickedIndex,
  items,
  src,
  target,
  accentOf,
}: {
  images: string[]
  index?: number
  items?: PhotoGalleryItem[]
  src: string
  target?: HTMLImageElement | null
  accentOf?: (src: string) => string | undefined
}) {
  const known = items ?? images.map((source) => ({ src: source }))
  const entries = known.some((item) => item.src === src)
    ? known
    : [{ src }, ...known]
  const index =
    clickedIndex !== undefined && entries[clickedIndex]?.src === src
      ? clickedIndex
      : entries.findIndex((item) => item.src === src)
  let active = document.activeElement
  while (active?.shadowRoot?.activeElement)
    active = active.shadowRoot.activeElement
  richContentPhotoGallery.setFocusTarget(
    active instanceof HTMLElement && active !== document.body
      ? active
      : (target ?? null),
  )
  const photos = entries.map((item: PhotoGalleryItem, i) => {
    const alt = item.alt ?? (i === index ? (target?.alt ?? '') : '')
    return {
      id: `${i}:${item.src}`,
      src: item.src,
      alt,
      caption: captionOf({ alt, caption: item.caption }),
      accent: accentOf?.(item.src),
      width: item.width,
      height: item.height,
      element: i === index ? target : null,
    }
  })
  flushSync(() => richContentPhotoGallery.replace(photos))
  // Root subscribes to the gallery before the handle is opened by its host.
  richContentPhotoGallery.handle.open(photos[index].id)
}
