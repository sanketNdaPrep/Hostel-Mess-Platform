export default function OwnerDashboardLoading() {
  return (
    <main className="min-h-screen bg-[#f3f7f7] px-4 py-8 sm:px-6 lg:px-8" aria-label="Loading owner operations">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="mb-3 h-3 w-40 rounded bg-slate-200" />
        <div className="mb-3 h-10 w-2/3 rounded-lg bg-slate-200" />
        <div className="mb-8 h-5 w-1/2 rounded bg-slate-200" />
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="h-24 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-24 rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="col-span-2 h-24 rounded-2xl bg-white ring-1 ring-slate-200 sm:col-span-1" />
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <div className="h-[440px] rounded-2xl bg-white ring-1 ring-slate-200" />
          <div className="h-[440px] rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
      </div>
    </main>
  )
}
