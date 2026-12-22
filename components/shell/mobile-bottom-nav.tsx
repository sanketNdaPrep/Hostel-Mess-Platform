'use client'

import { useEffect, useState, type ComponentType } from 'react'
import { MotionConfig, motion } from 'motion/react'
import { DURATION, EASE_OUT } from '@/lib/motion'
import { cn } from '@/utils/cn'

export type BottomNavItem = {
  /** id of the section on the page this item scrolls to */
  id: string
  label: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
  /** Optional count shown as a small red badge (for example payments waiting for the owner). */
  badge?: number
}

/**
 * Phone-only bottom navigation for single-page dashboards. Items are anchors to sections already on
 * the page, so it works without JavaScript; the active item follows the section being read.
 * Sits above the home-indicator area (safe-area inset) and every target is at least 56px tall.
 */
export function MobileBottomNav({ items, label }: { items: BottomNavItem[]; label: string }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? '')

  useEffect(() => {
    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((element): element is HTMLElement => element !== null)
    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return

    const visible = new Map<string, number>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.intersectionRatio)
          else visible.delete(entry.target.id)
        }
        // The section that appears first in the list and is on screen wins.
        const current = items.find((item) => visible.has(item.id))
        if (current) setActiveId(current.id)
      },
      { rootMargin: '-20% 0px -45% 0px', threshold: [0, 0.1, 0.5] },
    )
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [items])

  return (
    <MotionConfig reducedMotion="user">
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200/80 bg-white/95 backdrop-blur-xl sm:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-md items-stretch">
        {items.map((item) => {
          const Icon = item.icon
          const active = item.id === activeId
          return (
            <li key={item.id} className="flex-1">
              <a
                href={'#' + item.id}
                aria-current={active ? 'true' : undefined}
                onClick={() => setActiveId(item.id)}
                className={cn(
                  'relative flex min-h-14 flex-col items-center justify-center gap-1 px-2 text-[11px] font-semibold no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  active ? 'text-primary' : 'text-stone-500 hover:text-stone-800',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="bottom-nav-indicator"
                    aria-hidden="true"
                    className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary"
                    transition={{ duration: DURATION.base, ease: EASE_OUT }}
                  />
                ) : null}
                <span className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute -right-2.5 -top-1.5 grid min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-4 text-white">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  ) : null}
                </span>
                {item.label}
                {item.badge && item.badge > 0 ? <span className="sr-only">, {item.badge} waiting</span> : null}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
    </MotionConfig>
  )
}
