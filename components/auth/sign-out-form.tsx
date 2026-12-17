'use client'

import { useRef, type FormEvent, type ReactNode } from 'react'
import { signOutAction } from '@/app/auth/actions'
import { removePushSubscription } from '@/app/student-dashboard/actions'

/**
 * Sign-out form for students. A browser push endpoint belongs to the browser, so before the session ends
 * this removes the student's reminder subscription for this device. Otherwise the next person to use the
 * same browser would keep receiving the previous student's meal reminders.
 * Cleanup is best effort and never blocks signing out.
 */
export function StudentSignOutForm({ children, className }: { children: ReactNode; className?: string }) {
  const cleanedUp = useRef(false)

  async function removeDeviceSubscription(): Promise<void> {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
      const registration = await navigator.serviceWorker.getRegistration()
      const subscription = await registration?.pushManager.getSubscription()
      if (!subscription) return
      await removePushSubscription(subscription.endpoint)
      await subscription.unsubscribe()
    } catch {
      // Signing out must always work.
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (cleanedUp.current) return
    event.preventDefault()
    const form = event.currentTarget
    cleanedUp.current = true
    await Promise.race([removeDeviceSubscription(), new Promise<void>((resolve) => setTimeout(resolve, 3000))])
    form.requestSubmit()
  }

  return (
    <form action={signOutAction} onSubmit={handleSubmit} className={className}>
      {children}
    </form>
  )
}
