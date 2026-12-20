import { describe, expect, it } from 'vitest'
import { DISH_MAX_EDGE, planResize } from '@/lib/images/resize-plan'

describe('planResize', () => {
  it('shrinks a large landscape photo and keeps its shape', () => {
    expect(planResize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
  })

  it('shrinks a tall photo by its height', () => {
    expect(planResize(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  })

  it('never enlarges a small picture', () => {
    expect(planResize(800, 600, 1600)).toEqual({ width: 800, height: 600 })
    expect(planResize(DISH_MAX_EDGE, 500, DISH_MAX_EDGE)).toEqual({ width: 1000, height: 500 })
  })

  it('keeps at least one pixel on very thin pictures', () => {
    expect(planResize(10000, 2, 1000)).toEqual({ width: 1000, height: 1 })
  })

  it('rejects impossible sizes', () => {
    expect(() => planResize(0, 100, 1000)).toThrow(RangeError)
    expect(() => planResize(Number.NaN, 100, 1000)).toThrow(RangeError)
  })
})
