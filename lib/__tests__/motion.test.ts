import { describe, expect, it } from 'vitest'
import { staggerClass } from '@/lib/motion'

describe('staggerClass', () => {
  it('starts with no delay and grows by 60ms a step', () => {
    expect(staggerClass(0)).toBe('')
    expect(staggerClass(1)).toBe('motion-delay-[60ms]')
    expect(staggerClass(3)).toBe('motion-delay-[180ms]')
  })

  it('never goes beyond 300ms', () => {
    expect(staggerClass(5)).toBe('motion-delay-[300ms]')
    expect(staggerClass(40)).toBe('motion-delay-[300ms]')
  })

  it('treats negative and non-numeric input as no delay', () => {
    expect(staggerClass(-2)).toBe('')
    expect(staggerClass(Number.NaN)).toBe('')
    expect(staggerClass(Number.POSITIVE_INFINITY)).toBe('')
  })
})
