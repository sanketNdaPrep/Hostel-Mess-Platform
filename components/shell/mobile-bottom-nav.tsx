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
 * A floating dark pill above the home-indicator area (safe-area inset); the active tab expands to show its label. Every target is at least 48px tall.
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
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 sm:hidden"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}
      >
        <nav
          aria-label={label}
          className="pointer-events-auto mx-auto max-w-md rounded-full bg-ink-950 p-1.5 shadow-[0_12px_32px_rgba(24,20,17,.35)]"
        >
          <ul className="flex items-center justify-between gap-1">
            {items.map((item) => {
              const Icon = item.icon
              const active = item.id === activeId
              return (
                <li key={item.id} className={active ? 'flex-[1.7]' : 'flex-1'}>
                  <a
                    href={'#' + item.id}
                    aria-current={active ? 'true' : undefined}
                    aria-label={item.label}
                    onClick={() => setActiveId(item.id)}
                    className={cn(
                      'relative flex min-h-12 items-center justify-center gap-2 rounded-full px-3 text-xs font-bold no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200',
                      active ? 'text-ink-950' : 'text-white/70 hover:text-white',
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="bottom-nav-indicator"
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-brand-400"
                        transition={{ duration: DURATION.base, ease: EASE_OUT }}
                      />
                    ) : null}
                    <span className="relative">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      {item.badge && item.badge > 0 ? (
                        <span className="absolute -right-2.5 -top-2 grid min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-ink-950">
                          {item.badge > 9 ? '9+' : item.badge}
                        </span>
                      ) : null}
                    </span>
                    {active ? <span className="relative truncate">{item.label}</span> : null}
                    {item.badge && item.badge > 0 ? <span className="sr-only">, {item.badge} waiting</span> : null}
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </MotionConfig>
  )
}
