import Link from 'next/link'
import { Lock, Mail } from 'lucide-react'
import { LogoMark } from '@/components/brand/logo'
import { signInAction } from '@/app/auth/actions'
import { PasswordInput } from '@/components/ui/password-input'
import { AuthSubmitButton } from '@/components/ui/submit-button'

const FIELD =
  'h-12 w-full rounded-2xl border-[1.5px] border-warmborder bg-canvas pl-11 pr-3 text-base text-ink-950 placeholder:text-ink-500 focus-visible:border-brand-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200'

/** Log-in card for the home page. It submits to the same server action as /login. */
export function HomeLoginCard() {
  return (
    <div className="w-full overflow-hidden rounded-[28px] border border-warmborder bg-white shadow-auth">
      <div className="flex flex-col items-center gap-1.5 px-6 pb-2 pt-8 text-center sm:px-8">
        <LogoMark size={56} className="mb-1.5" />
        <h2 className="text-2xl font-extrabold tracking-tight">Welcome back</h2>
        <p className="text-sm text-ink-500">Log in to see your meals and your end date.</p>
      </div>
      <div className="px-6 pb-7 pt-5 sm:px-8">
        <nav aria-label="Log in or create an account" className="mb-4 flex gap-1 rounded-2xl bg-[#F5F0E8] p-1">
          <span
            aria-current="page"
            className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-white text-sm font-semibold text-ink-950 shadow-sm"
          >
            Log in
          </span>
          <Link
            href="/register"
            className="flex min-h-11 flex-1 items-center justify-center rounded-xl text-sm font-semibold text-ink-500 hover:text-ink-950"
          >
            Create account
          </Link>
        </nav>
        <form action={signInAction} className="form-stack">
          <div className="grid gap-1.5">
            <label htmlFor="home-email" className="text-sm font-semibold text-ink-700">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-[18px] w-[18px] text-ink-500" aria-hidden="true" />
              <input id="home-email" name="email" type="email" autoComplete="email" placeholder="you@college.edu" required className={FIELD} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="home-password" className="text-sm font-semibold text-ink-700">Password</label>
            <div className="relative">
              <PasswordInput
                id="home-password"
                name="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                inputClassName={FIELD}
                leadingIcon={<Lock className="pointer-events-none absolute left-3.5 top-3.5 h-[18px] w-[18px] text-ink-500" aria-hidden="true" />}
              />
            </div>
            <Link href="/forgot-password" className="forgot-link">Forgot password?</Link>
          </div>
          <AuthSubmitButton pendingText="Logging in…">Log in</AuthSubmitButton>
        </form>
      </div>
      <p className="border-t border-warmborder bg-canvas px-6 py-4 text-center text-sm leading-relaxed text-ink-500 sm:px-8">
        New here?{' '}
        <Link href="/register" className="-my-3 inline-block py-3 font-semibold text-brand-700 underline-offset-2 hover:underline">
          Create a student account
        </Link>{' '}
        to get started. Own a mess? Sign up the same way, then apply from your dashboard.
      </p>
    </div>
  )
}
