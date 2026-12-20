'use client'

import { useRef, type FormEvent, type ReactNode } from 'react'
import { signOutAction } from '@/app/auth/actions'
import { removeOwnerPushSubscription } from '@/app/owner-dashboard/push-actions'
import { removePushSubscription } from '@/app/student-dashboard/actions'

type RemoveSubscription = (endpoint: string) => Promise<unknown>

/**
 * Sign-out form for students and mess owners. A browser push endpoint belongs to the browser, so before the session ends
 * this removes the signed-in user's subscription for this device. Otherwise the next person to use the
 * same browser would keep receiving the previous user's notifications.
 * Cleanup is best effort and never blocks signing out.
 */
function SignOutForm({ children, className, removeSubscription }: { children: ReactNode; className?: string; removeSubscription: RemoveSubscription }) {
  const cleanedUp = useRef(false)

  async function removeDeviceSubscription(): Promise<void> {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
      const registration = await navigator.serviceWorker.getRegistration()
      const subscription = await registration?.pushManager.getSubscription()
      if (!subscription) return
      await removeSubscription(subscription.endpoint)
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

export function StudentSignOutForm(props: { children: ReactNode; className?: string }) {
  return <SignOutForm {...props} removeSubscription={removePushSubscription} />
}

export function OwnerSignOutForm(props: { children: ReactNode; className?: string }) {
  return <SignOutForm {...props} removeSubscription={removeOwnerPushSubscription} />
}
