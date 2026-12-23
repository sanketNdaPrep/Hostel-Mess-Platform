'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import Link from 'next/link'
import { LogOut, UserRound, X } from 'lucide-react'
import { OwnerSignOutForm, StudentSignOutForm } from '@/components/auth/sign-out-form'
import { SubmitButton } from '@/components/ui/submit-button'
import { PROFILE_ROLE_LABEL, profileDisplayName, profileInitial, type ProfileRole } from '@/lib/profile/identity'

type ProfileMenuProps = {
  name: string | null
  role: ProfileRole
  /** Where "My profile" leads. Leave out to show only Sign out. */
  profileHref?: string
}

/**
 * Round profile button for the top-right corner of the student and owner pages.
 * It opens a small panel with the person's name and role and the Sign out button.
 * Built on the Radix Dialog already used elsewhere, so Esc and tapping outside close it,
 * focus stays inside while it is open, and it animates like the other dialogs.
 * The panel stays open while signing out so the spinner is visible.
 */
export function ProfileMenu({ name, role, profileHref }: ProfileMenuProps) {
  const displayName = profileDisplayName(name)
  const initial = profileInitial(name)
  const SignOutForm = role === 'owner' ? OwnerSignOutForm : StudentSignOutForm

  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger
        aria-label={'Open profile menu for ' + displayName}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-600 font-display text-base font-extrabold text-white shadow-sm outline-none ring-offset-2 ring-offset-canvas transition-[filter,box-shadow] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-brand-600 data-[state=open]:ring-2 data-[state=open]:ring-brand-200"
      >
        <span aria-hidden="true">{initial}</span>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink-950/25 motion-duration-200 data-[state=open]:motion-opacity-in-0 data-[state=closed]:motion-opacity-out-0" />
        <DialogPrimitive.Content
          className="fixed right-3 top-[4.25rem] z-50 w-[min(20rem,calc(100vw-1.5rem))] origin-top-right rounded-2xl border border-warmborder bg-white p-4 shadow-[0_24px_48px_-16px_rgba(28,25,23,.35)] outline-none motion-duration-200 data-[state=open]:motion-opacity-in-0 data-[state=open]:motion-scale-in-95 data-[state=closed]:motion-opacity-out-0 data-[state=closed]:motion-scale-out-95 sm:right-6 lg:right-8"
          style={{ marginTop: 'env(safe-area-inset-top)' }}
        >
          <DialogPrimitive.Description className="sr-only">Your account menu</DialogPrimitive.Description>
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 font-display text-xl font-extrabold text-white"
            >
              {initial}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <DialogPrimitive.Title className="truncate font-display text-base font-extrabold tracking-tight text-ink-950">
                {displayName}
              </DialogPrimitive.Title>
              <span className="mt-1 inline-flex items-center rounded-full border border-leaf-200 bg-leaf-50 px-2.5 py-0.5 text-xs font-semibold text-leaf-800">
                {PROFILE_ROLE_LABEL[role]}
              </span>
            </div>
            <DialogPrimitive.Close
              aria-label="Close profile menu"
              className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-500 transition-colors hover:bg-canvas hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <div className="mt-4 grid gap-2 border-t border-warmborder pt-4">
            {profileHref ? (
              <DialogPrimitive.Close asChild>
                <Link
                  href={profileHref}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink-900 px-4 text-sm font-semibold text-white no-underline transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
                >
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                  My profile
                </Link>
              </DialogPrimitive.Close>
            ) : null}
            <SignOutForm>
              <SubmitButton variant="outline" className="w-full justify-center gap-2" pendingText="Signing out…">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </SubmitButton>
            </SignOutForm>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
