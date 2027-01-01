'use client'

import type { ReactNode } from 'react'
import { MotionConfig, motion } from 'motion/react'
import { CalendarDays, History, LayoutDashboard, Search } from 'lucide-react'
import type { LedgerHistoryItem } from '@/lib/ledger/history'
import type { ReportableMeal } from '@/lib/ledger/not-served'
import { DiscoveryFilters } from '@/components/discovery/discovery-filters'
import { DiscoveryHeader, DiscoveryIntro } from '@/components/discovery/discovery-header'
import { DiscoveryResults } from '@/components/discovery/discovery-results'
import { NearbySearchCard } from '@/components/discovery/nearby-search-card'
import { PendingPaymentCard, SubscriptionOverview } from '@/components/discovery/subscription-overview'
import { useMessDiscovery } from '@/components/discovery/use-mess-discovery'
import { CustomMessCard } from '@/components/my-tiffin/track-mess-link'
import { SearchBox } from '@/components/search/search-box'
import { MobileBottomNav, type BottomNavItem } from '@/components/shell/mobile-bottom-nav'
import { StudentMealLedger, type PendingSubscriptionNotice, type WeeklyMealDay } from '@/components/student-dashboard/student-meal-ledger'
import { emptySearchState } from '@/lib/discovery/search/params'
import type { DiscoveryMess, StudentSubscriptionOverview } from '@/lib/discovery/types'

// Existing imports use these types from this module.
export type { DiscoveryMess, DiscoveryPlan, StudentSubscriptionOverview } from '@/lib/discovery/types'

const overviewNavItem: BottomNavItem = { id: 'overview', label: 'Overview', icon: LayoutDashboard }
const mealsNavItem: BottomNavItem = { id: 'meals', label: 'Meals', icon: CalendarDays }
const historyNavItem: BottomNavItem = { id: 'history', label: 'History', icon: History }
const discoverNavItem: BottomNavItem = { id: 'discover', label: 'Discover', icon: Search }
// Without a subscription there is no history section, so the tab is not offered.
const navWithHistory: BottomNavItem[] = [overviewNavItem, mealsNavItem, historyNavItem, discoverNavItem]
const navWithoutHistory: BottomNavItem[] = [overviewNavItem, mealsNavItem, discoverNavItem]

type MessDiscoveryProps = {
  /** Cards shown between the greeting and the subscription overview (reminders, reviews). */
  notices?: ReactNode
  /** Content shown after the listings (owner invitation). */
  footer?: ReactNode
  /** The student's own "My tiffin" trackers, shown between the meal ledger and Discover. */
  myTiffin?: ReactNode
  messes: DiscoveryMess[]
  studentName?: string | null
  subscription?: StudentSubscriptionOverview | null
  pendingSubscription?: PendingSubscriptionNotice | null
  subscriptionLoadError?: boolean
  weekDays?: WeeklyMealDay[]
  ledgerLoadError?: boolean
  /** Today's date in IST, from the server. */
  today?: string | null
  history?: LedgerHistoryItem[]
  reportableMeals?: ReportableMeal[]
  maxPriceInr: number | null
  initialHasMore?: boolean
  loadError?: boolean
  planWarning?: boolean
}

export function MessDiscovery({
  notices = null,
  footer = null,
  myTiffin = null,
  messes,
  maxPriceInr,
  initialHasMore = false,
  studentName = null,
  subscription = null,
  pendingSubscription = null,
  subscriptionLoadError = false,
  weekDays = [],
  ledgerLoadError = false,
  today = null,
  history = [],
  reportableMeals = [],
  loadError = false,
  planWarning = false,
}: MessDiscoveryProps) {
  const discovery = useMessDiscovery({ messes, maxPriceInr, initialHasMore })
  const greeting = studentName?.trim().split(/\s+/)[0]

  return (
    <MotionConfig reducedMotion="user">
      <motion.main
        className="min-h-screen bg-background text-foreground"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
      >
        <DiscoveryHeader studentName={studentName ?? null} />

        <div className="has-bottom-nav mx-auto max-w-7xl px-4 pt-9 sm:px-6 sm:pt-12 lg:px-8">
          <DiscoveryIntro greeting={greeting} listingCount={discovery.discoveryMesses.length} mode={discovery.discoveryMode} />

          {notices}

          <SubscriptionOverview
            subscription={subscription}
            pendingSubscription={pendingSubscription}
            subscriptionLoadError={subscriptionLoadError}
          />

          <div id="meals" data-nav-section>
          {pendingSubscription && !subscription ? (
            <PendingPaymentCard pendingSubscription={pendingSubscription} />
          ) : (
            <StudentMealLedger
              days={weekDays}
              hasSubscription={Boolean(subscription)}
              hasConfiguredMeals={Boolean(subscription && subscription.mealTypes.some((meal) => ['breakfast', 'lunch', 'dinner'].includes(meal)))}
              pendingSubscription={pendingSubscription}
              loadError={ledgerLoadError}
              today={today}
              history={history}
              reportableMeals={reportableMeals}
            />
          )}
          </div>

          {myTiffin}

          <section id="discover" data-nav-section aria-labelledby="discovery-heading">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  Discover services
                </div>
                <h2 id="discovery-heading" className="text-2xl font-bold leading-tight tracking-[-0.04em] text-ink-950 sm:text-3xl">Find your everyday table.</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-ink-700">Compare approved mess services, starting prices, and food preferences.</p>
              </div>
              <span className="text-xs font-medium text-ink-500">Approved listings</span>
            </div>

            <div className="mb-6">
              <SearchBox base={emptySearchState()} size="hero" />
            </div>

            <CustomMessCard className="mb-6" />

            <NearbySearchCard
              locationMessage={discovery.locationMessage}
              locationState={discovery.locationState}
              discoveryMode={discovery.discoveryMode}
              radiusKm={discovery.radiusKm}
              onRadiusChange={discovery.setRadiusKm}
              onFindNearby={discovery.handleFindNearby}
            />

            <DiscoveryFilters
              foodFilter={discovery.foodFilter}
              onFoodFilterChange={discovery.setFoodFilter}
              availableMaxPriceInr={discovery.availableMaxPriceInr}
              maxPrice={discovery.maxPrice}
              onMaxPriceChange={discovery.setMaxPrice}
            />

            <DiscoveryResults
              loadError={loadError}
              showPlanWarning={discovery.nearbyPlanWarning || planWarning}
              filteredMesses={discovery.filteredMesses}
              totalCount={discovery.discoveryMesses.length}
              discoveryMode={discovery.discoveryMode}
              locationState={discovery.locationState}
              filtersActive={discovery.filtersActive}
              hasMoreResults={discovery.hasMoreResults}
              isLoadingMore={discovery.isLoadingMore}
              loadMoreError={discovery.loadMoreError}
              onClearFilters={discovery.clearFilters}
              onFindNearby={discovery.handleFindNearby}
              onLoadMore={discovery.handleLoadMore}
            />
          </section>

          {footer ? <div className="mt-10">{footer}</div> : null}
        </div>
      </motion.main>
      <MobileBottomNav items={subscription ? navWithHistory : navWithoutHistory} label="Student sections" />
    </MotionConfig>
  )
}
