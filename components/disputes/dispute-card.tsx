import { CircleCheck, Clock, Flag } from 'lucide-react'
import { formatDate } from '@/lib/discovery/format'
import type { StudentDispute } from '@/lib/disputes/fetch'
import { buildDisputeSteps, disputeOriginText, disputeOutcomeText, type TimelineStep } from '@/lib/disputes/timeline'
import { disputeStatusLabel, formatIstDate, mealTypesLabel, type StatusTone } from '@/lib/profile/student-profile'
import { StatusChip } from '@/components/student-profile/status-chip'
import { cn } from '@/utils/cn'

const OUTCOME_TONE: Record<StatusTone, string> = {
  good: 'border-leaf-200 bg-leaf-50 text-leaf-800',
  wait: 'border-turmeric-200 bg-turmeric-50 text-turmeric-800',
  bad: 'border-rose-200 bg-rose-50 text-rose-800',
  neutral: 'border-warmborder bg-canvas text-ink-700',
}

function StepList({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Progress">
      {steps.map((step) => (
        <li key={step.key} className="min-w-0" aria-current={step.state === 'current' ? 'step' : undefined}>
          <div
            className={cn(
              'h-1.5 rounded-full',
              step.state === 'done' ? 'bg-leaf-700' : step.state === 'current' ? 'bg-turmeric-700' : 'bg-warmborder',
            )}
          />
          <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-ink-900">
            {step.state === 'done' ? (
              <CircleCheck className="h-3.5 w-3.5 shrink-0 text-leaf-700" aria-hidden="true" />
            ) : step.state === 'current' ? (
              <Clock className="h-3.5 w-3.5 shrink-0 text-turmeric-700" aria-hidden="true" />
            ) : null}
            <span className="truncate">{step.label}</span>
          </p>
          <p className="text-xs text-ink-500">
            {step.at ? formatIstDate(step.at) : step.state === 'current' ? 'In progress' : step.state === 'upcoming' ? 'Not yet' : ''}
          </p>
        </li>
      ))}
    </ol>
  )
}

/** One dispute in plain words: which meal, what was said, where it stands and what was decided. Read-only. */
export function DisputeCard({ dispute }: { dispute: StudentDispute }) {
  const mealName = dispute.mealType ? mealTypesLabel([dispute.mealType]) || 'Meal' : 'Meal'
  const outcome = disputeOutcomeText(dispute.outcome)
  const steps = buildDisputeSteps({ status: dispute.status, createdAt: dispute.createdAt, resolvedAt: dispute.resolvedAt })
  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-warmborder bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-ink-950">
            {mealName}
            {dispute.mealDate ? ' · ' + formatDate(dispute.mealDate) : ''}
          </h2>
          {dispute.messName ? <p className="text-sm text-ink-700">{dispute.messName}</p> : null}
        </div>
        <StatusChip status={disputeStatusLabel(dispute.status)} />
      </div>

      <p className="flex items-start gap-2 text-sm text-ink-700">
        <Flag className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
        {disputeOriginText(dispute.origin)}
      </p>
      <blockquote className="border-l-2 border-warmborder pl-3 text-sm leading-6 text-ink-700">{dispute.reason}</blockquote>

      <StepList steps={steps} />

      <div className={cn('rounded-2xl border px-3.5 py-3', OUTCOME_TONE[outcome.tone])}>
        <p className="text-sm font-bold">{outcome.title}</p>
        <p className="mt-0.5 text-sm">{outcome.detail}</p>
      </div>
    </li>
  )
}
