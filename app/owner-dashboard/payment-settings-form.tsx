'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { ImagePlus, LoaderCircle, QrCode, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { createClient } from '@/utils/supabase/client'
import { saveMessPaymentDetails } from '@/app/owner-dashboard/payment-actions'

type PaymentFormValues = {
  upiId: string
  phoneNumber: string
  qrCode: FileList
}

type MessPaymentSettingsFormProps = {
  messId: string
  messName: string
  ownerId: string
  upiId: string | null
  phoneNumber: string | null
  qrCodeUrl: string | null
}

const MAX_FILE_SIZE = 2 * 1024 * 1024
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export function MessPaymentSettingsForm({
  messId,
  messName,
  ownerId,
  upiId,
  phoneNumber,
  qrCodeUrl,
}: MessPaymentSettingsFormProps) {
  const router = useRouter()
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    defaultValues: { upiId: upiId ?? '', phoneNumber: phoneNumber ?? '' },
  })

  async function onSubmit(values: PaymentFormValues) {
    setIsSaving(true)
    setFeedback(null)

    try {
      let nextQrCodeUrl = qrCodeUrl
      const file = values.qrCode?.[0]

      if (file) {
        if (!ALLOWED_TYPES.includes(file.type)) {
          setFeedback({ message: 'Choose a PNG, JPG, or WebP image.', error: true })
          return
        }
        if (file.size > MAX_FILE_SIZE) {
          setFeedback({ message: 'The QR image must be 2 MB or smaller.', error: true })
          return
        }

        const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
        const objectPath = ownerId + '/' + messId + '/' + crypto.randomUUID() + '.' + extension
        const supabase = createClient()
        const { error: uploadError } = await supabase.storage
          .from('mess-payment-qr')
          .upload(objectPath, file, {
            cacheControl: '3600',
            contentType: file.type,
            upsert: false,
          })

        if (uploadError) {
          setFeedback({ message: 'QR image upload failed. Check your connection and try again.', error: true })
          return
        }

        nextQrCodeUrl = supabase.storage.from('mess-payment-qr').getPublicUrl(objectPath).data.publicUrl
      }

      if (!nextQrCodeUrl) {
        setFeedback({ message: 'Upload your payment QR image before saving.', error: true })
        return
      }

      const formData = new FormData()
      formData.set('mess_id', messId)
      formData.set('upi_id', values.upiId.trim())
      formData.set('phone_number', values.phoneNumber.trim())
      formData.set('qr_code_url', nextQrCodeUrl)

      const result = await saveMessPaymentDetails(formData)
      setFeedback({ message: result.message, error: !result.success })
      if (result.success) router.refresh()
    } catch {
      setFeedback({ message: 'Payment details could not be saved. Please try again.', error: true })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card className="h-full border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <QrCode className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-bold tracking-tight text-slate-950">Payment setup</h3>
          <p className="mt-1 truncate text-xs text-slate-500">{messName}</p>
        </div>
      </div>

      <form className="space-y-4" noValidate onSubmit={handleSubmit(onSubmit)}>
        <div>
          <label htmlFor={'upi-' + messId} className="mb-1.5 block text-sm font-semibold text-slate-700">UPI ID</label>
          <Input
            id={'upi-' + messId}
            placeholder="yourname@bank"
            autoComplete="off"
            aria-invalid={Boolean(errors.upiId)}
            {...register('upiId', {
              required: 'UPI ID is required.',
              maxLength: { value: 255, message: 'UPI ID is too long.' },
              pattern: { value: /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/, message: 'Enter a valid UPI ID.' },
            })}
          />
          {errors.upiId ? <p className="mt-1.5 text-xs text-rose-700">{errors.upiId.message}</p> : null}
        </div>

        <div>
          <label htmlFor={'phone-' + messId} className="mb-1.5 block text-sm font-semibold text-slate-700">Payment contact number</label>
          <Input
            id={'phone-' + messId}
            type="tel"
            placeholder="+91 98765 43210"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phoneNumber)}
            {...register('phoneNumber', {
              required: 'Contact number is required.',
              minLength: { value: 10, message: 'Enter a valid phone number.' },
              maxLength: { value: 20, message: 'Phone number is too long.' },
              pattern: { value: /^\+?[0-9][0-9\s()-]{8,18}$/, message: 'Enter a valid phone number.' },
            })}
          />
          {errors.phoneNumber ? <p className="mt-1.5 text-xs text-rose-700">{errors.phoneNumber.message}</p> : null}
        </div>

        <div>
          <label htmlFor={'qr-' + messId} className="mb-1.5 block text-sm font-semibold text-slate-700">UPI QR code image</label>
          <Input
            id={'qr-' + messId}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-invalid={Boolean(errors.qrCode)}
            {...register('qrCode', {
              validate: (files) => {
                const file = files?.[0]
                if (!file) return qrCodeUrl ? true : 'Upload your UPI QR image.'
                if (!ALLOWED_TYPES.includes(file.type)) return 'Choose a PNG, JPG, or WebP image.'
                if (file.size > MAX_FILE_SIZE) return 'The QR image must be 2 MB or smaller.'
                return true
              },
            })}
          />
          <p className="mt-1.5 text-xs text-slate-500">PNG, JPG, or WebP · up to 2 MB. The QR image is visible to students.</p>
          {errors.qrCode ? <p className="mt-1.5 text-xs text-rose-700">{errors.qrCode.message}</p> : null}
          {qrCodeUrl ? (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              {/* Unoptimized on purpose: a QR code must stay pixel-exact. */}
              <Image
                src={qrCodeUrl}
                alt={'Current payment QR code for ' + messName}
                width={64}
                height={64}
                unoptimized
                className="h-16 w-16 rounded-md border border-slate-200 bg-white object-contain"
              />
              <span className="text-xs font-medium text-slate-600">Current QR code saved</span>
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs text-slate-500">
              <ImagePlus className="h-4 w-4" aria-hidden="true" /> No QR image uploaded yet
            </div>
          )}
        </div>

        {feedback ? (
          <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700' : 'rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700'}>
            {feedback.message}
          </p>
        ) : null}

        <Button type="submit" className="min-h-11 w-full" disabled={isSaving}>
          {isSaving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
          {isSaving ? 'Saving payment details…' : 'Save payment details'}
        </Button>
      </form>
    </Card>
  )
}
