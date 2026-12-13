import { ShieldCheck, Users } from 'lucide-react'
import { ApproveOwnerButton } from '@/components/admin-dashboard/approve-owner-button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export default async function AdminDashboardPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const { data: applications, error } = await supabase.rpc('admin_list_pending_owner_applications')

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[var(--canvas)] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Platform administration
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Owner applications</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Review student applications and grant verified mess-owner access.</p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm sm:self-auto">
            <Users className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            {applications?.length ?? 0} pending
          </div>
        </header>

        {error ? (
          <Card className="border-rose-200">
            <CardHeader>
              <CardTitle>Applications could not be loaded</CardTitle>
              <CardDescription>The secure review service returned an error. Refresh the page or try again later.</CardDescription>
            </CardHeader>
          </Card>
        ) : applications && applications.length > 0 ? (
          <div className="grid gap-4">
            {applications.map((application) => (
              <Card key={application.application_id} className="overflow-hidden border-slate-200 shadow-sm">
                <CardContent className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold tracking-tight text-slate-950">{application.mess_name}</h2>
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-800">Pending</span>
                    </div>
                    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Applicant email</dt>
                        <dd className="mt-1 break-all font-medium text-slate-800">{application.email}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">UPI ID</dt>
                        <dd className="mt-1 break-all font-medium text-slate-800">{application.upi_id}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Phone number</dt>
                        <dd className="mt-1 font-medium text-slate-800">{application.phone_number}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Submitted</dt>
                        <dd className="mt-1 font-medium text-slate-800">{new Date(application.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</dd>
                      </div>
                    </dl>
                  </div>
                  <div className="sm:min-w-48">
                    <ApproveOwnerButton userId={application.user_id} applicationId={application.application_id} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-dashed border-slate-300 shadow-none">
            <CardContent className="flex flex-col items-center px-6 py-16 text-center">
              <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                <ShieldCheck className="h-7 w-7" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-bold text-slate-900">You’re all caught up.</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">There are no pending owner applications right now. New applications will appear here after students submit them.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  )
}
