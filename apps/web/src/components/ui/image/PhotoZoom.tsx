'use client'

import * as Lightbox from '@ramka/react/lightbox'
import { useTranslations } from 'next-intl'
import type { ReactElement, Ref } from 'react'
import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

import { clsxm } from '~/lib/helper'
import type { Photo } from '~/lib/photo-zoom'
import { createPhotoGallery, watchNaturalSize } from '~/lib/photo-zoom'

import { PhotoLightbox } from './PhotoLightbox'
import { usePhotoGallery } from './ZoomGroup'

type PhotoZoomProps = Omit<Photo, 'id' | 'element'> & {
  children: ReactElement<{ ref?: Ref<HTMLImageElement> }>
  imageRef?: Ref<HTMLImageElement>
  disabled?: boolean
  className?: string
}

export function PhotoZoom({
  children,
  imageRef,
  disabled,
  className,
  ...photo
}: PhotoZoomProps) {
  const t = useTranslations('common')
  const group = usePhotoGallery()
  const [ownGallery] = useState(createPhotoGallery)
  const gallery = group ?? ownGallery
  const id = useId()
  const elementRef = useRef<HTMLImageElement | null>(null)
  const { src, alt, caption, accent } = photo
  const [natural, setNatural] = useState<{ width: number; height: number }>()
  const width = photo.width ?? natural?.width
  const height = photo.height ?? natural?.height
  useEffect(() => {
    const image = elementRef.current
    if (!image || (photo.width && photo.height)) return
    return watchNaturalSize(image, (w, h) =>
      setNatural({ width: w, height: h }),
    )
  }, [src, photo.width, photo.height])
  useEffect(
    () =>
      gallery.update({
        id,
        src,
        alt,
        caption,
        accent,
        width,
        height,
        element: elementRef.current,
      }),
    [gallery, id, src, alt, caption, accent, width, height],
  )
  useEffect(() => () => gallery.remove(id), [gallery, id])

  return (
    <>
      <Lightbox.Trigger
        aria-label={alt || t('photo_viewer')}
        className={clsxm('photo-zoom-trigger', className)}
        disabled={disabled}
        handle={gallery.handle}
        itemId={id}
      >
        {({ imageRef: registerImage, morphRef }) => (
          <PhotoZoomTarget
            imageRef={imageRef}
            elementRef={elementRef}
            registerImage={registerImage}
            morphRef={morphRef}
          >
            {children}
          </PhotoZoomTarget>
        )}
      </Lightbox.Trigger>
      {!group && <PhotoLightbox gallery={gallery} />}
    </>
  )
}

function PhotoZoomTarget({
  children,
  imageRef,
  elementRef,
  registerImage,
  morphRef,
}: {
  children: PhotoZoomProps['children']
  imageRef: PhotoZoomProps['imageRef']
  elementRef: { current: HTMLImageElement | null }
  registerImage: (node: HTMLImageElement | null) => void
  morphRef: (node: HTMLElement | null) => void
}) {
  const ref = useCallback(
    (node: HTMLImageElement | null) => {
      elementRef.current = node
      registerImage(node)
      morphRef(node)
      if (typeof imageRef === 'function') return imageRef(node)
      // React ref objects are mutable by design.
      // oxlint-disable-next-line react/immutability
      if (imageRef) imageRef.current = node
    },
    [elementRef, imageRef, registerImage, morphRef],
  )
  // This adapter forwards the actual image node for Ramka’s morph/placeholder.
  // oxlint-disable-next-line @eslint-react/no-clone-element
  return cloneElement(children, { ref })
}
