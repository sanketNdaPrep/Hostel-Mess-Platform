import { EditDetailsForm } from '@/components/account/edit-details-form'
import { detailsCompleteness, type ProfileDetails } from '@/lib/profile/details'

/** "Your details": the edit form plus a small completeness hint. Private to the student. */
export function DetailsSection({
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
  return (
    <section id="details" aria-labelledby="details-heading" className="grid scroll-mt-4 gap-3">
      <div>
        <h2 id="details-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Your details</h2>
        <p className="mt-1 text-sm text-ink-500">
          {loadError
            ? 'We could not load your saved details just now. You can still fill them in and save.'
            : filled + ' of ' + total + ' optional details added. They help you get the right mess suggestions and stay private to you.'}
        </p>
      </div>
      <EditDetailsForm
        fullName={fullName ?? ''}
        email={email}
        details={details}
        showFoodPreference
        labels={{
          place: 'Hostel or college',
          placeHint: 'Where you stay or study, for example Block C Hostel, BIT Mesra.',
          bio: 'About me',
          bioPlaceholder: 'A line or two about yourself (optional)',
        }}
      />
    </section>
  )
}
