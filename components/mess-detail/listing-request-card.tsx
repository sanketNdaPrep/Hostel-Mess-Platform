import Link from 'next/link'
import { Building2, Flag } from 'lucide-react'
import { ListingRequestDialog } from '@/components/listings/listing-request-dialog'

/** Shown on imported listings only: the real owner can claim it, anyone can ask to have it removed. */
export function ListingRequestCard({ messId, messName, hasPendingRemoval }: { messId: string; messName: string; hasPendingRemoval: boolean }) {
  return (
    <section aria-labelledby="listing-owner-heading" className="rounded-xl border border-stone-200 bg-white p-4 sm:p-5">
      <h2 id="listing-owner-heading" className="flex items-center gap-2 text-base font-bold text-ink-900">
        <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
        Is this your business?
      </h2>
      <p className="mt-2 text-sm leading-6 text-ink-700">
        If you run this mess, claim the listing to add your plans, menu and payment details. A claim needs a mess owner account.{' '}
        <Link href="/apply-owner" className="inline-flex min-h-11 items-center font-semibold text-leaf-700 underline underline-offset-2">Become a mess owner</Link>
        , then claim it from your owner dashboard.
      </p>
      <div className="mt-3 border-t border-stone-100 pt-3">
        <p className="text-sm leading-6 text-ink-700">Closed, wrong details, or you do not want it listed?</p>
        <div className="mt-2">
          {hasPendingRemoval ? (
            <p role="status" className="rounded-lg bg-stone-50 px-3 py-2 text-sm text-ink-700">You already asked to remove this listing. The admin will review it soon.</p>
          ) : (
            <ListingRequestDialog
              messId={messId}
              messName={messName}
              kind="removal"
              triggerLabel="Ask to remove this listing"
              triggerIcon={<Flag className="h-4 w-4" aria-hidden="true" />}
            />
          )}
        </div>
      </div>
    </section>
  )
}
