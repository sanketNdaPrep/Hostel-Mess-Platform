import { EditDetailsForm } from '@/components/account/edit-details-form'
import { detailsCompleteness, type ProfileDetails } from '@/lib/profile/details'

/** "Your details" for a mess owner: name and a few optional personal details, private to the owner. */
export function OwnerDetailsSection({
  fullName,
  email,
  details,
  loadError,
}: {
  fullName: string | null
  email: string | null
  details: ProfileDetails
  loadError: boolean
}) {
  const { filled, total } = detailsCompleteness(details)
  const ownerTotal = total - 1 // owners do not have a food preference box
  const ownerFilled = details.foodPreference ? filled - 1 : filled
  return (
    <section id="details" aria-labelledby="owner-details-heading" className="grid scroll-mt-4 gap-3">
      <div>
        <h2 id="owner-details-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Your details</h2>
        <p className="mt-1 text-sm text-ink-500">
          {loadError
            ? 'We could not load your saved details just now. You can still fill them in and save.'
            : ownerFilled + ' of ' + ownerTotal + ' optional details added. Only you can see them. Your mess phone, UPI ID and address are edited on the dashboard.'}
        </p>
      </div>
      <EditDetailsForm
        fullName={fullName ?? ''}
        email={email}
        details={details}
        showFoodPreference={false}
        labels={{
          place: 'Your kitchen or business name',
          placeHint: 'Optional. For example the name of your kitchen or the building you work from.',
          bio: 'About you',
          bioPlaceholder: 'A few words about you and how you run your mess (optional, only you can see this)',
        }}
      />
    </section>
  )
}
