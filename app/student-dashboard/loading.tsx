export default function StudentDashboardLoading() {
  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8" aria-label="Loading student dashboard">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="mb-3 h-3 w-32 rounded bg-slate-200" />
        <div className="mb-3 h-9 w-2/3 rounded-lg bg-slate-200" />
        <div className="mb-8 h-5 w-1/2 rounded bg-slate-200" />
        <div className="mb-5 grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
          <div className="h-52 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-52 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
        <div className="mb-10 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="h-44 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-44 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-44 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
        <div className="mb-4 h-8 w-52 rounded bg-slate-200" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
      </div>
    </main>
  )
}
