import { OwnerPushOptIn } from '@/components/owner/owner-push-opt-in'

/** Notification settings for this device: new payment request alerts. */
export function OwnerNotificationsSection() {
  return (
    <section id="notifications" aria-labelledby="owner-notifications-heading" className="grid scroll-mt-4 gap-3">
      <div>
        <h2 id="owner-notifications-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Notifications</h2>
        <p className="mt-1 text-sm text-ink-500">Choose whether this phone or computer gets an alert when a student sends a payment request. Each device is set up on its own.</p>
      </div>
      <OwnerPushOptIn />
    </section>
  )
}
