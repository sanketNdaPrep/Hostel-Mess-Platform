'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Star, MessageSquareText } from 'lucide-react'
import { submitMessReview } from '@/app/student-dashboard/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type ReviewableSubscription = {
  id: string
  messId: string
  messName: string
  planName: string
  startDate: string
  reviewedRating: number | null
}

function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export function CompletedSubscriptionReviews({ subscriptions }: { subscriptions: ReviewableSubscription[] }) {
  const router = useRouter()
  const [selected, setSelected] = useState<ReviewableSubscription | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function openReview(subscription: ReviewableSubscription) {
    setSelected(subscription)
    setRating(5)
    setComment('')
    setFeedback(null)
  }

  function submit() {
    if (!selected || isPending) return
    setFeedback(null)
    startTransition(async () => {
      const result = await submitMessReview({ messId: selected.messId, rating, comment })
      if (!result.success) {
        setFeedback(result.message)
        return
      }
      setSelected(null)
      router.refresh()
    })
  }

  if (subscriptions.length === 0) return null

  return (
    <section aria-labelledby="completed-reviews-heading" className="mb-10">
      <div className="mb-4">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary">
          <MessageSquareText className="h-4 w-4" aria-hidden="true" /> Your feedback
        </p>
        <h2 id="completed-reviews-heading" className="mt-2 text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">Rate your completed mess subscriptions</h2>
        <p className="mt-1 text-sm text-stone-500">Help other students choose a mess with an honest rating.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {subscriptions.map((subscription) => (
          <Card key={subscription.id} className="flex flex-col justify-between gap-4 border-stone-200/80 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="text-base font-bold text-stone-900">{subscription.messName}</p>
              <p className="mt-1 text-sm text-stone-600">{subscription.planName}</p>
              <p className="mt-1 text-xs text-stone-400">Started {formatDate(subscription.startDate)}</p>
            </div>
            {subscription.reviewedRating !== null ? (
              <div className="flex items-center justify-between gap-3">
                <Badge variant="success">Review submitted</Badge>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-stone-700"><Star className="h-4 w-4 fill-amber-400 text-turmeric-500" />{subscription.reviewedRating}.0</span>
              </div>
            ) : (
              <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => openReview(subscription)}>
                <Star className="h-4 w-4" /> Leave a review
              </Button>
            )}
          </Card>
        ))}
      </div>

      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open && !isPending) setSelected(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Review {selected?.messName ?? 'your mess'}</DialogTitle>
            <DialogDescription>Your experience helps students make informed decisions. Please keep feedback respectful and relevant.</DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <div>
              <p className="mb-3 text-sm font-semibold text-stone-800">Your rating</p>
              <div className="flex items-center gap-2" role="group" aria-label="Choose a rating from one to five stars">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button key={value} type="button" onClick={() => setRating(value)} aria-label={value + ' star' + (value === 1 ? '' : 's')} aria-pressed={rating === value} className="grid h-11 w-11 place-items-center rounded-lg border border-stone-200 transition-colors hover:bg-turmeric-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <Star className={value <= rating ? 'h-6 w-6 fill-amber-400 text-turmeric-500' : 'h-6 w-6 text-stone-300'} />
                  </button>
                ))}
                <span className="ml-1 text-sm font-semibold text-stone-600">{rating}/5</span>
              </div>
            </div>

            <div>
              <label htmlFor="mess-review-comment" className="mb-2 block text-sm font-semibold text-stone-800">Your review <span className="font-normal text-stone-400">(optional)</span></label>
              <textarea id="mess-review-comment" value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} rows={4} placeholder="How was the food, service, and overall experience?" className="w-full resize-y rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm leading-6 text-stone-800 outline-none placeholder:text-stone-400 focus-visible:ring-2 focus-visible:ring-primary" />
              <p className="mt-1 text-right text-xs text-stone-400">{comment.length}/1,000</p>
            </div>

            {feedback ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{feedback}</p> : null}
            <Button type="button" className="min-h-11 w-full" disabled={isPending} onClick={submit}>{isPending ? 'Submitting…' : 'Submit review'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
