import type { Metadata } from 'next'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import Link from 'next/link'
import { AuthShell } from '@/components/auth/auth-shell'
import { signOutAction } from '@/app/auth/actions'
import { AuthSubmitButton } from '@/components/ui/submit-button'

type SearchParams = { required?: string | string[]; reason?: string | string[] }
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export const metadata: Metadata = { title: 'Access denied', ...PRIVATE_PAGE_METADATA }

export default async function AccessDeniedPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const resolvedSearchParams = await searchParams
  const required = first(resolvedSearchParams.required)
  const reason = first(resolvedSearchParams.reason)
  const message = reason === 'profile'
    ? 'Your account profile is missing or unavailable. Contact platform support.'
    : required === 'mess_owner'
      ? 'This area is restricted to verified mess-owner accounts.'
      : required === 'student'
        ? 'This area is restricted to student accounts.'
        : 'Your account does not have a role that can access this area.'

  return (
    <AuthShell label="Access restricted" title="This area is not available." description={message} footer={<Link href="/">Return to home</Link>}>
      <div className="form-stack">
        <Link className="secondary-button" href="/login">Switch account</Link>
        <form action={signOutAction}><AuthSubmitButton pendingText="Signing out…">Sign out</AuthSubmitButton></form>
      </div>
    </AuthShell>
  )
}