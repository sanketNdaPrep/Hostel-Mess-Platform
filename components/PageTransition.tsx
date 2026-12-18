'use client'

import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { MotionConfig, motion } from 'motion/react'
import { pageEnter } from '@/lib/motion'

/**
 * Enter-only page transition. There is deliberately no exit animation: in the App Router the old page is
 * already replaced when an exit would play, so it only delayed navigation and flashed the new page.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        key={pathname}
        initial={pageEnter.initial}
        animate={pageEnter.animate}
        transition={pageEnter.transition}
        className="min-h-[calc(100vh-4rem)]"
      >
        {children}
      </motion.div>
    </MotionConfig>
  )
}
