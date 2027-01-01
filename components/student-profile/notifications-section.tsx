import { PushNotificationOptIn } from '@/components/student-dashboard/push-notification-opt-in'

/** Notification settings for this device. Reminders only matter once a plan is active, but the switch lives here. */
export function NotificationsSection() {
  return (
    <section id="notifications" aria-labelledby="notifications-heading" className="grid scroll-mt-4 gap-3">
      <div>
        <h2 id="notifications-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Notifications</h2>
        <p className="mt-1 text-sm text-ink-500">Choose whether this phone or computer gets reminders. Each device is set up on its own.</p>
      </div>
      <PushNotificationOptIn />
    </section>
  )
}
