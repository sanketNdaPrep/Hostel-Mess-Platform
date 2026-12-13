import { OwnerApplicationForm } from '@/components/apply-owner/application-form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import Link from 'next/link'

export default async function ApplyOwnerPage() {
  const user = await requireRole('student')
  const supabase = await createClient()
  const { data: application, error } = await supabase
    .from('owner_applications')
    .select('status, created_at')
    .eq('user_id', user.id)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[var(--canvas)] px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Hostel Mess Platform</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Become a mess partner</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Apply to manage your mess on the platform. Your student access remains unchanged until an administrator approves your application.</p>
        </div>

        {error ? (
          <Card className="mx-auto max-w-xl border-rose-200">
            <CardHeader>
              <CardTitle>Application status unavailable</CardTitle>
              <CardDescription>We could not check whether you already have a pending application.</CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/student-dashboard" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50">Return to dashboard</Link>
            </CardContent>
          </Card>
        ) : application ? (
          <Card className="mx-auto max-w-xl border-amber-200">
            <CardHeader>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">Under review</p>
              <CardTitle>Your application is already submitted.</CardTitle>
              <CardDescription>Our administrator will review the details. You can continue using your student account while you wait.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-600">Submitted {new Date(application.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}.</p>
              <Link href="/student-dashboard" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90">Return to dashboard</Link>
            </CardContent>
          </Card>
        ) : (
          <OwnerApplicationForm />
        )}
      </div>
    </main>
  )
}
