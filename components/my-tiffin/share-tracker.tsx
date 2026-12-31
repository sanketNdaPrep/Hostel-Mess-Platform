'use client'

import { useState } from 'react'
import { Check, Copy, MessageCircle } from 'lucide-react'
import { buttonVariants, Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

/**
 * Share the tracker's summary. The text is built on the server (numbers and away dates, no reasons or
 * price). WhatsApp opens with the message ready; "Copy" puts the same text on the clipboard.
 */
export function ShareTracker({ text, whatsappUrl }: { text: string; whatsappUrl: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <section aria-labelledby="share-heading" className="space-y-3">
      <h2 id="share-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Share a summary</h2>
      <p className="text-sm leading-6 text-ink-700">
        Send your end date and meals left to a parent, a roommate or the mess. It shows the dates you are away but never the reasons or what you paid.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants(), 'no-underline')}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Share on WhatsApp
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <Button variant="outline" onClick={copy}>
          {state === 'copied' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {state === 'copied' ? 'Copied' : 'Copy summary'}
        </Button>
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-ink-700">
        {state === 'copied' ? 'Summary copied. Paste it anywhere.' : state === 'failed' ? 'Your browser did not allow copying. Select the text below and copy it yourself.' : ''}
      </p>
      <details className="rounded-2xl border border-warmborder bg-white px-4 py-3">
        <summary className="min-h-11 cursor-pointer list-none py-2 text-sm font-semibold text-ink-950">Preview the message</summary>
        <pre className="mt-1 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-ink-700">{text}</pre>
      </details>
    </section>
  )
}
