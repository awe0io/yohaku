'use client'

import type { ReactNode } from 'react'
import { createContext, use, useState } from 'react'

import type { PhotoGallery } from '~/lib/photo-zoom'
import { createPhotoGallery } from '~/lib/photo-zoom'

import { PhotoLightbox } from './PhotoLightbox'

const ZoomGroupContext = createContext<PhotoGallery | null>(null)

export const usePhotoGallery = () => use(ZoomGroupContext)

export const ZoomGroup = ({ children }: { children: ReactNode }) => {
  const [gallery] = useState(createPhotoGallery)
  return (
    <ZoomGroupContext value={gallery}>
      {children}
      <PhotoLightbox gallery={gallery} />
    </ZoomGroupContext>
  )
}
