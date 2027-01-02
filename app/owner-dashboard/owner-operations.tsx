'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { listItemExit, staggerClass } from '@/lib/motion'
import { LogoMark } from '@/components/brand/logo'
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, Images, Settings2, Utensils, UtensilsCrossed, Users, Wallet } from 'lucide-react'
import { ProfileMenu } from '@/components/shell/profile-menu'
import { OwnerPushOptIn } from '@/components/owner/owner-push-opt-in'
import { activateSubscription, markMealNotServedForDashboard, markMealServedForDashboard } from '@/app/owner-dashboard/actions'
import { MessPaymentSettingsForm } from '@/app/owner-dashboard/payment-settings-form'
import { MessLocationSettingsForm } from '@/app/owner-dashboard/mess-location-settings-form'
import InstallAppButton from '@/components/InstallAppButton'
import { MobileBottomNav, type BottomNavItem } from '@/components/shell/mobile-bottom-nav'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MessSetupPanel, type MessSetupData } from '@/components/owner/mess-setup-panel'
import { RejectPaymentDialog } from '@/components/owner/reject-payment-dialog'
import { MessMediaPanel, type MessMediaData } from '@/components/owner/mess-media-panel'
import { getListingState, LISTING_STATE_COPY } from '@/lib/owner/listing-status'
import { MEAL_STATUS, type MealStatus } from '@/components/ledger/meal-status'
import { cn } from '@/utils/cn'

export type OwnerStudentStatus = 'scheduled' | 'paused' | 'served' | 'not_served' | 'disputed' | 'credited'
export type OwnerMealStudent = {
  key: string
  subscriptionId: string
  mealDate: string
  mealType: 'breakfast' | 'lunch' | 'dinner'
  studentName: string
  planName: string
  status: OwnerStudentStatus
}
export type OwnerNextMeal = {
  mealType: 'breakfast' | 'lunch' | 'dinner'
  mealLabel: string
  date: string
  dateLabel: string
  timeLabel: string
  activeHeadcount: number
  pausedHeadcount: number
  scheduledCount: number
  scheduleGenerated: boolean
  students: OwnerMealStudent[]
}
export type OwnerPendingPayment = {
  id: string
  studentId: string
  planId: string | null
  studentName: string
  planName: string
  requestedAt: string
  priceMinor: number | null
  currencyCode: string | null
}
export type OwnerMessCard = {
  id: string
  name: string
  address: string | null
  status: string | null
  activeSubscriptions: number
  pendingPayments: OwnerPendingPayment[]
  nextMeal: OwnerNextMeal | null
  mealTimeMissing: boolean
  loadError: boolean
  upiId: string | null
  phoneNumber: string | null
  qrCodeUrl: string | null
  latitude: number | null
  longitude: number | null
}
type OwnerOperationsProps = { ownerId: string; ownerName: string | null; messes: OwnerMessCard[]; setups?: MessSetupData[]; media?: MessMediaData[]; loadError?: boolean }

function statusLabel(status: OwnerStudentStatus): string {
  if (status === 'paused') return 'Student paused'
  if (status === 'served') return 'Marked served'
  if (status === 'not_served') return 'Not served'
  if (status === 'disputed') return 'Dispute opened'
  if (status === 'credited') return 'Credited to student'
  return 'Scheduled'
}
const OWNER_STATUS_STYLE: Record<OwnerStudentStatus, MealStatus> = {
  scheduled: 'scheduled',
  paused: 'paused',
  served: 'served',
  not_served: 'disputed',
  disputed: 'disputed',
  credited: 'served',
}

/** Same icon-plus-words chip the student sees, so both sides read the ledger the same way. */
function OwnerStatusChip({ status }: { status: OwnerStudentStatus }) {
  const { icon: Icon, box } = MEAL_STATUS[OWNER_STATUS_STYLE[status]]
  return (
    <span className={cn('inline-flex min-h-6 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-xs font-bold', box)}>
      <Icon className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
      {statusLabel(status)}
    </span>
  )
}

export function OwnerOperationsDashboard({ ownerId, ownerName, messes, setups = [], media = [], loadError = false }: OwnerOperationsProps) {
  const hasSetup = setups.length > 0
  const hasMedia = media.length > 0
  const hasMesses = messes.length > 0
  const pendingTotal = messes.reduce((sum, mess) => sum + mess.pendingPayments.length, 0)
  // Only link to sections that are actually on the page. Payments move to the top while students are waiting.
  const navItems = useMemo<BottomNavItem[]>(() => {
    const setup: BottomNavItem[] = hasSetup ? [{ id: 'setup', label: 'Setup', icon: Settings2 }] : []
    const menu: BottomNavItem[] = hasMedia ? [{ id: 'menu', label: 'Menu', icon: Images }] : []
    const payments: BottomNavItem[] = hasMesses ? [{ id: 'payments', label: 'Payments', icon: Wallet, badge: pendingTotal }] : []
    const service: BottomNavItem[] = hasMesses ? [{ id: 'service', label: 'Service', icon: UtensilsCrossed }] : []
    return pendingTotal > 0 ? [...payments, ...setup, ...menu, ...service] : [...setup, ...menu, ...payments, ...service]
  }, [hasSetup, hasMedia, hasMesses, pendingTotal])
  const shouldReduceMotion = useReducedMotion() !== false
  const router = useRouter()
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ key: string; message: string; error: boolean } | null>(null)
  const firstName = ownerName?.trim().split(/\s+/)[0]
  const liveHeadcount = messes.reduce((total, mess) => total + (mess.nextMeal?.activeHeadcount ?? 0), 0)
  const pausedCount = messes.reduce((total, mess) => total + (mess.nextMeal?.pausedHeadcount ?? 0), 0)

  async function handleActivatePayment(payment: OwnerPendingPayment) {
    if (pendingKey || !payment.planId) return
    setPendingKey(payment.id)
    setFeedback(null)
    try {
      const result = await activateSubscription(payment.id, payment.studentId, payment.planId)
      if (result.success) {
        setFeedback({ key: payment.id, message: 'Payment confirmed. Subscription activated successfully.', error: false })
        router.refresh()
      } else {
        setFeedback({ key: payment.id, message: result.message, error: true })
      }
    } catch {
      setFeedback({ key: payment.id, message: 'Payment verification could not be saved. Refresh and try again.', error: true })
    } finally {
      setPendingKey(null)
    }
  }

  async function handleMarkNotServed(student: OwnerMealStudent) {
    if (pendingKey) return
    const confirmed = window.confirm(
      'Mark this meal as not served for ' + student.studentName + '? It will be credited back to the student and this cannot be undone.'
    )
    if (!confirmed) return
    setPendingKey(student.key)
    setFeedback(null)
    const formData = new FormData()
    formData.set('subscription_id', student.subscriptionId)
    formData.set('meal_date', student.mealDate)
    formData.set('meal_type', student.mealType)
    formData.set('idempotency_key', crypto.randomUUID())

    try {
      const result = await markMealNotServedForDashboard(formData)
      if (result.success) {
        setFeedback({ key: student.key, message: 'Marked as not served. The meal is credited back to the student.', error: false })
        router.refresh()
      } else {
        setFeedback({ key: student.key, message: result.message, error: true })
      }
    } catch {
      setFeedback({ key: student.key, message: 'The not-served status could not be saved. Refresh and try again.', error: true })
    } finally {
      setPendingKey(null)
    }
  }

  async function handleMarkServed(student: OwnerMealStudent) {
    if (pendingKey) return
    setPendingKey(student.key)
    setFeedback(null)
    const formData = new FormData()
    formData.set('subscription_id', student.subscriptionId)
    formData.set('meal_date', student.mealDate)
    formData.set('meal_type', student.mealType)
    formData.set('idempotency_key', crypto.randomUUID())

    try {
      const result = await markMealServedForDashboard(formData)
      if (result.success) {
        setFeedback({
          key: student.key,
          message: result.disputed
            ? 'Served status recorded. A dispute was automatically opened because this meal had been paused.'
            : 'Served status recorded successfully.',
          error: false,
        })
        router.refresh()
      } else {
        setFeedback({ key: student.key, message: result.message, error: true })
      }
    } catch {
      setFeedback({ key: student.key, message: 'The served status could not be saved. Refresh and try again.', error: true })
    } finally {
      setPendingKey(null)
    }
  }

  const paymentsSection = messes.length > 0 ? (
      <section id="payments" data-nav-section aria-labelledby="pending-payments-heading" className="mb-8">
        <div className="mb-5">
          <p className="text-xs font-bold text-primary">Manual UPI verification</p>
          <h2 id="pending-payments-heading" className="mt-1 text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Pending Payments</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-700">Review the student&apos;s payment request and activate access only after you verify the UPI transfer in your account.</p>
        </div>
        <OwnerPushOptIn />
        <div className="grid gap-4 xl:grid-cols-2">
          {messes.map((mess) => (
            <Card key={mess.id} className="overflow-hidden border-warmborder bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="truncate text-base font-bold text-ink-950">{mess.name}</h3>
                <Badge variant="muted">{mess.pendingPayments.length} pending</Badge>
              </div>
              {mess.pendingPayments.length > 0 ? (
                <div className="mt-4 divide-y divide-warmborder rounded-xl border border-warmborder">
                  <AnimatePresence initial={false}>
                  {mess.pendingPayments.map((payment) => {
                    const isActivating = pendingKey === payment.id
                    const priceLabel = payment.priceMinor === null
                      ? 'Price unavailable'
                      : (payment.currencyCode === 'INR' || !payment.currencyCode
                        ? '₹' + (payment.priceMinor / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })
                        : payment.currencyCode + ' ' + (payment.priceMinor / 100).toFixed(2))
                    return (
                      <motion.div key={payment.id} exit={listItemExit.exit} transition={listItemExit.transition} className="overflow-hidden">
                      <div className="flex flex-col gap-3 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink-900">{payment.studentName}</p>
                            <p className="mt-0.5 text-xs text-ink-500">{payment.planName} · {priceLabel}</p>
                            <p className="mt-1 text-xs text-ink-500">Requested {new Date(payment.requestedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })} IST</p>
                          </div>
                          <Badge variant="muted">Awaiting verification</Badge>
                        </div>
                        {feedback?.key === payment.id ? <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'text-xs text-rose-700' : 'text-xs text-leaf-700'}>{feedback.message}</p> : null}
                        <Button type="button" className="min-h-11 w-full" disabled={Boolean(pendingKey) || !payment.planId} onClick={() => void handleActivatePayment(payment)}>
                          {isActivating ? 'Activating…' : 'Confirm Payment & Activate'}
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <RejectPaymentDialog subscriptionId={payment.id} studentName={payment.studentName} disabled={Boolean(pendingKey)} />
                        {!payment.planId ? <p className="text-xs text-rose-700">This request has no linked plan ID and cannot be activated automatically.</p> : null}
                      </div>
                      </motion.div>
                    )
                  })}
                  </AnimatePresence>
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-warmborder bg-canvas px-4 py-5 text-center text-sm text-ink-500">No pending payment requests for this mess.</p>
              )}
            </Card>
          ))}
        </div>
      </section>
  ) : null

  return (
    <MotionConfig reducedMotion="user">
    <motion.main
      className="min-h-screen bg-background text-ink-900"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
    >
      <header className="sticky top-0 z-30 border-b border-warmborder bg-canvas/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/owner-dashboard" className="flex min-w-0 items-center gap-3 no-underline">
            <LogoMark size={40} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-tight text-ink-900">HostelMess</span>
              <span className="block text-xs font-medium text-ink-500">Owner operations</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <InstallAppButton />
            <ProfileMenu name={ownerName} role="owner" profileHref="/owner-dashboard/profile" />
          </div>
        </div>
      </header>

      <div className="has-bottom-nav mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        <section className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Mess owner workspace
            </div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-[-0.03em] text-ink-950 sm:text-4xl lg:text-5xl">
              {firstName ? 'Welcome back, ' + firstName + '.' : 'Service operations.'}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-ink-700 sm:text-base">
              Track the next service, see paused meals at a glance, and verify each student&apos;s meal without changing ledger history.
            </p>
          </div>
          <Badge variant="success" className="w-fit px-3 py-2">Verified owner account</Badge>
        </section>

        {loadError ? <p role="alert" className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">Your mess operations could not be loaded. Refresh the page to try again.</p> : null}

        <Link
          href="/owner-dashboard/claim"
          className="mb-6 flex min-h-11 items-center gap-3 rounded-2xl border border-warmborder bg-white px-4 py-3 text-sm text-ink-900 no-underline shadow-sm transition-colors hover:bg-canvas sm:px-5"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Is your mess already listed?</span>
            <span className="block text-xs text-ink-500">Many messes were added from public sources. Claim yours to manage it here.</span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-leaf-700">Claim it</span>
        </Link>

        {pendingTotal > 0 ? (
          <a
            href="#payments"
            role="status"
            className="mb-6 flex items-center gap-3 rounded-2xl border border-turmeric-200 bg-turmeric-50 px-4 py-4 text-ink-900 no-underline shadow-sm transition-colors hover:bg-turmeric-100 sm:px-5"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-turmeric-200 text-turmeric-800">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">
                {pendingTotal} {pendingTotal === 1 ? 'student is' : 'students are'} waiting for you to confirm payment
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-ink-700">
                Check your UPI account, then confirm so their meals can start.
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        ) : null}

        {messes.length > 0 ? (
          <section aria-label="Live operations summary" className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card className="border-0 bg-ink-900 p-4 text-white motion-preset-fade motion-duration-200 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white/70"><Users className="h-4 w-4 text-brand-400" aria-hidden="true" /> Live headcount</div>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums tracking-tight">{liveHeadcount}</p>
              <p className="mt-1 text-xs text-white/70">Scheduled students, excluding pauses</p>
            </Card>
            <Card className="p-4 sm:p-5 motion-preset-fade motion-duration-200">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-500"><AlertTriangle className="h-4 w-4 text-turmeric-700" aria-hidden="true" /> Paused meals</div>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums tracking-tight text-ink-950">{pausedCount}</p>
              <p className="mt-1 text-xs text-ink-500">Not included in active headcount</p>
            </Card>
            <Card className="col-span-2 p-4 sm:col-span-1 sm:p-5 motion-preset-fade motion-duration-200">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-500"><UtensilsCrossed className="h-4 w-4 text-primary" aria-hidden="true" /> Your messes</div>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums tracking-tight text-ink-950">{messes.length}</p>
              <p className="mt-1 text-xs text-ink-500">Owner-managed listings</p>
            </Card>
          </section>
        ) : null}

        {pendingTotal > 0 ? paymentsSection : null}

        {setups.length > 0 ? (
          <section id="setup" data-nav-section aria-labelledby="mess-setup-heading" className="mb-8">
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Go live</p>
              <h2 id="mess-setup-heading" className="mt-1 text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Mess setup</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-700">Add your address, plans and meal times. There is no approval wait: your mess goes live by itself as soon as the checklist is complete, and ratings from real students keep the listing trustworthy.</p>
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              {setups.map((setup) => <MessSetupPanel key={setup.messId} setup={setup} />)}
            </div>
          </section>
        ) : null}

        {media.length > 0 ? (
          <section id="menu" data-nav-section aria-labelledby="mess-menu-heading" className="mb-8">
            <div className="mb-5">
              <p className="text-xs font-bold text-primary">Show students</p>
              <h2 id="mess-menu-heading" className="mt-1 text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Pictures and menu</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-700">Add a cover picture, kitchen photos, your weekly menu and a picture for each dish. All of it is optional: a dish without a picture simply shows its name.</p>
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              {media.map((entry) => <MessMediaPanel key={entry.messId} media={entry} />)}
            </div>
          </section>
        ) : null}

        {messes.length > 0 ? (
          <section aria-labelledby="location-setup-heading" className="mb-8">
            <div className="mb-5">
              <p className="text-xs font-bold text-primary">Local discovery</p>
              <h2 id="location-setup-heading" className="mt-1 text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Mess location</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-700">Save your exact coordinates so students nearby can find your approved mess.</p>
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              {messes.map((mess) => (
                <MessLocationSettingsForm
                  key={mess.id}
                  messId={mess.id}
                  messName={mess.name}
                  latitude={mess.latitude}
                  longitude={mess.longitude}
                />
              ))}
            </div>
          </section>
        ) : null}

        {messes.length > 0 ? (
          <section aria-labelledby="payment-setup-heading" className="mb-8">
            <div className="mb-5">
              <p className="text-xs font-bold text-primary">Get paid directly</p>
              <h2 id="payment-setup-heading" className="mt-1 text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Payment details</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-700">Add your UPI ID, contact number, and QR code so students can pay your mess directly.</p>
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              {messes.map((mess) => (
                <MessPaymentSettingsForm
                  key={mess.id}
                  messId={mess.id}
                  messName={mess.name}
                  ownerId={ownerId}
                  upiId={mess.upiId}
                  phoneNumber={mess.phoneNumber}
                  qrCodeUrl={mess.qrCodeUrl}
                />
              ))}
            </div>
          </section>
        ) : null}

        {pendingTotal === 0 ? paymentsSection : null}

        {messes.length === 0 ? (
          <Card className="flex flex-col items-center px-6 py-14 text-center motion-preset-fade motion-duration-200">
            <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-leaf-50 text-primary"><Utensils className="h-6 w-6" aria-hidden="true" /></div>
            <h2 className="text-lg font-bold text-ink-900">No mess listing connected yet</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-ink-700">Once a mess listing is registered to your verified owner account, live headcount and meal verification will appear here.</p>
          </Card>
        ) : (
          <section id="service" data-nav-section aria-labelledby="mess-operations-heading">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div><p className="text-xs font-bold text-primary">Live verification</p><h2 id="mess-operations-heading" className="mt-1 text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Your mess operations</h2></div>
              <span className="hidden items-center gap-1.5 text-xs font-medium text-ink-500 sm:inline-flex"><Clock3 className="h-4 w-4" aria-hidden="true" /> Times shown in IST</span>
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              {messes.map((mess, messIndex) => (
                <motion.div
                  key={mess.id}
                  className="h-full"
                  layout={shouldReduceMotion ? false : 'position'}
                  transition={{ layout: { duration: 0.18, ease: [0.23, 1, 0.32, 1] } }}
                >
                <Card className={'h-full overflow-hidden border-warmborder bg-white motion-preset-fade motion-duration-300 ' + staggerClass(messIndex)}>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-warmborder px-5 py-4 sm:px-6">
                    <div className="min-w-0"><h3 className="truncate text-lg font-bold tracking-tight text-ink-950">{mess.name}</h3>{mess.address ? <p className="mt-1 text-xs text-ink-500">{mess.address}</p> : null}</div>
                    <Badge variant={mess.status === 'approved' ? 'success' : mess.status === 'pending' ? 'outline' : 'danger'}>{LISTING_STATE_COPY[getListingState(mess.status, [])].badge}</Badge>
                  </div>
                  {mess.loadError ? (
                    <p role="alert" className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">Live meal data could not be loaded for this mess.</p>
                  ) : mess.nextMeal ? (
                    <div className="p-5 sm:p-6">
                      <div className="relative overflow-hidden rounded-3xl bg-ink-900 p-5 text-white">
                        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-brand-600/25 blur-3xl" />
                        <div className="relative flex flex-wrap items-end justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-400">Next service</p>
                            <p className="mt-1 font-display text-2xl font-extrabold">{mess.nextMeal.mealLabel}</p>
                            <p className="mt-1 text-sm text-white/70">{mess.nextMeal.dateLabel} · {mess.nextMeal.timeLabel} IST</p>
                          </div>
                          <div className="rounded-2xl bg-white/10 px-4 py-3 text-right">
                            <p className="text-xs font-bold text-white/70">Active headcount</p>
                            <p className="font-display text-3xl font-extrabold tabular-nums">{mess.nextMeal.activeHeadcount}</p>
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-2">
                        <div className="rounded-2xl border border-warmborder bg-canvas px-3 py-2.5"><p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Scheduled</p><p className="mt-1 text-lg font-bold tabular-nums text-ink-900">{mess.nextMeal.scheduledCount}</p></div>
                        <div className="rounded-2xl border border-turmeric-200 bg-turmeric-50 px-3 py-2.5"><p className="text-xs font-semibold uppercase tracking-wide text-turmeric-700">Paused</p><p className="mt-1 text-lg font-bold tabular-nums text-turmeric-800">{mess.nextMeal.pausedHeadcount}</p></div>
                        <div className="rounded-2xl border border-warmborder bg-canvas px-3 py-2.5"><p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Active plans</p><p className="mt-1 text-lg font-bold tabular-nums text-ink-900">{mess.activeSubscriptions}</p></div>
                      </div>

                      {mess.nextMeal.scheduleGenerated ? (
                        <div className="mt-5">
                          <div className="mb-3 flex items-center justify-between gap-3"><h4 className="text-sm font-bold text-ink-700">Student verification</h4><span className="text-xs text-ink-500">{mess.nextMeal.scheduledCount} scheduled slots</span></div>
                          <div className="divide-y divide-warmborder rounded-xl border border-warmborder">
                            {mess.nextMeal.students.map((student) => {
                              const isPending = pendingKey === student.key
                              return (
                                <motion.div key={student.key} layout={shouldReduceMotion ? false : "position"} transition={{ layout: { duration: 0.16, ease: [0.23, 1, 0.32, 1] } }} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-ink-900">{student.studentName}</p>
                                    <p className="mt-0.5 truncate text-xs text-ink-500">{student.planName}</p>
                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                      <OwnerStatusChip status={student.status} />
                                      {student.status === 'paused' ? <span className="text-xs font-medium text-turmeric-700">Marking served will open a dispute</span> : null}
                                    </div>
                                    {feedback?.key === student.key ? <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'mt-2 text-xs text-rose-700' : 'mt-2 text-xs text-leaf-700'}>{feedback.message}</p> : null}
                                  </div>
                                  {student.status === 'scheduled' || student.status === 'paused' ? (
                                    <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
                                      {student.status === 'scheduled' ? (
                                        <Button type="button" size="sm" variant="outline" className="min-h-11 w-full sm:w-auto" disabled={Boolean(pendingKey)} onClick={() => void handleMarkNotServed(student)}>
                                          {isPending ? 'Saving…' : 'Not served'}
                                        </Button>
                                      ) : null}
                                      <Button type="button" size="sm" className="min-h-11 w-full sm:w-auto" variant={student.status === 'paused' ? 'destructive' : 'default'} disabled={Boolean(pendingKey)} onClick={() => void handleMarkServed(student)}>
                                        {isPending ? 'Saving…' : student.status === 'paused' ? 'Mark served · open dispute' : 'Mark served'}
                                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                      </Button>
                                    </div>
                                  ) : student.status === 'not_served' ? <span className="text-xs font-semibold text-ink-700">Credited back to student</span> : student.status === 'served' ? (
                                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-leaf-700"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Verified</span>
                                  ) : student.status === 'credited' ? <span className="text-xs font-semibold text-leaf-700">Meal credited to student</span> : student.status === 'disputed' ? <span className="text-xs font-semibold text-rose-700">Review required</span> : null}
                                </motion.div>
                              )
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-5 rounded-xl border border-dashed border-stone-300 bg-canvas px-4 py-5 text-center">
                          <UtensilsCrossed className="mx-auto h-5 w-5 text-ink-500" aria-hidden="true" />
                          <p className="mt-2 text-sm font-semibold text-ink-700">No meal slots generated yet</p>
                          <p className="mt-1 text-xs leading-5 text-ink-500">{mess.activeSubscriptions > 0 ? 'Active subscriptions exist, but no scheduled ledger rows were found for this service. Slots are created when a subscription is activated and topped up daily at midnight IST.' : 'There are no active student subscriptions for this mess yet.'}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="px-5 py-8 text-center sm:px-6">
                      <Clock3 className="mx-auto h-6 w-6 text-ink-500" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold text-ink-700">{mess.mealTimeMissing ? 'Meal service times need configuration' : 'No upcoming meal configured'}</p>
                      <p className="mt-1 text-xs leading-5 text-ink-500">{mess.mealTimeMissing ? 'Add a service start time to at least one available meal so the dashboard can identify the next service accurately.' : 'No available meal setting was found in the next seven days.'}</p>
                    </div>
                  )}
                </Card>
                </motion.div>
              ))}
            </div>
          </section>
        )}
      </div>
    </motion.main>
    {navItems.length > 1 ? <MobileBottomNav items={navItems} label="Owner sections" /> : null}
    </MotionConfig>
  )
}
