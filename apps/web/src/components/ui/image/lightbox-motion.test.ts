import { describe, expect, it } from 'vitest'

import { morphFrom } from './lightbox-motion'

const rect = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
})

describe('morphFrom', () => {
  it('places the print over a source of the same shape', () => {
    expect(
      morphFrom(rect(100, 200, 240, 180), rect(240, 100, 800, 600)),
    ).toEqual({
      transform: 'translate(-140px, 100px) scale(0.3)',
      clipPath: 'inset(0px 0px 0px 0px)',
    })
  })

  it('crops the print to a source that covers a wider box', () => {
    expect(
      morphFrom(rect(100, 200, 240, 160), rect(240, 100, 800, 600)),
    ).toEqual({
      transform: 'translate(-140px, 90px) scale(0.3)',
      clipPath: 'inset(33.33px 0px 33.33px 0px)',
    })
  })

  it('crops the sides for a source taller than the print', () => {
    expect(morphFrom(rect(0, 0, 100, 200), rect(0, 0, 400, 300))).toEqual({
      transform: 'translate(-83.33px, 0px) scale(0.6667)',
      clipPath: 'inset(0px 125px 0px 125px)',
    })
  })
})
