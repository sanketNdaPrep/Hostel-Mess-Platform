"use client"

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { MapPin, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { saveMessCoordinates } from '@/app/owner-dashboard/actions'

type Props = {
  messId: string
  messName: string
  latitude: number | null
  longitude: number | null
}

export function MessLocationSettingsForm({ messId, messName, latitude, longitude }: Props) {
  const router = useRouter()
  const [lat, setLat] = useState(latitude === null ? '' : String(latitude))
  const [lng, setLng] = useState(longitude === null ? '' : String(longitude))
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setFeedback(null)
    const formData = new FormData()
    formData.set('mess_id', messId)
    formData.set('latitude', lat)
    formData.set('longitude', lng)
    try {
      const result = await saveMessCoordinates(formData)
      setFeedback({ message: result.message, error: !result.success })
      if (result.success) router.refresh()
    } catch {
      setFeedback({ message: 'Mess coordinates could not be saved. Please try again.', error: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="h-full border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-bold tracking-tight text-slate-950">Mess location</h3>
          <p className="mt-1 truncate text-xs text-slate-500">{messName}</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">Set the exact mess coordinates so students nearby can discover your listing.</p>
        </div>
      </div>
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={'latitude-' + messId} className="mb-1.5 block text-sm font-semibold text-slate-700">Latitude</label>
            <Input id={'latitude-' + messId} type="number" step="any" min="-90" max="90" required value={lat} onChange={(event) => setLat(event.target.value)} placeholder="e.g. 25.5941" />
          </div>
          <div>
            <label htmlFor={'longitude-' + messId} className="mb-1.5 block text-sm font-semibold text-slate-700">Longitude</label>
            <Input id={'longitude-' + messId} type="number" step="any" min="-180" max="180" required value={lng} onChange={(event) => setLng(event.target.value)} placeholder="e.g. 85.1376" />
          </div>
        </div>
        <p className="text-xs leading-5 text-slate-500">You can copy these coordinates from Google Maps by long-pressing or right-clicking your mess location.</p>
        {feedback ? <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700' : 'rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700'}>{feedback.message}</p> : null}
        <Button type="submit" className="min-h-11 w-full" disabled={saving}>
          <Save className="h-4 w-4" aria-hidden="true" />
          {saving ? 'Saving coordinates…' : 'Save mess location'}
        </Button>
      </form>
    </Card>
  )
}
