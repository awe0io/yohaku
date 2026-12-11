'use client'

import type { LightboxZoomRef } from '@ramka/react/lightbox'
import * as Lightbox from '@ramka/react/lightbox'
import type { MouseEvent, PointerEvent } from 'react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import type { Photo } from '~/lib/photo-zoom'
import { clickZoomTarget } from '~/lib/photo-zoom'

const CLICK_SLOP = 6
const ZOOM_HOST = '[data-ramka-zoom]'
const FINE_POINTER = '(hover: hover) and (pointer: fine)'

const subscribeFinePointer = (onChange: () => void) => {
  const query = matchMedia(FINE_POINTER)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const useFinePointer = () =>
  useSyncExternalStore(
    subscribeFinePointer,
    () => matchMedia(FINE_POINTER).matches,
    () => false,
  )

export function PhotoClickZoom({
  className,
  photo,
}: {
  className?: string
  photo: Pick<Photo, 'alt' | 'height' | 'src' | 'width'>
}) {
  const fine = useFinePointer()
  const zoomRef = useRef<LightboxZoomRef>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const pressRef = useRef<{ x: number; y: number } | null>(null)
  const [target, setTarget] = useState<number | null>(null)

  useEffect(() => {
    const image = imageRef.current
    const zoom = image?.closest<HTMLElement>(ZOOM_HOST)
    if (!fine || !image || !zoom) return
    const measure = () =>
      setTarget(
        clickZoomTarget({
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight,
          boxWidth: zoom.clientWidth,
          boxHeight: zoom.clientHeight,
          dpr: devicePixelRatio,
        }),
      )
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(zoom)
    image.addEventListener('load', measure)
    return () => {
      observer.disconnect()
      image.removeEventListener('load', measure)
    }
  }, [fine, photo.src])

  const press = (event: PointerEvent<HTMLDivElement>) => {
    pressRef.current =
      event.pointerType === 'mouse' && event.button === 0
        ? { x: event.clientX, y: event.clientY }
        : null
  }

  const toggle = (event: MouseEvent<HTMLDivElement>) => {
    const start = pressRef.current
    pressRef.current = null
    const zoom = zoomRef.current
    if (
      !fine ||
      !start ||
      !zoom ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP
    )
      return
    if (zoom.zoom > 1) {
      zoom.zoomTo(1)
      return
    }
    if (!target || !(event.target as Element).closest('[data-ramka-media]'))
      return
    const box = event.currentTarget.getBoundingClientRect()
    zoom.zoomTo(target, {
      dx: event.clientX - box.left - box.width / 2,
      dy: event.clientY - box.top - box.height / 2,
    })
  }

  return (
    <Lightbox.Zoom
      ref={zoomRef}
      className={className}
      data-click-zoom={fine ? (target ? 'in' : 'none') : undefined}
      doubleClickDelay={fine ? 0 : undefined}
      onClick={toggle}
      onPointerDownCapture={press}
    >
      <Lightbox.Media width={photo.width} height={photo.height}>
        <img
          ref={imageRef}
          alt={photo.alt}
          src={photo.src}
          width={photo.width}
          height={photo.height}
          draggable={false}
        />
      </Lightbox.Media>
    </Lightbox.Zoom>
  )
}
