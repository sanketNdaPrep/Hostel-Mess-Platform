'use client'

import Image from 'next/image'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Phone, QrCode, ShieldCheck } from 'lucide-react'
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
        <DialogHeader className="pr-8">
          <div className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </div>
          <DialogTitle>Complete your subscription</DialogTitle>
          <DialogDescription>
            Review your plan, then scan to pay via UPI. Your subscription stays pending until the mess confirms your payment.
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

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="mb-3 text-center text-sm font-semibold text-slate-800">Scan to pay via UPI</p>
          {mess.qrCodeUrl ? (
            <div className="mx-auto flex w-full max-w-[260px] justify-center rounded-xl border border-slate-100 bg-white p-2">
              <Image
                src={mess.qrCodeUrl}
                alt={mess.name + ' UPI payment QR code'}
                width={244}
                height={244}
                unoptimized
                className="h-auto max-h-60 w-full object-contain"
              />
            </div>
          ) : (
            <div className="mx-auto flex min-h-32 max-w-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
              <QrCode className="mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="text-xs text-slate-500">QR code not uploaded by this mess yet.</p>
            </div>
          )}
          {mess.upiId ? (
            <div className="mt-3 text-center">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">UPI ID</p>
              <p className="mt-1 select-all text-sm font-semibold text-slate-900">{mess.upiId}</p>
            </div>
          ) : null}
          {!paymentReady ? (
            <p role="alert" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs leading-5 text-amber-800">
              This mess has not added UPI payment details yet. Please contact the owner before proceeding.
            </p>
          ) : null}
        </div>

        {actionResult?.success ? (
          <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-800">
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
