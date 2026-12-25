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

## Authentication and route protection

- [x] Implemented email/password sign-up and sign-in through Next.js Server Actions.
- [x] Added Supabase SSR cookie refresh through the Next.js `proxy.ts` entrypoint.
- [x] Added the PKCE email confirmation callback route.
- [x] Protected student and owner dashboard paths with trusted database role checks.
- [x] Added server-component role checks as defense in depth.
- [x] Prevented owner self-promotion; owner-intent accounts remain students until trusted admin promotion.
- [ ] Configure local and production callback URLs in Supabase Auth URL Configuration.
- [x] Define and implement the trusted owner verification/admin promotion workflow (owner applications approved by an admin).

## Student discovery (Phase 3)

- [x] Added food type and HTTPS cover-image metadata to mess listings with database constraints.
- [x] Kept the public listing query limited to approved messes under the existing RLS policy.
- [x] Fetch active INR starting prices from mess plans on the server.
- [x] Built responsive student discovery cards with food preference and maximum-price filters.
- [x] Added reduced-motion-aware hover animation, accessible UI states, and an empty state.
- [ ] Add owner listing edit and image-upload workflow; configure Supabase Storage policies before managed uploads.
- [x] Add a student review model and trusted aggregate ratings before displaying numeric stars (Phase 19; permissions and reviewer privacy fixed in roadmap task 3).

## Meal ledger backend (Phase 4)

- [x] Added append-only `STUDENT_UNPAUSED` events so the student pause control can toggle without editing history.
- [x] Added the `toggleMealPause` Server Action with Zod validation and a trusted student-role check.
- [x] Added a narrowly granted security-definer RPC that validates the student's active subscription, selected meal, mess availability, scheduled slot, and IST cutoff using database time.
- [x] Added idempotency-key handling and a unique scheduled-slot index.
- [x] Added pure TypeScript progress and projected end-date helpers under `lib/ledger`; no `end_date` is stored.
- [ ] Connect the projection helper to a subscription detail/progress screen once subscription activation exists.
- [x] Generate scheduled meal-slot events from active subscription entitlements and weekly meal settings (`private.generate_subscription_slots`, rolling 14 IST days, capped at `entitled_meals`).
- [x] Define whether `OWNER_MARKED_NOT_SERVED` consumes entitlement: it does not. The mess failed to serve, so the meal is credited back and the end date moves later.

## Student dashboard UI (Phase 5)

- [x] Fetch the signed-in student's active subscription and mess details on the server.
- [x] Display plan details, entitlement, consumed/remaining balance, paused count, and dynamically projected end date.
- [x] Show the current week from actual scheduled ledger rows; do not invent schedule entries.
- [x] Add mobile-first pause/resume controls for eligible scheduled slots.
- [x] Surface cutoff and slot errors in the dashboard without bypassing server validation.
- [x] Keep mess discovery available below the subscription and ledger sections.
- [x] Implement subscription activation and scheduled-slot generation before testing the full student lifecycle with real data (activation policy recursion fixed in Task 4).
- [ ] Add automated UI, Server Action, RLS, cutoff, concurrency, and idempotency tests.

## Owner dashboard and verification (Phase 6)

- [x] Protect the owner workspace with the trusted database `mess_owner` role.
- [x] Fetch only messes and active subscriptions owned by the signed-in owner.
- [x] Determine the next service from configured meal availability and service times in IST.
- [x] Show live headcount from real scheduled ledger rows, excluding student-paused meals.
- [x] Add mobile-first per-student Mark Served controls and clear served/paused/disputed statuses.
- [x] Enforce owner role, owned-mess subscription, active subscription, configured meal, service date, and scheduled-slot checks in the database.
- [x] When a paused slot is marked served, atomically append `OWNER_MARKED_SERVED`, create an OPEN dispute, and append `DISPUTE_OPENED`.
- [x] Make served-action retries idempotent and serialize against student pause requests using the subscription row lock.
- [x] Limit owner profile reads to active students subscribed to the owner's own mess with one combined SELECT policy.
- [x] Add owner dashboard loading, no-mess, no-schedule, missing-meal-time, and error states.
- [ ] Add owner served/dispute integration tests using real student, subscription, and scheduled-slot fixtures.
- [x] Implement owner not-served marking and decide its entitlement treatment (`mark_meal_not_served`).

## Polish, loading states, and animation (Phase 7)

- [x] Add a reusable shadcn-style `Skeleton` component.
- [x] Replace student dashboard loading placeholders with a layout-matched Skeleton view.
- [x] Replace owner dashboard loading placeholders with a layout-matched Skeleton view.
- [x] Add short Motion entrance transitions to both dashboards.
- [x] Respect the system reduced-motion preference through Motion configuration and layout guards.
- [x] Animate discovery result exit/reordering and owner mess/roster layout changes.
- [x] Add `tailwindcss-motion` fade presets to student and owner dashboard cards.
- [x] Review and preserve professional no-subscription, no-schedule, no-listing, filter-empty, and load-error states.
- [x] Verify Vercel production build, including lint/type checks and all 11 static pages.
- [ ] Complete manual mobile/accessibility review with real student and owner accounts.

## Still required before production use

- [x] Add the student pause Server Action and validate input with Zod.
- [x] Implement subscription purchase and owner activation (manual UPI; purchase snapshot fields on `subscriptions`). Slot generation is tracked separately below.
- [x] Generate scheduled meal slots from mess settings and the purchased meal types.
- [x] Implement the student pause/unpause transaction; reject toggles after the database-calculated IST cutoff.
- [x] Implement owner not-served marking and define its entitlement treatment. Paused served marking now opens an automatic dispute transaction.
- [x] Implement current pause/unpause/served slot-state derivation in the pure ledger helper.
- [x] Implement the pure subscription progress and projected end-date calculation. Do not persist `end_date`.
- [x] Implement dispute review/resolution as a transaction that appends the adjustment event (Phase 18; automated tests still pending).
- [ ] Decide whether the ledger needs realtime updates; enable publication only after RLS and event payloads are reviewed.
- [ ] Define storage buckets and policies before uploading mess/profile images.
- [ ] Add tests for RLS, cutoffs, concurrent pause/serve requests, idempotency, and disputes.
- [x] Add and commit an npm lockfile for reproducible dependency installs.
- [ ] Add a CI build/test workflow.
- [ ] Run `npm run build`, review Vercel preview deployment, and complete accessibility/mobile checks.

## Important product rules to settle during the relevant feature

- Whether plan entitlement is measured in individual meal slots or service days.
- Decided: an owner-marked-not-served meal does not consume entitlement (credited back). A student no-show rule is still not modelled.
- How holidays, mess closure days, and paused meals extend the subscription.
- The dispute review SLA, eligible resolvers, and allowed adjustment outcomes.
- Payment provider, refund handling, and owner payout requirements.

Do not guess these rules in the UI. Resolve them before implementing the related transactional functions.

## Hardening roadmap (started 14 Dec 2026)

One task at a time; each ends with a passing `npm run build`, a push to `main`, and a green Vercel deployment.

**A. Critical fixes**
- [x] 1. Reconcile migration history (27 live = 27 files, versions identical) and refresh docs.
- [x] 2. Audit `SECURITY DEFINER` functions (all self-authorize; proven with 18 rolled-back attack tests), lock the trigger function, document accepted advisor warnings. Leaked-password protection needs the Pro plan, so sign-up checks Have I Been Pwned in the app instead.
- [x] 3. Reviews: fixed missing table privileges (review submit and the discovery listing were failing for students), restricted reads to the author, public sees aggregates only. Proven with 17 rolled-back tests.
- [x] 4. Generate scheduled meal slots automatically for newly activated subscriptions (and backfill). Also fixed `subscriptions_owner_activate_pending` infinite RLS recursion that blocked every owner activation.
- [x] 5. Owner "not served" action and its entitlement rule (decided: mess failed to serve, so the meal is credited back).
- [x] 6. Error boundaries (`error.tsx`, `global-error.tsx`, `not-found.tsx`) with Sentry capture. Live delivery of events to Sentry is not yet confirmed from production.

**B. Backend and logic hardening**
- [x] 7. Ledger math test suite (IST boundaries, pause, serve, dispute credit, not-served). 39 Vitest tests; `npm test`. Database-side tests (RLS, cutoffs, concurrency) are still manual rolled-back SQL checks.
- [x] 8. RLS audit of every table plus a re-runnable test script (`supabase/tests/rls_audit.sql`, 254 checks, all pass). Found and fixed five real bugs: owners could not save payment details; every admin function rejected real admins (reserved-word variable `current_role`); push reminders could not be enabled (missing grants); anonymous visitors could read every mess's UPI id and phone numbers; the `messes` insert policy recursed. See ARCHITECTURE.md, "RLS audit (Task 8)".
- [x] 8b. Automatic mess onboarding and rating-based trust (replaces manual owner approval): instant `become_mess_owner`, owner setup forms for address/plans/meal times, database auto-approval when the checklist is complete, 5-subscriber cap until 3 reviews, auto-suspend below 2.5 (10+ reviews) and auto-reinstate at 3.0, New and Verified badges. Audit extended to 254 checks, all pass.
- [x] 9. Session speed and reliability review of `proxy.ts` and `requireRole`: `/apply-owner` was missing from the proxy matcher, so an expired token there was refreshed in a Server Component that cannot save cookies (risking a burned refresh token); added. Student and owner pages/actions now verify the access token with `getClaims()` (documented authorisation method, no Auth-server round trip on every request) and still read the role fresh from `profiles`; admin keeps `getUser()` so a revoked admin session is rejected at once. `requireRole` is wrapped in React `cache()`. Trade-off: a student or owner whose session was revoked elsewhere stays valid until the access token expires (about an hour), the same as RLS today.
- [x] 10. Discovery caching: the only listing data identical for every visitor is the public approved-mess count on `/`, now cached 5 minutes (`lib/discovery/public-listings.ts`, cookie-less anon client `utils/supabase/public.ts`, tag `public-listings`). Owner saves (details, plans, meal times, pin, payment) refresh it at once with `revalidateTag(..., 'max')`; database-side changes (auto-approval, rating suspension) show up within 5 minutes. The student listings stay uncached on purpose: they include UPI/phone/QR fields and ratings that only signed-in users may read, and caching them across users would need a service-role key.
- [x] 11. Continuous integration: ESLint 9 with `eslint-config-next` (flat config, `npm run lint`), `npm run typecheck`, `npm test` and the production build run on every push to `main` and every pull request (`.github/workflows/ci.yml`, placeholder env only). Lint found and fixed 2 unescaped-apostrophe errors and 2 unused types; two mount-time `setState` calls (install button, push opt-in) carry a justified `eslint-disable`. One `<img>` warning remains for Task 18. The RLS audit is not in CI because it needs database credentials; it stays a manual step after every schema change.

- [x] 12. Push reminders reviewed and hardened: cron and Edge Function confirmed live (HTTP 200 every 5 minutes), shared-device endpoint takeover fixed with `save_push_subscription`, sign-out removes the device subscription, opt-in state checks server ownership. Audit now 261 checks, all pass. Still to do by a person: enable reminders on a real phone and confirm a notification arrives (not testable from the cloud session).

**C. UI/UX polish**
- [x] 13. Split oversized components (for example `mess-discovery.tsx`) with no behaviour change. Done for `mess-discovery.tsx` (914 to 127 lines): state lives in `use-mess-discovery.ts`, shared types and formatting in `lib/discovery/types.ts` and `format.ts` (tested), and the header, subscription overview, nearby search, filters, results, card and checkout dialog are separate files under `components/discovery/`. `owner-operations.tsx` (443 lines) is left as is.
- [x] 14. Native-feel mobile shell: dashboards show only their own header (the site header hides on `/student-dashboard` and `/owner-dashboard`), phone-only bottom navigation (`components/shell/mobile-bottom-nav.tsx`: Overview/Meals/Discover for students, Setup/Payments/Service for owners) with safe-area padding, shell tokens and touch rules in `globals.css` (16px form text on phones, tap highlight off, standalone overscroll), buttons are 44px tall on phones, PNG app icons (any, maskable, Apple touch) and one theme colour. Checked at 375px in a headless browser: nav 56px targets, active section follows scroll, hidden on desktop. Not verified on a real phone.
- [x] 15. Manual UPI payment UX: the student checkout is three numbered steps (Scan the QR, Pay exactly the plan amount with a copy-UPI-ID button and an "Open my UPI app" deep link on phones built by `lib/payments/upi.ts`, then "I have paid"). Owners get an amber banner at the top plus a count badge on the Payments tab, and the Pending Payments section moves to the top while students are waiting. Money never moves through the platform and nothing starts automatically; the owner still confirms by hand. Reject/cancel and the owner push alert were added later (Task 21, steps 7 and 8).
- [x] 16. Motion pass: shared settings in `lib/motion.ts`; dialogs now fade and scale in and out (the old classes came from a plugin that was never installed, so dialogs had no animation); the page transition is enter-only (the old exit fade delayed navigation); buttons shrink slightly when pressed; the bottom-nav indicator slides between tabs; confirmed payments slide out of the owner list; checkout success pops in; a global `prefers-reduced-motion` rule removes CSS animation and Motion components use `reducedMotion="user"`. Verified in a headless browser (dialog enter and exit, reduced-motion collapse).
- [x] 17. Skeletons and friendly empty/error states on every route.
- [x] 18. `next/image` for mess covers and QR codes.
- [x] 19. SEO and sharing: sitemap, robots, Open Graph/Twitter tags, titles.
- [x] 20. Final QA: accessibility, mobile screenshots, performance, docs refresh.
## Final QA result (2026-12-18)

Checked on the code at the end of Task 19: lint, typecheck, 71 tests and the production build pass; `npm audit` reports 0 vulnerabilities; no key material is tracked in Git and no secret sits behind a `NEXT_PUBLIC_*` name; no `any` or `@ts-ignore`; the 37 migration files match the 37 recorded in the live database, so the 261-check RLS audit from Task 12 still describes the live schema; Supabase advisors show only the accepted items below; Vercel shows no runtime errors in 7 days; Sentry has no open issues. The public pages (home, login, register, 404) were opened at 375px with axe-core: 0 violations, no sideways scroll, one h1 each. Fixed during QA: logo and sign-in/sign-up footer links were under 44px tall on phones, and the 404 page kept the generic title.

Accepted advisor items: `rls_enabled_no_policy` on `meal_reminder_deliveries` (intentional, service-role only); signed-in users can run the seven SECURITY DEFINER wrappers (each one rechecks the caller inside, proven by the RLS audit); leaked-password protection is a Pro-plan feature, so sign-up checks Have I Been Pwned itself; unused-index and multiple-permissive-policy notices are small and left alone until real traffic exists.

### Still open (not built or not verified)
- Chosen by the owner of the project to do last: create the first admin account (needs the account named), log in as the demo owner and try the setup forms and payment save, decide the student no-show rule. Delete the throwaway demo owner `demo.owner@hostel-mess-demo.test` when testing is done.
- Never verified on real hardware or live services: web-push delivery to a phone, Sentry receiving a live event, a real cover image going through `next/image`.
- Not built: owner reject or student cancel of a pending payment, owner push alert for new payments, any screen where an owner uploads a mess cover image (the column exists, nothing writes it).
- Tests: database rules are covered only by the manual rolled-back SQL script; there are no browser tests that sign in as real student and owner accounts.
- `app/owner-dashboard/owner-operations.tsx` (443 lines) could still be split.
- The unchecked lines above this section are the original early-phase backlog and are partly out of date (for example CI exists); treat this list as the current one.

## Task 21: pictures, menu, speed and payment follow-ups (19 to 21 Dec 2026)

- [x] 1. Speed: functions pinned to Singapore (`vercel.json`, `sin1`) next to the database, plus `[timing]` logs.
- [x] 2. Processing spinner on every submit button.
- [x] 3. Storage and tables for pictures (`mess_photos`, `mess_dish_photos`, `messes.pricing_note`, bucket `mess-photos`).
- [x] 4. Owner Menu section: cover, kitchen photos, dish pictures, weekly menu, pricing note.
- [x] 5. Menu matching by dish name and the "which meal is it now" helper (IST).
- [x] 6. Student mess detail page `/student-dashboard/mess/[id]`.
- [x] 7. Owner can reject a pending payment with a reason; student can cancel a pending request (`rejected` and `cancelled` statuses, `rejection_reason`).
- [x] 8. Owner browser push alert for new payment requests (`owner-payment-alerts` Edge Function, trigger on `subscriptions`).
- [x] 9. Final QA (below).
- Side task: Google Search Console verification tag through the `GOOGLE_SITE_VERIFICATION` env var.

## Final QA result 2 (2026-12-21)

Checked on commit `97b4cfd`: lint, typecheck, 142 tests and the production build pass; `npm audit` reports 0 vulnerabilities; no `any` or `@ts-ignore` in app code; only `.env.example` is tracked; the 40 migration files match the 40 versions recorded in the live database exactly; Supabase security advisors show only the accepted items from the first QA (the seven SECURITY DEFINER wrappers that recheck the caller, the service-role-only table, and leaked-password protection on the free plan) and nothing new; Vercel shows no runtime errors; Sentry has no unresolved issues in 30 days; the live home page loads and carries the Search Console tag. The Edge Function `owner-payment-alerts` answers 401 (wrong secret), 400 (bad id) and 200 (valid call).

RLS audit: the whole script `supabase/tests/rls_audit.sql` was run end to end as one statement on 2026-12-22 against the live database (after the new look and the logo fix): `RLS_AUDIT total=383 failed=0`. The earlier full run was 320 checks (before step 7); the new blocks (step 7, cap checks, step 8) are all included in the 383. No schema, policy or grant has changed since, because the new look is display-only.

### Still open (not built or not verified)
- **Run the whole RLS audit once** (see above) and write the new total here.
- Chosen by the owner of the project to do last: create the first admin account (needs the account named), log in as the demo owner and try the setup forms, picture uploads and payment save, decide the student no-show rule. Delete the throwaway demo owner `demo.owner@hostel-mess-demo.test` when testing is done.
- Never verified on real hardware or live services: web-push delivery to a phone (student reminders and the new owner payment alerts), Sentry receiving a live event, a real uploaded picture going through `next/image`, and the live flows of steps 4, 6, 7 and 8 with real student and owner logins. Check whether Search Console verification and the sitemap submission went through (a person's action).
- Owner payment alerts have no delivery log; a failed push appears only in the Edge Function logs.
- Rejecting or cancelling has no refund logic by design: only pending requests can change, and the platform never handles money.
- Tests: database rules are covered only by the manual rolled-back SQL script; there are no browser tests that sign in as real student and owner accounts.
- `app/owner-dashboard/owner-operations.tsx` is now about 500 lines and could be split.
- Admin tool to remove inappropriate owner pictures (offered, not requested); `messes.cover_image_url` can still hold an external https URL at the database level.
- Users who installed the app to their home screen should reinstall it once to get the new icons.
- Planned next: a whole new look (home and login, student side, owner dashboard, colours, fonts and animations), with options shown from 21st.dev before any code changes.


## Task 22: admin-managed approved directory messes (25 Dec 2026)

- [x] Allow `messes.owner_id` to be null only when `admin_managed = true`; enforce the owner/admin-managed pairing with a database CHECK constraint.
- [x] Link imported mess records to their source `directory_listings` row with a unique `directory_listing_id`.
- [x] Add admin-only visibility and update access for admin-managed records without broadening owner permissions; fold access into existing mess policies.
- [x] Import all 100 Ranchi directory providers into `public.messes` as `approved` and admin-managed. Do not invent owners, plans, payment credentials, student reviews, cover images, or coordinates.
- [x] Preserve provider self-registration through the existing `become_mess_owner` RPC; verified in a rolled-back database test that a new provider still receives a real owner-linked pending mess.
- [x] Student discovery now reads the approved mess records without rendering a duplicate copy of the source directory. Cards with no owner-configured plan remain non-subscribable until setup is complete.
- [ ] Complete lint, typecheck, tests, production build, commit/push, and Vercel deployment verification.
- [ ] Full RLS audit needs active student subscriptions in the live project; the existing audit stopped at fixture setup because there are currently no two active subscriptions with distinct owners. A targeted rolled-back test passed for admin read/update, student denial, and future provider onboarding.
