'use client'

import { useState, type ReactNode } from 'react'

export function AdminDashboardTabs({ applications, disputes, disputeCount }: { applications: ReactNode; disputes: ReactNode; disputeCount: number }) {
  const [activeTab, setActiveTab] = useState<'applications' | 'disputes'>('applications')
  return <>
    <div role="tablist" aria-label="Admin sections" className="mb-6 inline-flex max-w-full gap-1 rounded-2xl bg-[#F5F0E8] p-1">
      <button type="button" role="tab" aria-selected={activeTab === 'applications'} onClick={() => setActiveTab('applications')} className={activeTab === 'applications' ? 'min-h-11 rounded-xl bg-white px-4 text-sm font-bold text-ink-900 shadow-sm' : 'min-h-11 rounded-xl px-4 text-sm font-semibold text-ink-500 hover:text-ink-900'}>
        Owner applications
      </button>
      <button type="button" role="tab" aria-selected={activeTab === 'disputes'} onClick={() => setActiveTab('disputes')} className={activeTab === 'disputes' ? 'min-h-11 rounded-xl bg-white px-4 text-sm font-bold text-ink-900 shadow-sm' : 'min-h-11 rounded-xl px-4 text-sm font-semibold text-ink-500 hover:text-ink-900'}>
        Disputes <span className="ml-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">{disputeCount}</span>
      </button>
    </div>
    <section role="tabpanel" hidden={activeTab !== 'applications'}>{applications}</section>
    <section role="tabpanel" hidden={activeTab !== 'disputes'}>{disputes}</section>
  </>
}
