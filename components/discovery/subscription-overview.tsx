import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { PendingSubscriptionNotice } from '@/components/student-dashboard/student-meal-ledger'
import { CancelRequestButton } from '@/components/discovery/cancel-request-button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { formatDate, formatInr } from '@/lib/discovery/format'
import type { StudentSubscriptionOverview } from '@/lib/discovery/types'

export function SubscriptionOverview({
  subscription,
  pendingSubscription,
  subscriptionLoadError,
}: {
  subscription: StudentSubscriptionOverview | null
  pendingSubscription: PendingSubscriptionNotice | null
  subscriptionLoadError: boolean
}) {
  const consumed = subscription?.summary.consumedMeals ?? 0
  const entitled = subscription?.entitledMeals ?? 0
  const progress = entitled > 0 ? Math.min(100, (consumed / entitled) * 100) : 0

  return (
    <section id="overview" data-nav-section aria-label="Subscription overview" className="mb-9 grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
      {subscription ? (
        <>
          <Card className="overflow-hidden border-stone-200/80 bg-white motion-preset-fade motion-duration-200">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Current subscription</p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-stone-950">{subscription.planName}</h2>
                <p className="mt-1 text-sm font-medium text-stone-600">{subscription.messName}</p>
                {subscription.messLocation ? <p className="mt-1 text-xs text-stone-400">{subscription.messLocation}</p> : null}
              </div>
              <Badge variant="success">Active</Badge>
            </div>
            <div className="grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-3 sm:px-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">Started</p>
                <p className="mt-1 text-sm font-semibold text-stone-800">{formatDate(subscription.startDate)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">Meal entitlement</p>
                <p className="mt-1 text-sm font-semibold text-stone-800">{subscription.entitledMeals === null ? 'Not set' : subscription.entitledMeals + ' meals'}</p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">Plan price</p>
                <p className="mt-1 text-sm font-semibold text-stone-800">
                  {subscription.priceMinor === null
                    ? 'Not available'
                    : subscription.currencyCode === 'INR' || !subscription.currencyCode
                      ? formatInr(subscription.priceMinor)
                      : subscription.currencyCode + ' ' + (subscription.priceMinor / 100).toFixed(2)}
                </p>
              </div>
            </div>
            <div className="border-t border-stone-100 bg-stone-50/70 px-5 py-3 sm:px-6">
              <p className="text-xs text-stone-500">Included meals: {subscription.mealTypes.length > 0 ? subscription.mealTypes.join(', ') : 'Not specified'}</p>
            </div>
          </Card>
          <Card className="flex flex-col justify-between border-stone-200/80 bg-white p-5 sm:p-6 motion-preset-fade motion-duration-200">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Ledger progress</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-2xl font-bold tracking-tight text-stone-950 tabular-nums">{subscription.summary.remainingMeals === null ? '—' : subscription.summary.remainingMeals}</p>
                  <p className="text-xs text-stone-500">Meals remaining</p>
                </div>
                <div>
                  <p className="text-2xl font-bold tracking-tight text-stone-950 tabular-nums">{subscription.summary.consumedMeals}</p>
                  <p className="text-xs text-stone-500">Marked served</p>
                </div>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-stone-100" aria-label="Subscription consumption progress">
                <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: progress + '%' }} />
              </div>
              <p className="mt-2 text-xs text-stone-400">{subscription.summary.pausedMeals} meals currently paused</p>
            </div>
            <div className="mt-5 border-t border-stone-100 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">Projected end date</p>
              <p className="mt-1 text-lg font-bold text-stone-950">{subscription.summary.endDate ? formatDate(subscription.summary.endDate) : 'Not available yet'}</p>
              {!subscription.summary.projectionAvailable ? (
                <p className="mt-1 text-xs leading-5 text-stone-500">The projection will appear when subscription settings and ledger history are complete.</p>
              ) : (
                <p className="mt-1 text-xs text-stone-500">Calculated dynamically from your meal ledger.</p>
              )}
            </div>
          </Card>
        </>
      ) : (
        <Card className="flex flex-col justify-between gap-5 border-stone-200/80 bg-white p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2 motion-preset-fade motion-duration-200">
          <div className="max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Your subscription</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-stone-950">{subscriptionLoadError ? 'Subscription details unavailable' : 'No active subscription yet'}</h2>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              {subscriptionLoadError
                ? 'We could not retrieve your subscription. Please refresh the page to try again.'
                : pendingSubscription
                  ? 'Your payment request for ' + pendingSubscription.messName + ' is waiting for the mess owner to verify it. Meal access will start after confirmation.'
                  : 'Explore approved mess services below. Your meal balance and projected end date will appear here after an active subscription is created.'}
            </p>
          </div>
          <Link href="#discover" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90">
            Explore messes <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Card>
      )}
    </section>
  )
}

export function PendingPaymentCard({ pendingSubscription }: { pendingSubscription: PendingSubscriptionNotice }) {
  return (
    <Card className="mb-9 border-amber-200 bg-amber-50/70 p-5 sm:p-6 motion-preset-fade motion-duration-200">
      <Badge variant="muted">Payment pending</Badge>
      <h2 className="mt-3 text-lg font-bold tracking-tight text-stone-950">Payment Pending</h2>
      <p className="mt-1 text-sm leading-6 text-stone-700">
        Waiting for the Mess Owner to verify your UPI transfer.
      </p>
      <div className="mt-4 rounded-xl border border-amber-200/80 bg-white/80 px-4 py-3">
        <p className="text-sm font-semibold text-stone-900">{pendingSubscription.messName}</p>
        <p className="mt-1 text-xs text-stone-600">{pendingSubscription.planName}</p>
        <p className="mt-1 text-xs text-stone-500">Your meal ledger will become available as soon as the owner confirms your payment.</p>
      </div>
      <CancelRequestButton subscriptionId={pendingSubscription.id} />
    </Card>
  )
}
