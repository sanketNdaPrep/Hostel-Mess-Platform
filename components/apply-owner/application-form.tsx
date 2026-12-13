'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { ArrowLeft, CheckCircle2, Store } from 'lucide-react'
import { submitOwnerApplication } from '@/app/apply-owner/actions'
import type { OwnerApplicationInput } from '@/app/apply-owner/schema'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export function OwnerApplicationForm() {
  const [isPending, startTransition] = useTransition()
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OwnerApplicationInput>({
    defaultValues: { mess_name: '', phone_number: '', upi_id: '' },
  })

  const onSubmit = handleSubmit((values) => {
    setResult(null)
    startTransition(async () => {
      const response = await submitOwnerApplication(values)
      setResult(response)
    })
  })

  if (result?.success) {
    return (
      <Card className="mx-auto w-full max-w-xl border-emerald-200 shadow-lg shadow-emerald-950/5">
        <CardContent className="flex flex-col items-center px-6 py-10 text-center sm:px-10">
          <span className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Application received</p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">Thanks for applying.</h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">{result.message}</p>
          <Link href="/student-dashboard" className="mt-7 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90">
            Return to dashboard
          </Link>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="mx-auto w-full max-w-xl overflow-hidden border-slate-200 shadow-xl shadow-slate-900/5">
      <CardHeader className="border-b border-slate-100 bg-slate-50/80 px-6 py-6 sm:px-8">
        <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
          <Store className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Mess owner onboarding</p>
        <CardTitle className="mt-2 text-2xl tracking-tight text-slate-950">List your mess on the platform</CardTitle>
        <CardDescription className="mt-2 max-w-lg text-sm leading-6">
          Share your basic business and payment details. An administrator will review your application before owner access is enabled.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6 py-6 sm:px-8 sm:py-8">
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="mess_name" className="text-sm font-semibold text-slate-800">Mess name</label>
            <Input
              id="mess_name"
              autoComplete="organization"
              placeholder="e.g. Sunrise Hostel Mess"
              aria-invalid={Boolean(errors.mess_name)}
              {...register('mess_name', { required: 'Mess name is required.', minLength: { value: 2, message: 'Enter at least 2 characters.' }, maxLength: { value: 120, message: 'Mess name is too long.' } })}
            />
            {errors.mess_name ? <p role="alert" className="text-xs font-medium text-rose-700">{errors.mess_name.message}</p> : null}
          </div>

          <div className="space-y-2">
            <label htmlFor="phone_number" className="text-sm font-semibold text-slate-800">Contact phone number</label>
            <Input
              id="phone_number"
              type="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              aria-invalid={Boolean(errors.phone_number)}
              {...register('phone_number', { required: 'Phone number is required.', minLength: { value: 7, message: 'Enter a valid phone number.' }, maxLength: { value: 20, message: 'Phone number is too long.' }, pattern: { value: /^\+?[0-9\s()-]+$/, message: 'Use digits and standard phone symbols only.' } })}
            />
            {errors.phone_number ? <p role="alert" className="text-xs font-medium text-rose-700">{errors.phone_number.message}</p> : null}
          </div>

          <div className="space-y-2">
            <label htmlFor="upi_id" className="text-sm font-semibold text-slate-800">UPI ID</label>
            <Input
              id="upi_id"
              autoComplete="off"
              placeholder="yourname@bank"
              aria-invalid={Boolean(errors.upi_id)}
              {...register('upi_id', { required: 'UPI ID is required.', minLength: { value: 3, message: 'Enter your UPI ID.' }, maxLength: { value: 255, message: 'UPI ID is too long.' }, pattern: { value: /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/, message: 'Enter a valid UPI ID, such as name@bank.' } })}
            />
            {errors.upi_id ? <p role="alert" className="text-xs font-medium text-rose-700">{errors.upi_id.message}</p> : null}
            <p className="text-xs leading-5 text-slate-500">This is used to configure payments after your mess is approved.</p>
          </div>

          {result && !result.success ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{result.message}</p>
          ) : null}

          <Button type="submit" disabled={isPending} className="min-h-12 w-full">
            {isPending ? 'Submitting application…' : 'Submit for review'}
          </Button>
        </form>
        <div className="mt-6 border-t border-slate-100 pt-5">
          <Link href="/student-dashboard" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 no-underline transition-colors hover:text-emerald-800">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to student dashboard
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
