'use client'

import { Divider } from '~/components/ui/divider'
import { PhotoZoom } from '~/components/ui/image/PhotoZoom'
import { isVideoExt } from '~/lib/mine-type'

import { Video } from '../../ui/markdown/renderers/video'

export function YohakuImage({ src, alt }: { src?: string; alt?: string }) {
  const caption = alt?.replace(/^[!¡]/, '')

  if (!src) return null

  const ext = src.split('.').pop()?.toLowerCase() ?? ''
  if (isVideoExt(ext)) {
    return (
      <div className="flex flex-col items-center">
        <Video playsInline autoPlay={false} src={src} />
        {caption && (
          <p className="mt-1 flex flex-col items-center justify-center text-copy-13">
            <Divider className="w-[80px] opacity-80" />
            <span className="opacity-90">{caption}</span>
          </p>
        )}
      </div>
    )
  }

  return (
    <figure className="my-4 flex flex-col items-center">
      <PhotoZoom src={src} alt={caption ?? ''} caption={caption}>
        <img
          alt={caption ?? ''}
          className="max-w-full cursor-zoom-in rounded-md"
          loading="lazy"
          src={src}
        />
      </PhotoZoom>
      {caption && (
        <figcaption className="mt-1 flex flex-col items-center justify-center text-copy-13 text-neutral-7">
          <Divider className="w-[80px] opacity-80" />
          <span className="opacity-90">{caption}</span>
        </figcaption>
      )}
    </figure>
  )
}
