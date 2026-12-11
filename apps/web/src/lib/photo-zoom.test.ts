import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  captionOf,
  clickZoomTarget,
  createPhotoGallery,
  exifLineOf,
  formatPhotoCounter,
  openPhotoGallery,
  richContentPhotoGallery,
  sizedPhoto,
  watchNaturalSize,
} from './photo-zoom'

vi.mock('@ramka/react/lightbox', () => ({
  createHandle: () => ({ isOpen: false, open: vi.fn(), close: vi.fn() }),
}))
vi.mock('react-dom', () => ({
  flushSync: (callback: () => void) => callback(),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  richContentPhotoGallery.replace([])
})

describe('photo galleries', () => {
  it('keeps albums independent and server snapshots empty', () => {
    const first = createPhotoGallery()
    const second = createPhotoGallery()
    first.update({ id: 'a', src: '/a.jpg', alt: 'A' })
    expect(first.getSnapshot()).toHaveLength(1)
    expect(first.getServerSnapshot()).toEqual([])
    expect(second.getSnapshot()).toEqual([])
  })

  it('updates a registered photo without duplicating it and notifies subscribers', () => {
    const gallery = createPhotoGallery()
    const listener = vi.fn()
    const unsubscribe = gallery.subscribe(listener)
    gallery.update({ id: 'a', src: '/a.jpg', alt: 'A' })
    gallery.update({ id: 'a', src: '/b.jpg', alt: 'B' })
    expect(gallery.getSnapshot()).toEqual([
      { id: 'a', src: '/b.jpg', alt: 'B' },
    ])
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
    gallery.remove('a')
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('keeps DOM order when an existing image changes', () => {
    vi.stubGlobal('Node', {
      DOCUMENT_POSITION_FOLLOWING: 4,
      DOCUMENT_POSITION_PRECEDING: 2,
    })
    const gallery = createPhotoGallery()
    const first = {
      compareDocumentPosition: () => 4,
    } as unknown as HTMLImageElement
    const second = {
      compareDocumentPosition: () => 2,
    } as unknown as HTMLImageElement
    gallery.update({ id: 'a', src: '/a.jpg', alt: '', element: first })
    gallery.update({ id: 'b', src: '/b.jpg', alt: '', element: second })
    gallery.update({ id: 'a', src: '/new-a.jpg', alt: '', element: first })
    expect(gallery.getSnapshot().map((photo) => photo.id)).toEqual(['a', 'b'])
  })

  it('closes an open viewer when a registered photo unmounts', () => {
    const gallery = createPhotoGallery()
    gallery.update({ id: 'a', src: '/a.jpg', alt: '' })
    Object.defineProperty(gallery.handle, 'isOpen', { value: true })
    gallery.remove('missing')
    expect(gallery.handle.close).not.toHaveBeenCalled()
    gallery.remove('a')
    expect(gallery.handle.close).toHaveBeenCalledOnce()
    expect(gallery.getSnapshot()).toEqual([])
  })

  it('opens the requested rich-content image even without a DOM target', () => {
    vi.stubGlobal('document', { activeElement: null, body: {} })
    vi.stubGlobal('HTMLElement', class {})
    openPhotoGallery({ images: ['/a.jpg', '/b.jpg'], src: '/b.jpg' })
    expect(
      richContentPhotoGallery.getSnapshot().map((photo) => photo.src),
    ).toEqual(['/a.jpg', '/b.jpg'])
    expect(richContentPhotoGallery.handle.open).toHaveBeenCalledWith('1:/b.jpg')
  })

  it('includes a requested source missing from its host gallery', () => {
    vi.stubGlobal('document', { activeElement: null, body: {} })
    vi.stubGlobal('HTMLElement', class {})
    openPhotoGallery({ images: ['/a.jpg'], src: '/missing.jpg' })
    expect(
      richContentPhotoGallery.getSnapshot().map((photo) => photo.src),
    ).toEqual(['/missing.jpg', '/a.jpg'])
    expect(richContentPhotoGallery.handle.open).toHaveBeenCalledWith(
      '0:/missing.jpg',
    )
  })

  it('captions an image the way the article does', () => {
    expect(captionOf({ alt: 'desk', caption: 'At the desk' })).toBe(
      'At the desk',
    )
    expect(captionOf({ alt: '!At the desk' })).toBe('At the desk')
    expect(captionOf({ alt: '¡At the desk' })).toBe('At the desk')
    expect(captionOf({ alt: 'a plain description' })).toBeUndefined()
    expect(captionOf({ alt: '' })).toBeUndefined()
  })

  it('builds rich-content photos from the items its host sent', () => {
    vi.stubGlobal('document', { activeElement: null, body: {} })
    vi.stubGlobal('HTMLElement', class {})
    openPhotoGallery({
      images: ['/a.jpg', '/b.jpg'],
      items: [
        { src: '/a.jpg', alt: '!first', width: 1600, height: 1067 },
        { src: '/b.jpg', alt: 'plain', caption: 'second' },
      ],
      src: '/b.jpg',
      accentOf: (src) => (src === '/a.jpg' ? '#b73e34' : undefined),
    })
    expect(richContentPhotoGallery.getSnapshot()).toEqual([
      expect.objectContaining({
        id: '0:/a.jpg',
        alt: '!first',
        caption: 'first',
        width: 1600,
        height: 1067,
        accent: '#b73e34',
      }),
      expect.objectContaining({
        id: '1:/b.jpg',
        alt: 'plain',
        caption: 'second',
        accent: undefined,
      }),
    ])
    expect(richContentPhotoGallery.handle.open).toHaveBeenCalledWith('1:/b.jpg')
  })

  it('pads the counter to at least two digits and to the width of the total', () => {
    expect(formatPhotoCounter(4, 6)).toBe('04 / 06')
    expect(formatPhotoCounter(12, 120)).toBe('012 / 120')
  })

  it('joins whichever EXIF rows exist into one line', () => {
    expect(exifLineOf({ device: 'X100V', params: '23mm · f/4' })).toBe(
      'X100V · 23mm · f/4',
    )
    expect(exifLineOf({ device: 'X100V', params: null })).toBe('X100V')
    expect(exifLineOf({ device: null, params: 'f/4' })).toBe('f/4')
    expect(exifLineOf(null)).toBeNull()
  })

  it('takes a missing size from the loaded image on the page', () => {
    const element = {
      naturalWidth: 1600,
      naturalHeight: 1067,
    } as HTMLImageElement
    expect(
      sizedPhoto({ id: 'a', src: '/a.jpg', alt: '', element }),
    ).toMatchObject({
      width: 1600,
      height: 1067,
    })
    expect(
      sizedPhoto({
        id: 'b',
        src: '/b.jpg',
        alt: '',
        width: 10,
        height: 20,
        element,
      }),
    ).toMatchObject({ width: 10, height: 20 })
    const unsized = sizedPhoto({ id: 'c', src: '/c.jpg', alt: '' })
    expect(unsized.width).toBeUndefined()
    expect(unsized.height).toBeUndefined()
  })

  it('opens the copy that was clicked when an image appears twice', () => {
    vi.stubGlobal('document', { activeElement: null, body: {} })
    vi.stubGlobal('HTMLElement', class {})
    openPhotoGallery({
      images: ['/a.jpg', '/b.jpg', '/a.jpg'],
      index: 2,
      src: '/a.jpg',
    })
    expect(richContentPhotoGallery.handle.open).toHaveBeenCalledWith('2:/a.jpg')
  })

  it('reports an image size once it has loaded, or at once when it already has', () => {
    const loading = new EventTarget() as EventTarget & {
      complete: boolean
      naturalWidth: number
      naturalHeight: number
    }
    Object.assign(loading, {
      complete: false,
      naturalWidth: 0,
      naturalHeight: 0,
    })
    const onSize = vi.fn()
    const stop = watchNaturalSize(
      loading as unknown as HTMLImageElement,
      onSize,
    )
    expect(onSize).not.toHaveBeenCalled()
    Object.assign(loading, {
      complete: true,
      naturalWidth: 800,
      naturalHeight: 600,
    })
    loading.dispatchEvent(new Event('load'))
    expect(onSize).toHaveBeenCalledWith(800, 600)
    stop()

    const loaded = { complete: true, naturalWidth: 10, naturalHeight: 20 }
    const onLoaded = vi.fn()
    watchNaturalSize(loaded as unknown as HTMLImageElement, onLoaded)
    expect(onLoaded).toHaveBeenCalledWith(10, 20)
  })
})

describe('click zoom target', () => {
  const box = { boxWidth: 1000, boxHeight: 500 }

  it('does not zoom a photo that has no more pixels than it shows', () => {
    expect(
      clickZoomTarget({
        ...box,
        naturalWidth: 1000,
        naturalHeight: 500,
        dpr: 1,
      }),
    ).toBeNull()
    expect(
      clickZoomTarget({
        ...box,
        naturalWidth: 1080,
        naturalHeight: 540,
        dpr: 2,
      }),
    ).toBeNull()
  })

  it('stops at the photo’s own pixels when it is only a little larger', () => {
    expect(
      clickZoomTarget({
        ...box,
        naturalWidth: 1300,
        naturalHeight: 650,
        dpr: 2,
      }),
    ).toBeCloseTo(1.3)
  })

  it('zooms to device-pixel 1:1, never less than 2×', () => {
    expect(
      clickZoomTarget({
        ...box,
        naturalWidth: 3200,
        naturalHeight: 1600,
        dpr: 1,
      }),
    ).toBeCloseTo(3.2)
    expect(
      clickZoomTarget({
        ...box,
        naturalWidth: 3200,
        naturalHeight: 1600,
        dpr: 2,
      }),
    ).toBe(2)
    expect(
      clickZoomTarget({
        ...box,
        naturalWidth: 6000,
        naturalHeight: 3000,
        dpr: 2,
      }),
    ).toBe(3)
  })

  it('measures against the tighter side of the box', () => {
    expect(
      clickZoomTarget({
        ...box,
        naturalWidth: 600,
        naturalHeight: 1500,
        dpr: 1,
      }),
    ).toBe(3)
  })

  it('does not zoom before the photo or the box has a size', () => {
    expect(
      clickZoomTarget({ ...box, naturalWidth: 0, naturalHeight: 0, dpr: 1 }),
    ).toBeNull()
    expect(
      clickZoomTarget({
        boxWidth: 0,
        boxHeight: 0,
        naturalWidth: 3200,
        naturalHeight: 1600,
        dpr: 1,
      }),
    ).toBeNull()
  })
})
