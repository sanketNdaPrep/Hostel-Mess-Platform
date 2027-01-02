'use client'

import { useState, type ReactNode } from 'react'

type TabId = 'applications' | 'disputes' | 'listings'

const ACTIVE = 'min-h-11 rounded-xl bg-white px-4 text-sm font-bold text-ink-900 shadow-sm'
const IDLE = 'min-h-11 rounded-xl px-4 text-sm font-semibold text-ink-500 hover:text-ink-900'

export function AdminDashboardTabs({ applications, disputes, listings, disputeCount, listingCount }: { applications: ReactNode; disputes: ReactNode; listings: ReactNode; disputeCount: number; listingCount: number }) {
  const [activeTab, setActiveTab] = useState<TabId>('applications')
  return <>
    <div role="tablist" aria-label="Admin sections" className="mb-6 inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-[#F5F0E8] p-1">
      <button type="button" role="tab" aria-selected={activeTab === 'applications'} onClick={() => setActiveTab('applications')} className={activeTab === 'applications' ? ACTIVE : IDLE}>
        Owner applications
      </button>
      <button type="button" role="tab" aria-selected={activeTab === 'disputes'} onClick={() => setActiveTab('disputes')} className={activeTab === 'disputes' ? ACTIVE : IDLE}>
        Disputes <span className="ml-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">{disputeCount}</span>
      </button>
      <button type="button" role="tab" aria-selected={activeTab === 'listings'} onClick={() => setActiveTab('listings')} className={activeTab === 'listings' ? ACTIVE : IDLE}>
        Listing requests <span className="ml-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">{listingCount}</span>
      </button>
    </div>
    <section role="tabpanel" hidden={activeTab !== 'applications'}>{applications}</section>
    <section role="tabpanel" hidden={activeTab !== 'disputes'}>{disputes}</section>
    <section role="tabpanel" hidden={activeTab !== 'listings'}>{listings}</section>
  </>
}
