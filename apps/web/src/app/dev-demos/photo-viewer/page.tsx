'use client'

import type { ReactNode } from 'react'

import { PhotoZoom } from '~/components/ui/image/PhotoZoom'
import { ZoomGroup } from '~/components/ui/image/ZoomGroup'

interface ZoomImgProps {
  accent?: string
  alt?: string
  caption?: string
  height?: number
  photoHeight?: number
  photoWidth?: number
  src: string
  width?: number
}

function ZoomImg({
  src,
  alt = '',
  caption,
  accent,
  photoWidth,
  photoHeight,
  width = 240,
  height = 160,
}: ZoomImgProps) {
  return (
    <PhotoZoom
      src={src}
      alt={alt}
      caption={caption}
      accent={accent}
      width={photoWidth}
      height={photoHeight}
    >
      <img
        alt={alt}
        className="cursor-zoom-in rounded-md object-cover"
        height={height}
        src={src}
        style={{ width, height }}
        width={width}
      />
    </PhotoZoom>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {description ? (
        <p className="text-sm text-neutral-7">{description}</p>
      ) : null}
      {children}
    </section>
  )
}

const seed = (key: string, i: number) =>
  `https://picsum.photos/seed/${key}-${i}/800/600`

const paperAlbum: { accent: string; caption: string; src?: string }[] = [
  { caption: '老城的午后，骑车的人从窗下经过', accent: '#605b51' },
  { caption: '店里的衣架，按颜色排成一列', accent: '#766c56' },
  { caption: '海边的日落，最后还是用手机拍下来了', accent: '#baa69b' },
  { caption: '红墙、白门，还有一辆没上锁的单车', accent: '#b73e34' },
  {
    caption: '山顶起雾，等了二十分钟也没散',
    accent: '#726860',
    src: '/dev-demos/photo-exif.jpg',
  },
]

export default function PhotoViewerDemoPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">Ramka photo viewer</h1>
        <p className="text-sm text-neutral-7">
          Verify single-image zoom, independent albums, gestures, and
          thumbnails. Click an image to open; press Esc, click outside, or drag
          downwards to close. In an album, use ← →, the on-screen buttons, the
          thumbnail strip, or click any thumbnail to jump.
        </p>
      </header>

      <Section
        description="No group — zoom with double-click, pinch, Ctrl/⌘ + wheel, or +/−. Close with Esc, outside-click, or drag-down."
        title="Single image"
      >
        <ZoomImg
          height={260}
          src="https://picsum.photos/seed/single/1200/800"
          width={400}
        />
      </Section>

      <Section
        description="Same group, with captions, accents and one portrait photo — prev/next, keyboard ← →, the contact-sheet strip."
        title="Album of 6"
      >
        <ZoomGroup>
          <div className="grid grid-cols-3 gap-3">
            {paperAlbum.map((photo, i) => (
              <ZoomImg
                key={photo.caption}
                {...photo}
                alt={photo.caption}
                photoHeight={600}
                photoWidth={800}
                src={photo.src ?? seed('six', i)}
              />
            ))}
            <ZoomImg
              accent="#998b81"
              alt="这一周，大部分时间都在这张桌子前"
              caption="这一周，大部分时间都在这张桌子前"
              photoHeight={840}
              photoWidth={600}
              src="https://picsum.photos/seed/six-tall/600/840"
            />
          </div>
        </ZoomGroup>
      </Section>

      <Section
        description="Use the thumbnails or keyboard to navigate a longer album."
        title="Album of 12 (scrollable strip)"
      >
        <ZoomGroup>
          <div className="grid grid-cols-4 gap-3">
            {Array.from({ length: 12 }, (_, i) => (
              <ZoomImg
                alt={`Image ${i + 1}`}
                height={120}
                key={i}
                src={seed('twelve', i)}
                width={180}
              />
            ))}
          </div>
        </ZoomGroup>
      </Section>

      <Section
        description="Each ZoomGroup gets its own id — albums never mix."
        title="Two independent albums"
      >
        <div className="grid grid-cols-2 gap-6">
          <ZoomGroup>
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <ZoomImg alt={`A${i + 1}`} key={i} src={seed('a', i)} />
              ))}
            </div>
          </ZoomGroup>
          <ZoomGroup>
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <ZoomImg alt={`B${i + 1}`} key={i} src={seed('b', i)} />
              ))}
            </div>
          </ZoomGroup>
        </div>
      </Section>
    </div>
  )
}
