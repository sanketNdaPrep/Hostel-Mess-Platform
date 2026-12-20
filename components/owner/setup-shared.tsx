'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'

// Small pieces shared by the owner setup forms (details, plans, meal times, pictures and menu).

export type ActionResult = { success: true; message: string } | { success: false; message: string }

export const selectClass =
  'flex h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20'

export function Feedback({ result }: { result: ActionResult | null }) {
  if (!result) return null
  return (
    <p
      role={result.success ? 'status' : 'alert'}
      className={result.success ? 'rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700' : 'rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700'}
    >
      {result.message}
    </p>
  )
}

export function useActionForm(action: (formData: FormData) => Promise<ActionResult>) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<ActionResult | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setSaving(true)
    setResult(null)
    try {
      const response = await action(new FormData(form))
      setResult(response)
      if (response.success) router.refresh()
    } catch {
      setResult({ success: false, message: 'Something went wrong. Please try again.' })
    } finally {
      setSaving(false)
    }
  }
  return { saving, result, submit }
}

export function Section({ title, hint, open, children }: { title: string; hint: string; open: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-xl border border-slate-200 bg-white">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="block text-sm font-bold text-slate-900">{title}</span>
          <span className="block text-xs text-slate-500">{hint}</span>
        </span>
        <Plus className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-45" aria-hidden="true" />
      </summary>
      <div className="border-t border-slate-100 px-4 py-4">{children}</div>
    </details>
  )
}

