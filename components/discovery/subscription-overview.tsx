import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { PendingSubscriptionNotice } from '@/components/student-dashboard/student-meal-ledger'
import { CancelRequestButton } from '@/components/discovery/cancel-request-button'
import { Card } from '@/components/ui/card'
import { formatDate, formatInr } from '@/lib/discovery/format'
import type { StudentSubscriptionOverview } from '@/lib/discovery/types'

function priceLabel(priceMinor: number | null, currencyCode: string | null): string {
  if (priceMinor === null) return 'Not available'
  return currencyCode === 'INR' || !currencyCode ? formatInr(priceMinor) : currencyCode + ' ' + (priceMinor / 100).toFixed(2)
}

function mealList(mealTypes: string[]): string[] {
  return mealTypes.map((meal) => meal.charAt(0).toUpperCase() + meal.slice(1))
}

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
    <section id="overview" data-nav-section aria-label="Subscription overview" className="mb-9 grid gap-4 lg:grid-cols-[1.3fr_.7fr]">
      {subscription ? (
        <>
          <Card className="relative overflow-hidden border-0 bg-ink-900 p-5 text-white shadow-card motion-preset-fade motion-duration-200 sm:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-600/25 blur-3xl" />
            <div className="relative">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-400">Your end date</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-700/25 px-3 py-1 text-xs font-bold text-leaf-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-leaf-200" aria-hidden="true" />
                  Active
                </span>
              </div>
              <p className="mt-3 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
                {subscription.summary.endDate ? formatDate(subscription.summary.endDate) : 'Not available yet'}
              </p>
              <p className="mt-2 max-w-md text-sm leading-6 text-white/70">
                {subscription.summary.projectionAvailable
                  ? 'Worked out live from your meal ledger. Pausing a meal moves it later; a served meal brings it closer.'
                  : 'The projection will appear when subscription settings and ledger history are complete.'}
              </p>

              <div className="mt-6">
                <div className="mb-2 flex items-baseline justify-between text-xs font-semibold text-white/70">
                  <span>{consumed} of {subscription.entitledMeals === null ? '—' : subscription.entitledMeals} meals served</span>
                  <span className="tabular-nums">{Math.round(progress)}%</span>
                </div>
                <div
                  className="h-2.5 overflow-hidden rounded-full bg-white/15"
                  role="progressbar"
                  aria-label="Subscription consumption progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                >
                  <div className="h-full rounded-full bg-brand-400 transition-[width] duration-500" style={{ width: progress + '%' }} />
                </div>
              </div>

              <dl className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-2xl bg-white/10 px-3 py-3">
                  <dd className="font-display text-2xl font-extrabold tabular-nums">{subscription.summary.remainingMeals === null ? '—' : subscription.summary.remainingMeals}</dd>
                  <dt className="mt-0.5 text-[11px] font-semibold text-white/65">Remaining</dt>
                </div>
                <div className="rounded-2xl bg-white/10 px-3 py-3">
                  <dd className="font-display text-2xl font-extrabold tabular-nums">{consumed}</dd>
                  <dt className="mt-0.5 text-[11px] font-semibold text-white/65">Served</dt>
                </div>
                <div className="rounded-2xl bg-white/10 px-3 py-3">
                  <dd className="font-display text-2xl font-extrabold tabular-nums">{subscription.summary.pausedMeals}</dd>
                  <dt className="mt-0.5 text-[11px] font-semibold text-white/65">Paused</dt>
                </div>
              </dl>
            </div>
          </Card>

          <Card className="flex flex-col overflow-hidden border-warmborder bg-white shadow-card motion-preset-fade motion-duration-200">
            <div className="border-b border-warmborder px-5 py-4 sm:px-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Current subscription</p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-ink-950">{subscription.planName}</h2>
              <p className="mt-1 text-sm font-semibold text-ink-700">{subscription.messName}</p>
              {subscription.messLocation ? <p className="mt-1 text-xs text-ink-500">{subscription.messLocation}</p> : null}
            </div>
            <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-4 px-5 py-4 sm:px-6">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Started</dt>
                <dd className="mt-1 text-sm font-bold text-ink-900">{formatDate(subscription.startDate)}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Meals bought</dt>
                <dd className="mt-1 text-sm font-bold text-ink-900">{subscription.entitledMeals === null ? 'Not set' : subscription.entitledMeals + ' meals'}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Plan price</dt>
                <dd className="mt-1 text-sm font-bold text-ink-900">{priceLabel(subscription.priceMinor, subscription.currencyCode)}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-2 border-t border-warmborder bg-canvas px-5 py-3 sm:px-6">
              <span className="text-xs font-semibold text-ink-500">Included:</span>
              {subscription.mealTypes.length > 0 ? (
                mealList(subscription.mealTypes).map((meal) => (
                  <span key={meal} className="rounded-full border border-warmborder bg-white px-2.5 py-0.5 text-xs font-bold text-ink-700">{meal}</span>
                ))
              ) : (
                <span className="text-xs text-ink-500">Not specified</span>
              )}
            </div>
          </Card>
        </>
      ) : (
        <Card className="flex flex-col justify-between gap-5 border-warmborder bg-white p-5 shadow-card motion-preset-fade motion-duration-200 sm:flex-row sm:items-center sm:p-6 lg:col-span-2">
          <div className="max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Your subscription</p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-ink-950">{subscriptionLoadError ? 'Subscription details unavailable' : 'No active subscription yet'}</h2>
            <p className="mt-2 text-sm leading-6 text-ink-500">
              {subscriptionLoadError
                ? 'We could not retrieve your subscription. Please refresh the page to try again.'
                : pendingSubscription
                  ? 'Your payment request for ' + pendingSubscription.messName + ' is waiting for the mess owner to verify it. Meal access will start after confirmation.'
                  : 'Explore approved mess services below. Your meal balance and projected end date will appear here after an active subscription is created.'}
            </p>
          </div>
          <Link href="#discover" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90">
            Explore messes <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Card>
      )}
    </section>
  )
}

export function PendingPaymentCard({ pendingSubscription }: { pendingSubscription: PendingSubscriptionNotice }) {
  return (
    <Card className="mb-9 border-turmeric-200 bg-turmeric-50/70 p-5 shadow-none motion-preset-fade motion-duration-200 sm:p-6">
      <span className="inline-flex items-center rounded-full border border-turmeric-200 bg-white px-3 py-1 text-xs font-bold text-turmeric-800">Payment pending</span>
      <h2 className="mt-3 text-lg font-extrabold tracking-tight text-ink-950">Payment Pending</h2>
      <p className="mt-1 text-sm leading-6 text-ink-700">
        Waiting for the Mess Owner to verify your UPI transfer.
      </p>
      <div className="mt-4 rounded-2xl border border-turmeric-200 bg-white/80 px-4 py-3">
        <p className="text-sm font-semibold text-ink-900">{pendingSubscription.messName}</p>
        <p className="mt-1 text-xs text-ink-700">{pendingSubscription.planName}</p>
        <p className="mt-1 text-xs text-ink-500">Your meal ledger will become available as soon as the owner confirms your payment.</p>
      </div>
      <CancelRequestButton subscriptionId={pendingSubscription.id} />
    </Card>
  )
}
