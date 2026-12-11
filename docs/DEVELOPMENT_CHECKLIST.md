# Foundation Readiness and Next Feature Checklist

## Completed foundation

- [x] Connected and inspected the existing Supabase project.
- [x] Preserved the original four tables; no existing rows were changed.
- [x] Added mess discovery location fields, a bounded delivery radius, structured weekly menus, meal plans, and per-meal service/cutoff settings.
- [x] Added canonical append-only Meal Ledger event history.
- [x] Added persistent dispute records.
- [x] Enabled RLS on all public application tables.
- [x] Removed broad anon/authenticated grants and applied explicit role grants.
- [x] Prevented direct client writes to canonical ledger events.
- [x] Added Auth profile creation with a fixed student role.
- [x] Added update timestamps and indexes for foreign keys.
- [x] Generated current Supabase TypeScript database types.
- [x] Added migration files and architecture documentation.

## Still required before production use

- [ ] Add Next.js 14 middleware for Supabase session refresh and verify current auth guidance for the pinned package versions.
- [ ] Implement sign-up, sign-in, sign-out, email verification, and protected route handling.
- [ ] Define verified owner onboarding and trusted admin promotion.
- [ ] Add server-only mutation helpers; validate input with Zod.
- [ ] Implement subscription purchase/activation with immutable plan snapshots.
- [ ] Generate scheduled meal slots from mess settings and the purchased meal types.
- [ ] Implement the student pause transaction; reject requests after the database-calculated cutoff.
- [ ] Implement owner served/not-served marking and reject serving a paused slot.
- [ ] Implement current slot-state derivation from append-only events.
- [ ] Implement the single subscription progress/expiry calculation. Do not persist `end_date`.
- [ ] Implement dispute creation and resolution as a transaction that appends the adjustment event.
- [ ] Decide whether the ledger needs realtime updates; enable publication only after RLS and event payloads are reviewed.
- [ ] Define storage buckets and policies before uploading mess/profile images.
- [ ] Add tests for RLS, cutoffs, concurrent pause/serve requests, idempotency, and disputes.
- [ ] Add a lockfile and CI build/test workflow after the local toolchain is connected.
- [ ] Run `npm run build`, review Vercel preview deployment, and complete accessibility/mobile checks.

## Important product rules to settle during the relevant feature

- Whether plan entitlement is measured in individual meal slots or service days.
- Whether a no-show or owner-marked-not-served meal consumes entitlement.
- How holidays, mess closure days, and paused meals extend the subscription.
- The dispute review SLA, eligible resolvers, and allowed adjustment outcomes.
- Payment provider, refund handling, and owner payout requirements.

Do not guess these rules in the UI. Resolve them before implementing the related transactional functions.
