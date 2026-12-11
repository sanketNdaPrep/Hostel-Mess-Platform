export default function StudentDashboardLoading() {
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:px-8" aria-label="Loading mess listings">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="mb-8 h-4 w-36 rounded bg-slate-200" />
        <div className="mb-3 h-10 w-2/3 rounded-lg bg-slate-200" />
        <div className="mb-10 h-5 w-1/2 rounded bg-slate-200" />
        <div className="mb-7 h-28 rounded-2xl bg-white ring-1 ring-slate-200" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
      </div>
    </main>
  )
}
