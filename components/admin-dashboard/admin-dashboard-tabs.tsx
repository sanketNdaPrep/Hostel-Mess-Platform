'use client'

import { useState, type ReactNode } from 'react'

export function AdminDashboardTabs({ applications, disputes, disputeCount }: { applications: ReactNode; disputes: ReactNode; disputeCount: number }) {
  const [activeTab, setActiveTab] = useState<'applications' | 'disputes'>('applications')
  return <>
    <div role="tablist" aria-label="Admin sections" className="mb-6 flex gap-2 border-b border-stone-200">
      <button type="button" role="tab" aria-selected={activeTab === 'applications'} onClick={() => setActiveTab('applications')} className={activeTab === 'applications' ? 'border-b-2 border-emerald-700 px-4 py-3 text-sm font-semibold text-emerald-800' : 'px-4 py-3 text-sm font-medium text-stone-500'}>
        Owner applications
      </button>
      <button type="button" role="tab" aria-selected={activeTab === 'disputes'} onClick={() => setActiveTab('disputes')} className={activeTab === 'disputes' ? 'border-b-2 border-emerald-700 px-4 py-3 text-sm font-semibold text-emerald-800' : 'px-4 py-3 text-sm font-medium text-stone-500'}>
        Disputes <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{disputeCount}</span>
      </button>
    </div>
    <section role="tabpanel" hidden={activeTab !== 'applications'}>{applications}</section>
    <section role="tabpanel" hidden={activeTab !== 'disputes'}>{disputes}</section>
  </>
}
