'use client'

import { useEffect, useState } from 'react'
import { Bell, BellOff, BellRing, ShieldCheck } from 'lucide-react'
import { savePushSubscription, removePushSubscription, isPushSubscriptionActive } from '@/app/student-dashboard/actions'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { VAPID_PUBLIC_KEY } from '@/lib/push/vapid-public-key'

function urlBase64ToUint8Array(value: string): Uint8Array {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  const output = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index)
  return output
}

export function PushNotificationOptIn() {
  const [supported, setSupported] = useState<boolean | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const available = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    // Browser capability can only be read after hydration; reading it during render would cause a hydration mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(available)
    if (!available) return

    let active = true
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      // A browser subscription may still belong to another student who used this browser; only show
      // "enabled" when the server says this student owns it.
      .then(async (subscription) => (subscription ? isPushSubscriptionActive(subscription.endpoint) : false))
      .then((owned) => { if (active) setEnabled(owned) })
      .catch(() => { if (active) setMessage('Your browser could not check notification settings.') })

    return () => { active = false }
  }, [])

  async function enableNotifications() {
    if (busy || !supported) return
    setBusy(true)
    setMessage(null)
    try {
      const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission()
      if (permission !== 'granted') {
        setMessage(permission === 'denied'
          ? 'Notifications are blocked in your browser settings. Allow them for this site to enable reminders.'
          : 'Notification permission was not granted.')
        return
      }

      const registration = await navigator.serviceWorker.ready
      let subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
        })
      }

      const json = subscription.toJSON()
      const p256dh = json.keys?.p256dh
      const auth = json.keys?.auth
      if (!json.endpoint || !p256dh || !auth) {
        setMessage('Your browser returned an incomplete push subscription. Please try again.')
        return
      }

      const result = await savePushSubscription({
        endpoint: json.endpoint,
        expirationTime: json.expirationTime,
        keys: { p256dh, auth },
      })
      if (!result.success) {
        setMessage(result.message)
        return
      }
      setEnabled(true)
      setMessage('Meal cutoff reminders are enabled on this device.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not enable notifications. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function disableNotifications() {
    if (busy || !supported) return
    setBusy(true)
    setMessage(null)
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        const result = await removePushSubscription(subscription.endpoint)
        if (!result.success) {
          setMessage(result.message)
          return
        }
        await subscription.unsubscribe()
      }
      setEnabled(false)
      setMessage('Meal cutoff reminders are disabled on this device.')
    } catch {
      setMessage('Could not disable notifications. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mb-6 flex flex-col gap-4 border-slate-200/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
          {enabled ? <BellRing className="h-5 w-5" aria-hidden="true" /> : <Bell className="h-5 w-5" aria-hidden="true" />}
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">Meal cutoff reminders</p>
          <p className="mt-1 text-sm leading-5 text-slate-500">Get a browser notification two hours before a scheduled meal&apos;s pause cutoff.</p>
          {message ? <p role="status" className="mt-2 text-xs leading-5 text-emerald-800">{message}</p> : null}
          {supported === false ? <p className="mt-2 text-xs text-amber-700">This browser does not support web push notifications.</p> : null}
          {supported && Notification.permission === 'granted' ? <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500"><ShieldCheck className="h-3.5 w-3.5" /> Permission granted for this site</p> : null}
        </div>
      </div>
      <Button type="button" variant={enabled ? 'outline' : 'default'} className="min-h-11 w-full shrink-0 sm:w-auto" disabled={!supported || busy} onClick={enabled ? disableNotifications : enableNotifications}>
        {enabled ? <><BellOff className="h-4 w-4" /> {busy ? 'Updating…' : 'Turn off'}</> : <><Bell className="h-4 w-4" /> {busy ? 'Enabling…' : 'Enable reminders'}</>}
      </Button>
    </Card>
  )
}
