'use client'

import { savePushSubscription, removePushSubscription, isPushSubscriptionActive } from '@/app/student-dashboard/actions'
import { PushOptInCard, type PushOptInActions, type PushOptInCopy } from '@/components/push/push-opt-in-card'

const actions: PushOptInActions = {
  save: savePushSubscription,
  remove: removePushSubscription,
  isActive: isPushSubscriptionActive,
}

const copy: PushOptInCopy = {
  title: 'Meal cutoff reminders',
  description: 'Get a browser notification two hours before a scheduled meal\u2019s pause cutoff.',
  enabledMessage: 'Meal cutoff reminders are enabled on this device.',
  disabledMessage: 'Meal cutoff reminders are disabled on this device.',
  blockedMessage: 'Notifications are blocked in your browser settings. Allow them for this site to enable reminders.',
  enableLabel: 'Enable reminders',
}

export function PushNotificationOptIn() {
  return <PushOptInCard actions={actions} copy={copy} />
}
