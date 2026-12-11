'use client'

import * as Lightbox from '@ramka/react/lightbox'
import {
  formatImageExifRows,
  useImageExifData,
} from '@yohaku/rich-content/src/lexical/portable/exif-overlay.tsx'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { CSSProperties, MouseEvent } from 'react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import type { Photo, PhotoGallery } from '~/lib/photo-zoom'
import {
  exifLineOf,
  formatPhotoCounter,
  richContentPhotoGallery,
  sizedPhoto,
} from '~/lib/photo-zoom'

import {
  morphIn,
  morphOut,
  slideFrom,
  stopLightboxMotion,
} from './lightbox-motion'
import { PhotoClickZoom } from './PhotoClickZoom'

const CLICK_SLOP = 6
const STEP_SOURCES = new Set(['keyboard', 'button', 'thumbnail'])

export function PhotoLightbox({ gallery }: { gallery: PhotoGallery }) {
  const registered = useSyncExternalStore(
    gallery.subscribe,
    gallery.getSnapshot,
    gallery.getServerSnapshot,
  )
  const photos = useMemo(() => registered.map(sizedPhoto), [registered])
  const t = useTranslations('common')
  const [activeIndex, setActiveIndex] = useState(0)
  const thumbnailsRef = useRef<HTMLDivElement>(null)
  const downRef = useRef<{ x: number; y: number } | null>(null)
  const slidesRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const photosRef = useRef(photos)
  photosRef.current = photos
  const single = photos.length < 2
  const active = photos[activeIndex]

  useEffect(() => {
    const thumbnails = thumbnailsRef.current?.querySelectorAll('button')
    thumbnails?.[activeIndex]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    })
  }, [activeIndex])

  const attachContent = useCallback((content: HTMLDivElement | null) => {
    contentRef.current = content
    if (content)
      queueMicrotask(() =>
        morphIn(content, sourceOf(content, photosRef.current)),
      )
  }, [])

  const closeOnPaper = (event: MouseEvent<HTMLDivElement>) => {
    const start = downRef.current
    if (
      start &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP
    )
      return
    if (
      event.currentTarget.matches(
        '[data-zoomed], [data-pulling], [data-pull-snapping], [data-pull-dismissing]',
      )
    )
      return
    const target = event.target as Element
    if (
      target.closest(
        'button, a, [data-ramka-media], .photo-lightbox-caption, .photo-lightbox-exif',
      )
    )
      return
    gallery.handle.close()
  }

  return (
    <Lightbox.Root
      handle={gallery.handle}
      viewTransition={false}
      onOpenChange={(open) => {
        if (open) stopLightboxMotion()
        else
          morphOut(
            contentRef.current,
            sourceOf(contentRef.current, photosRef.current),
          )
      }}
      onValueChange={(_, { index, source }) => {
        if (STEP_SOURCES.has(source) && slidesRef.current)
          slideFrom(slidesRef.current, index - activeIndex)
        setActiveIndex(index)
      }}
      onOpenChangeComplete={(open) => {
        if (!open) gallery.restoreFocus()
      }}
    >
      <Lightbox.Portal
        className="photo-lightbox-portal"
        style={{ '--photo-accent': active?.accent } as CSSProperties}
      >
        <Lightbox.Backdrop className="photo-lightbox-backdrop" />
        <Lightbox.Content
          ref={attachContent}
          aria-label={t('photo_viewer')}
          className="photo-lightbox-content"
          data-single={single || undefined}
          onClick={closeOnPaper}
          onPointerDown={(event) => {
            downRef.current = { x: event.clientX, y: event.clientY }
          }}
        >
          <Lightbox.Slides
            ref={slidesRef}
            className="photo-lightbox-slides"
            aria-label={t('photo_viewer')}
          >
            {photos.map((photo, index) => (
              <Lightbox.Slide className="photo-lightbox-slide" key={photo.id}>
                <Lightbox.Item
                  index={index}
                  itemId={photo.id}
                  aria-label={t('photo_position', {
                    current: index + 1,
                    total: photos.length,
                  })}
                >
                  <PhotoPrint photo={photo} active={index === activeIndex} />
                </Lightbox.Item>
              </Lightbox.Slide>
            ))}
          </Lightbox.Slides>
          <header className="photo-lightbox-bar">
            {single ? (
              <span />
            ) : (
              <Lightbox.Counter className="photo-lightbox-counter">
                {({ current, total }) => formatPhotoCounter(current, total)}
              </Lightbox.Counter>
            )}
            <span className="photo-lightbox-tools">
              <Lightbox.ZoomIn
                className="photo-lightbox-button photo-lightbox-zoom-in"
                aria-label={t('photo_zoom_in')}
              >
                <ZoomIn aria-hidden size={18} />
              </Lightbox.ZoomIn>
              <Lightbox.ZoomOut
                className="photo-lightbox-button photo-lightbox-zoom-out"
                aria-label={t('photo_zoom_out')}
              >
                <ZoomOut aria-hidden size={18} />
              </Lightbox.ZoomOut>
              <Lightbox.Close
                className="photo-lightbox-button photo-lightbox-close"
                aria-label={t('actions_close')}
              >
                <X aria-hidden size={20} />
              </Lightbox.Close>
            </span>
          </header>
          {!single && (
            <>
              <Lightbox.Previous
                className="photo-lightbox-edge photo-lightbox-previous"
                aria-label={t('photo_previous')}
              >
                <ChevronLeft aria-hidden size={22} />
              </Lightbox.Previous>
              <Lightbox.Next
                className="photo-lightbox-edge photo-lightbox-next"
                aria-label={t('photo_next')}
              >
                <ChevronRight aria-hidden size={22} />
              </Lightbox.Next>
              <Lightbox.ThumbnailGroup
                className="photo-lightbox-thumbnails"
                ref={thumbnailsRef}
                aria-label={t('photo_thumbnails')}
              >
                {photos.map((photo, index) => (
                  <Lightbox.Thumbnail
                    className="photo-lightbox-thumbnail"
                    key={photo.id}
                    index={index}
                    style={{ '--ratio': ratioOf(photo) } as CSSProperties}
                    aria-label={t('photo_position', {
                      current: index + 1,
                      total: photos.length,
                    })}
                  >
                    <img
                      src={photo.element?.currentSrc || photo.src}
                      alt=""
                      loading="lazy"
                    />
                  </Lightbox.Thumbnail>
                ))}
              </Lightbox.ThumbnailGroup>
              <div className="photo-lightbox-dots" aria-hidden>
                {photos.map((photo, index) => (
                  <i
                    key={photo.id}
                    data-active={index === activeIndex || undefined}
                  />
                ))}
              </div>
            </>
          )}
        </Lightbox.Content>
      </Lightbox.Portal>
    </Lightbox.Root>
  )
}

function sourceOf(content: HTMLElement | null, photos: Photo[]) {
  const id = content?.querySelector<HTMLElement>(
    '[data-ramka-item][data-active] [data-photo-id]',
  )?.dataset.photoId
  return photos.find((photo) => photo.id === id)?.element
}

function ratioOf(photo: Photo) {
  return photo.width && photo.height ? photo.width / photo.height : 1
}

function PhotoPrint({ photo, active }: { photo: Photo; active: boolean }) {
  return (
    <div
      className="photo-lightbox-shift"
      data-lightbox-shift=""
      data-photo-id={photo.id}
      data-unsized={photo.width && photo.height ? undefined : ''}
      style={{ '--photo-ratio': ratioOf(photo) } as CSSProperties}
    >
      <figure className="photo-lightbox-print">
        <PhotoClickZoom className="photo-lightbox-zoom" photo={photo} />
        {photo.caption && (
          <figcaption className="photo-lightbox-caption">
            {photo.caption}
          </figcaption>
        )}
        {active && <PhotoExifLine src={photo.src} />}
      </figure>
    </div>
  )
}

function PhotoExifLine({ src }: { src: string }) {
  const line = exifLineOf(formatImageExifRows(useImageExifData(src)))
  if (!line) return null
  return <p className="photo-lightbox-exif">{line}</p>
}

export function RichContentPhotoLightbox() {
  const pathname = usePathname()
  useEffect(() => () => richContentPhotoGallery.handle.close(), [pathname])
  return <PhotoLightbox gallery={richContentPhotoGallery} />
}
