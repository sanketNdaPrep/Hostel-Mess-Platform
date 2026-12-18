'use client'

import Image from 'next/image'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Check, Copy, ExternalLink, Phone, QrCode, ShieldCheck } from 'lucide-react'
import { createPendingSubscriptionForDashboard } from '@/app/student-dashboard/actions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatInr } from '@/lib/discovery/format'
import { buildUpiPaymentUrl } from '@/lib/payments/upi'
import type { DiscoveryMess } from '@/lib/discovery/types'

/**
 * Manual UPI checkout. The parent gives this a fresh `key` every time it opens, so the plan choice and
 * the previous result always start clean.
 */
export function MessCheckoutDialog({
  mess,
  open,
  onOpenChange,
}: {
  mess: DiscoveryMess
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [selectedPlanId, setSelectedPlanId] = useState(mess.plans[0]?.id ?? '')
  const [actionResult, setActionResult] = useState<
    | { success: true; subscriptionId: string }
    | { success: false; message: string }
    | null
  >(null)
  const [isPending, startTransition] = useTransition()
  const selectedPlan = mess.plans.find((plan) => plan.id === selectedPlanId) ?? mess.plans[0]
  const paymentReady = Boolean(mess.upiId?.trim() || mess.qrCodeUrl)
  const [copied, setCopied] = useState(false)
  const amountLabel = selectedPlan
    ? (selectedPlan.currencyCode === 'INR'
      ? formatInr(selectedPlan.priceMinor)
      : selectedPlan.currencyCode + ' ' + (selectedPlan.priceMinor / 100).toFixed(2))
    : ''
  // Opens the student's UPI app (GPay, PhonePe, Paytm...) with the amount and payee already filled in.
  const upiAppUrl = selectedPlan
    ? buildUpiPaymentUrl({
        upiId: mess.upiId,
        payeeName: mess.name,
        amountMinor: selectedPlan.priceMinor,
        currencyCode: selectedPlan.currencyCode,
        note: selectedPlan.name,
      })
    : null

  async function copyUpiId() {
    if (!mess.upiId) return
    try {
      await navigator.clipboard.writeText(mess.upiId)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard can be blocked; the id stays selectable on screen.
      setCopied(false)
    }
  }

  function submitPaymentConfirmation() {
    if (!selectedPlan || !paymentReady) return
    startTransition(async () => {
      const result = await createPendingSubscriptionForDashboard(selectedPlan.id)
      setActionResult(result)
      if (result.success) router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="pr-10">
          <div className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </div>
          <DialogTitle>Complete your subscription</DialogTitle>
          <DialogDescription>
            Pay the mess directly by UPI in three steps. Your subscription stays pending until the owner confirms the payment.
          </DialogDescription>
        </DialogHeader>

        {mess.plans.length > 1 ? (
          <div className="space-y-2">
            <label htmlFor={'plan-' + mess.id} className="text-sm font-semibold text-slate-700">
              Choose a plan
            </label>
            <select
              id={'plan-' + mess.id}
              value={selectedPlan?.id ?? ''}
              onChange={(event) => {
                setSelectedPlanId(event.target.value)
                setActionResult(null)
              }}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {mess.plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name} · {plan.currencyCode} {(plan.priceMinor / 100).toFixed(2)}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {selectedPlan ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{selectedPlan.name}</p>
              <p className="mt-1 text-xs text-slate-500">
                {selectedPlan.entitledMeals} meals · {selectedPlan.mealTypes.join(', ')}
              </p>
            </div>
            <p className="shrink-0 text-base font-bold text-slate-950 tabular-nums">
              {selectedPlan.currencyCode === 'INR'
                ? formatInr(selectedPlan.priceMinor)
                : selectedPlan.currencyCode + ' ' + (selectedPlan.priceMinor / 100).toFixed(2)}
            </p>
          </div>
        ) : null}

        <ol className="space-y-4">
          <li className="flex gap-3">
            <StepNumber n={1} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">Scan the QR code</p>
              <p className="mt-0.5 text-xs text-slate-500">Use any UPI app. On this phone? Skip to step 2.</p>
              {mess.qrCodeUrl ? (
                <div className="mx-auto mt-3 flex w-full max-w-[240px] justify-center rounded-xl border border-slate-100 bg-white p-2">
                  {/* Unoptimized on purpose: resizing or recompressing a QR code can make it unscannable. */}
                  <Image
                    src={mess.qrCodeUrl}
                    alt={mess.name + ' UPI payment QR code'}
                    width={224}
                    height={224}
                    unoptimized
                    className="h-auto max-h-56 w-full object-contain"
                  />
                </div>
              ) : (
                <div className="mx-auto mt-3 flex min-h-28 max-w-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
                  <QrCode className="mb-2 h-7 w-7 text-slate-400" aria-hidden="true" />
                  <p className="text-xs text-slate-500">No QR code uploaded. Use the UPI ID in step 2.</p>
                </div>
              )}
            </div>
          </li>

          <li className="flex gap-3">
            <StepNumber n={2} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">
                Pay exactly <span className="tabular-nums">{amountLabel}</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Pay the same amount so the owner can match your payment.</p>
              {mess.upiId ? (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-1.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">UPI ID</p>
                    <p className="select-all break-all text-sm font-semibold text-slate-900">{mess.upiId}</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" className="shrink-0 gap-1.5" onClick={() => void copyUpiId()}>
                    {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              ) : null}
              <span role="status" className="sr-only">{copied ? 'UPI ID copied' : ''}</span>
              {upiAppUrl ? (
                <a
                  href={upiAppUrl}
                  className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white no-underline transition-colors hover:bg-emerald-900 sm:hidden"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open my UPI app to pay
                </a>
              ) : null}
              {!paymentReady ? (
                <p role="alert" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs leading-5 text-amber-800">
                  This mess has not added UPI payment details yet. Please contact the owner before proceeding.
                </p>
              ) : null}
            </div>
          </li>

          <li className="flex gap-3">
            <StepNumber n={3} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">Then tap &ldquo;I have paid&rdquo;</p>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                Only tap it after the payment is done. The owner checks their account and then starts your plan. Nothing starts automatically.
              </p>
            </div>
          </li>
        </ol>

        {actionResult?.success ? (
          <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-800 motion-preset-pop motion-duration-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Payment request saved. Your subscription is pending owner confirmation; meal access has not started yet.</span>
          </div>
        ) : actionResult ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm text-rose-800">
            {actionResult.message}
          </p>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          {mess.phoneNumber ? (
            <a
              href={'tel:' + mess.phoneNumber.replace(/[^+\d]/g, '')}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 no-underline transition-colors hover:bg-slate-50"
            >
              <Phone className="h-4 w-4" aria-hidden="true" /> Call Owner
            </a>
          ) : null}
          <Button
            className="min-h-11 flex-1"
            onClick={submitPaymentConfirmation}
            disabled={!paymentReady || !selectedPlan || isPending || actionResult?.success === true}
          >
            {isPending ? 'Saving request…' : actionResult?.success ? 'Request submitted' : 'I have paid'}
          </Button>
        </div>
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Payment is confirmed by the mess owner, not automatically.
        </div>
      </DialogContent>
    </Dialog>
  )
}

function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-900"
    >
      {n}
    </span>
  )
}
