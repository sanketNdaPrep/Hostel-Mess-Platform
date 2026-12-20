'use client'

import {
  saveOwnerPushSubscription,
  removeOwnerPushSubscription,
  isOwnerPushSubscriptionActive,
} from '@/app/owner-dashboard/push-actions'
import { PushOptInCard, type PushOptInActions, type PushOptInCopy } from '@/components/push/push-opt-in-card'

const actions: PushOptInActions = {
  save: saveOwnerPushSubscription,
  remove: removeOwnerPushSubscription,
  isActive: isOwnerPushSubscriptionActive,
}

const copy: PushOptInCopy = {
  title: 'New payment alerts',
  description: 'Get a browser notification on this device when a student sends a payment request, so you can check your UPI app and confirm it.',
  enabledMessage: 'Payment alerts are enabled on this device.',
  disabledMessage: 'Payment alerts are disabled on this device.',
  blockedMessage: 'Notifications are blocked in your browser settings. Allow them for this site to enable alerts.',
  enableLabel: 'Enable alerts',
}

export function OwnerPushOptIn() {
  return <PushOptInCard actions={actions} copy={copy} />
}
