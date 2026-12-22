/**
 * Shared motion settings so every screen moves the same way.
 * Motion components must sit inside <MotionConfig reducedMotion="user"> so users who ask their
 * device for less motion get none; CSS animations are covered by a rule in globals.css.
 */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const

export const DURATION = {
  /** hover, press, small state changes */
  fast: 0.14,
  /** list items, indicators, cards */
  base: 0.2,
  /** page and panel entrances */
  slow: 0.28,
} as const

export const pageEnter = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: DURATION.base, ease: EASE_OUT },
} as const

export const listItemExit = {
  exit: { opacity: 0, height: 0 },
  transition: { duration: DURATION.base, ease: EASE_OUT },
} as const

const STAGGER_CLASSES = [
  '',
  'motion-delay-[60ms]',
  'motion-delay-[120ms]',
  'motion-delay-[180ms]',
  'motion-delay-[240ms]',
  'motion-delay-[300ms]',
] as const

/**
 * Entrance delay for the nth item of a list, so cards arrive one after another instead of all at
 * once. Capped at 300ms so a long list never feels slow. Combine with `motion-preset-fade`.
 * The class names are written out in full so Tailwind can find them.
 */
export function staggerClass(index: number): string {
  if (!Number.isFinite(index)) return STAGGER_CLASSES[0]
  const step = Math.min(Math.max(0, Math.trunc(index)), STAGGER_CLASSES.length - 1)
  return STAGGER_CLASSES[step]
}
