# Hostel Mess Platform — Architecture Baseline

## Product boundary

This repository and its Supabase project are only for the Hostel Mess Platform: discovery of hostel mess/tiffin services, plans, subscriptions, meal pauses, two-sided meal verification, and dispute handling.

## Current database model

| Table | Responsibility |
| --- | --- |
| `profiles` | Auth-linked profile and trusted role (`student`, `mess_owner`, `admin`) |
| `messes` | Owner's mess listing, moderation state, contact/location fields, coordinates, and delivery radius in kilometers |
| `mess_plans` | Meal entitlement, meal types, price snapshot source, billing mode |
| `mess_meal_settings` | Per-meal cutoff, service window, and weekly availability |
| `mess_weekly_menu` | One menu row per ISO weekday and meal type; public for approved messes, owner-managed |
| `subscriptions` | Student-to-mess subscription and purchase snapshot fields |
| `meal_ledger` | Legacy table retained for compatibility; do not use for new writes |
| `meal_ledger_events` | Canonical append-only event history |
| `disputes` | Persistent dispute record linked to a ledger event |
| `owner_applications` | Audit trail of owner sign-ups (instant `approved` rows from `become_mess_owner`; legacy pending rows can still be approved by an admin) |
| `reviews` | One immutable 1–5 rating and optional comment per student per mess. Students can insert only for messes they subscribe to and read only their own rows; public ratings come from `private.mess_rating_stats` |
| `push_subscriptions` | Browser push endpoints, each owned by one student |
| `meal_reminder_deliveries` | Idempotent record of push delivery attempts; RLS enabled with no client-facing policies (service role only) |

## Ledger event model

The canonical event stream currently accepts:

- `SCHEDULED`
- `STUDENT_PAUSED`
- `STUDENT_UNPAUSED`
- `OWNER_MARKED_SERVED`
- `OWNER_MARKED_NOT_SERVED`
- `DISPUTE_OPENED`
- `DISPUTE_ADJUSTMENT`

A slot is identified by subscription, service date, and meal type. Events are ordered by the database-generated `event_no`; client time is not authoritative. Update, delete, and truncate are blocked on the canonical event table, including for the service role. Use compensating events for corrections.

## Student pause mutation

- The student action is `app/student-dashboard/actions.ts::toggleMealPause`; it validates the submitted subscription, ISO date, and meal type with Zod, then requires the trusted `student` role.
- It calls `public.toggle_meal_pause` through the authenticated Supabase SSR client. It does not use the service-role key.
- The RPC is `SECURITY DEFINER` with an empty search path and EXECUTE granted only to `authenticated`. It revalidates `auth.uid()`, the student's subscription ownership and active status, the profile role, the purchased meal type, mess availability and ISO weekday, and existence of exactly one scheduled slot.
- Cutoff is computed from the stored `cutoff_time` and requested service date in `Asia/Kolkata`, compared with PostgreSQL `clock_timestamp()` after the subscription row lock is acquired. A passed cutoff raises `MEAL_CUTOFF_PASSED` and appends nothing.
- The function appends either `STUDENT_PAUSED` or `STUDENT_UNPAUSED` with `related_event_id` pointing to the scheduled slot. It never updates the slot or writes to the legacy `meal_ledger` table. Subscription row locking serializes concurrent toggles; idempotency keys return the original event on retries.

## Student dashboard (Phase 5)

- \`/student-dashboard\` remains a server-rendered route protected by the trusted database \`student\` role.
- The server fetches the active subscription, its mess details, meal settings, and the student's append-only event history through the authenticated Supabase client and existing RLS policies.
- The active subscription panel shows its plan snapshot and progress. The projected end date is calculated with \`calculateSubscriptionLedgerSummary\` from the current IST service date; no \`end_date\` is stored.
- The current-week ledger is built only from real \`SCHEDULED\` rows and their latest linked events. A slot without a \`SCHEDULED\` event is shown as awaiting scheduling; it is never fabricated or made pausable.
- Pause/resume controls call \`toggleMealPauseForDashboard\`, which wraps the existing \`toggleMealPause\` Server Action and returns readable errors to the client. The database RPC remains authoritative for cutoff and slot-state validation.
- Where no scheduled slots exist yet, the dashboard shows an explicit empty state rather than fabricated data.

## Owner dashboard and served verification (Phase 6)

- `/owner-dashboard` is protected by the trusted `profiles.role = 'mess_owner'` check on the server.
- The server loads only the signed-in owner's messes, active subscriptions, meal settings, scheduled events, and eligible student names through authenticated Supabase queries and RLS.
- The next service is selected from configured service start/end times and ISO weekday availability using the current server IST date/time. Missing settings and missing ledger slots are shown as empty states.
- Live headcount is derived from real `SCHEDULED` ledger rows for the selected next meal and excludes `STUDENT_PAUSED` slots. Paused slots are counted separately.
- `markMealServedForDashboard` calls the public `SECURITY INVOKER` RPC `mark_meal_served`. Its internal `private.mark_meal_served` function independently checks the trusted owner role, mess ownership, active subscription, configured meal availability, service date, and scheduled slot.
- The student pause RPC and owner served RPC lock the same subscription row. When the latest slot state is `STUDENT_PAUSED`, the owner operation atomically appends `OWNER_MARKED_SERVED`, creates an OPEN row in `disputes`, and appends `DISPUTE_OPENED`. Idempotency protects retries.
- Owners may read a student's profile only when that student has an active subscription to one of the owner's messes. This is combined with the profile self-read rule in a single SELECT policy.

## Dashboard polish and motion (Phase 7)

- A shared `components/ui/skeleton.tsx` provides the shadcn-style pulse placeholder used by route-level `loading.tsx` files.
- `/student-dashboard` and `/owner-dashboard` loading screens follow the structure of their respective data views and use `aria-busy`/accessible loading labels.
- Both dashboards use Motion for a short opacity/vertical entrance. `MotionConfig reducedMotion="user"` respects the OS preference.
- Student discovery filtering uses `AnimatePresence` and layout-position transitions so cards exit/reflow smoothly. Owner mess cards and student rows use position-only layout transitions. Frequent meal action controls are not animated.
- Dashboard cards and empty/error panels use the `motion-preset-fade` and `motion-duration-200` utilities from `tailwindcss-motion`.
- `tailwindcss` is pinned to `3.4.17` because `tailwindcss-motion@1.1.1` fails its `flattenColorPalette` import on the project's prior `3.4.19` build. Do not upgrade this patch version without verifying the plugin compatibility.
- Empty states remain truthful: they explain when subscriptions, scheduled rows, meal settings, or approved listings are missing rather than inventing records.

## Authentication and route protection

- Email/password sign-up and sign-in execute through Next.js Server Actions and the server-side Supabase client.
- The `@supabase/ssr` Next.js proxy adapter reads all request cookies, writes refreshed cookies to both the forwarded request and response, and calls `auth.getUser()` to validate sessions.
- The PKCE email confirmation callback exchanges the one-time code for a cookie-backed session.
- `/student-dashboard` requires a matching `profiles.role = 'student'`; `/owner-dashboard` requires `profiles.role = 'mess_owner'`.
- Dashboard server components repeat the database role check. A cookie/session alone is not sufficient for authorization.
- The requested account type from signup metadata is informational only. New profiles remain `student` until a trusted administrator promotes them. Do not use `raw_user_meta_data` to authorize access.

## Scheduled slot generation (Task 4)

- `private.generate_subscription_slots(subscription_id, horizon_days default 14)` is `SECURITY DEFINER`, `search_path=''`, and revoked from every API role. It locks the subscription row, then appends `SCHEDULED` events with `actor_id` null.
- Window: from `max(start_date, today IST)` for `horizon_days` IST days. Only meal types in `subscriptions.meal_types` that are `is_available` on that ISO weekday. Today's meal is skipped once its service window (or cutoff, when no service end is set) has ended.
- Cap: committed slots never exceed `entitled_meals`. A slot is committed unless its latest state (same rule as `lib/ledger/subscription.ts`) is `STUDENT_PAUSED`, `OWNER_MARKED_NOT_SERVED` or `DISPUTE_ADJUSTMENT`. Unresolved past slots stay committed, so the generator under-schedules rather than guessing the undecided not-served rule.
- Triggers: `subscriptions_generate_slots_on_activation` (AFTER UPDATE OF status, when it becomes `active`) and pg_cron `hostel-mess-slot-top-up` at 18:30 UTC (00:00 IST) via `private.top_up_active_subscription_slots`.
- Known edge: if a student unpauses a slot after the generator replaced it, the subscription can briefly hold one slot more than `entitled_meals`. The ledger math caps consumption at the entitlement; serving beyond it is not yet blocked and belongs with the Task 5 rules.
- The `subscriptions_owner_activate_pending` policy uses `private.is_current_user_mess_owner()` instead of joining `profiles`; the join caused infinite RLS recursion (42P17) on every owner UPDATE.

## Owner not-served marking (Task 5)

- Rule: `OWNER_MARKED_NOT_SERVED` means the mess failed to serve the meal. It is credited back: never counted as consumed, skipped in the end-date projection (so the date moves later), and the slot generator schedules a replacement.
- `public.mark_meal_not_served` (SECURITY INVOKER) wraps `private.mark_meal_not_served` (SECURITY DEFINER, `search_path=''`). It checks the owner role, mess ownership, active subscription, purchased meal, availability, existing slot, and rejects future dates.
- Rejected: finalized slots (served, not served, disputed, credited) and slots the student already paused (both sides already agree, nothing is owed). Idempotency keys return the original event; key reuse on another slot fails.
- Marking is final. The owner UI asks for confirmation first; corrections go through the dispute flow.

## Error handling and monitoring (Task 6)

- Boundaries: `app/error.tsx` (root), `app/{student,owner,admin}-dashboard/error.tsx`, `app/global-error.tsx` (replaces the document if the root layout fails; inline styles), and `app/not-found.tsx`. All share `components/ErrorState.tsx` (44px tap targets, retry, back link, error reference digest).
- Sentry (`@sentry/nextjs`, manual setup without the build plugin): `instrumentation.ts` registers server/edge configs and `onRequestError`; `instrumentation-client.ts` initialises the browser SDK. Options live in `lib/monitoring/sentry-options.ts`: errors only, tracing off, and no cookies, headers, request bodies, query strings or user info, so the Supabase session cookie is never sent.
- Enabled by `NEXT_PUBLIC_SENTRY_DSN` (a public client key, set in Vercel for production and preview). Without it the SDK stays disabled. No source-map upload is configured, so stack traces are minified.
- `package.json` override for `postcss` uses the explicit range `^8.5.35` (the `$postcss` reference stopped resolving once new dependencies were added).

## Automated tests (Task 7)

- `npm test` runs Vitest over `lib/**/*.test.ts`: the end-date projection and ledger states in `lib/ledger/subscription.ts` (pauses, serves, dispute credits, not-served, weekday availability, year and leap-day rollover, invalid input) and the IST helpers in `lib/ledger/ist.ts` (rollover at 18:30:00 UTC, year and leap boundaries, no daylight saving).
- Both dashboard pages derive "today in IST" from `lib/ledger/ist.ts` instead of private copies.
- Tooling note: Vitest 5 requires `@types/node` 22 or newer, so the dev dependency moved from 20 to 22 (matches the Node 22 runtime). Older Vitest lines pulled in packages with known critical advisories, so avoid downgrading.
- These tests cover the TypeScript projection only. The Postgres functions (slot generation, pause cutoffs, served, not-served, disputes) are still verified by manual rolled-back SQL tests; automating them belongs with Tasks 8 and 11.

## Security model

- RLS is enabled on every public table.
- Anonymous access is read-only and limited to approved listings, active plans, public meal settings, and approved-mess weekly menus.
- Authenticated profile reads are self-scoped, with an additional owner-only read of active students subscribed to the owner's own mess. The profile role cannot be updated by the user-facing profile grant.
- Mess owners can manage only their own listings, plans, and meal settings, subject to a trusted `mess_owner` role.
- Students and owners can read subscriptions and ledger records only when they are participants.
- Direct client inserts into the canonical event table are not granted. Event writes must be implemented in authenticated server-side workflows using server-only credentials or narrowly scoped database functions.
- The secret/service-role key must never enter browser code or a `NEXT_PUBLIC_*` variable.

## SECURITY DEFINER functions and accepted advisor warnings

Audited 14 Dec 2026 (roadmap task 2). Seven `SECURITY DEFINER` functions are callable by signed-in users on purpose, because the app calls them with the user's own session: `admin_approve_owner_application`, `admin_list_open_disputes`, `admin_list_pending_owner_applications`, `admin_resolve_dispute_for_owner`, `admin_resolve_dispute_for_student`, `create_pending_subscription`, and `toggle_meal_pause`. Supabase advisor lint 0029 flags them; this warning is accepted, and each function carries a database comment saying so.

Why it is safe: every one of them requires `auth.uid()`, pins `search_path` to empty, uses no dynamic SQL, and checks the trusted `profiles.role` (admin functions) or ownership of the row (`toggle_meal_pause`, `create_pending_subscription`). `anon` has no EXECUTE on any of them. Edge-only functions (`claim_meal_reminder_delivery`, `get_due_meal_reminder_recipients`, `get_meal_reminder_vapid_private_key`, `mark_meal_reminder_delivery`, `validate_meal_reminder_cron_secret`) are executable only by `service_role`.

Verified with 18 rolled-back attack attempts as anonymous, logged-out, student, and owner callers (all rejected with the expected error), plus privilege checks: `authenticated` cannot update `profiles.role` and cannot insert, update, or delete `meal_ledger_events`.

Other accepted advisor notes:

- `meal_reminder_deliveries` has RLS enabled with no policies on purpose: only the service role may touch it.
- **Leaked-password protection** is a Supabase Pro-plan feature and this project is on the Free plan. As a substitute, `signUpAction` checks new passwords against Have I Been Pwned using k-anonymity (`lib/auth/password-policy.ts`); it fails open if that service is unreachable. The advisor warning stays until the project moves to Pro and the dashboard toggle is switched on.
- **No admin account exists yet.** The `profiles` table currently holds only students and mess owners. The first admin must be created by a trusted manual database change; nobody can self-promote.

## RLS audit (Task 8)

`supabase/tests/rls_audit.sql` is the repeatable audit. It is one `DO` block that checks structure (RLS on every table, no anonymous write privileges, anonymous read limited to listing columns, no stored `end_date`, ledger tables not writable by API roles, every `SECURITY DEFINER` function pins `search_path`, internal and reminder functions not executable by API roles, the QR bucket limits size and image types) and behaviour as each actor (signed out, student A and B, owner A and B, a temporarily promoted admin): table isolation, role-escalation attempts, cross-mess writes, direct ledger and dispute writes, push-subscription upsert and delete, owner activation, payment-details saving, QR uploads, admin approval and dispute resolution. Everything rolls back; the result is read from the final error message (`RLS_AUDIT total=261 failed=0`).

Bugs the audit found and the migrations that fixed them (all applied 15 Dec 2026):

- `rls_audit_hardening`: `push_subscriptions` had policies but no grants, so reminders could not be enabled; anonymous visitors could read every approved mess's UPI id and phone numbers (anonymous column grant now excludes them, and `nearby_messes` is signed-in only); the unused direct `INSERT` grant on `disputes` was removed.
- `fix_save_mess_payment_details_permissions`: owners lack column UPDATE on payment fields, so the invoker function failed for everyone. It is now a private definer function behind a public invoker wrapper, with input validation.
- `fix_admin_functions_and_messes_insert_policy`: all five admin functions used a variable called `current_role`, a reserved SQL keyword, so they compared the database role to `'admin'` and rejected even real admins. Fixed with a `v_caller_role` variable. The `messes` insert policy also recursed (42P17) and now uses the owner helper function. `push_subscriptions` got a table-level SELECT because upserts read `excluded.*` columns; RLS still limits rows to the student's own.

Known and deliberately left for later: old payment-QR files in storage cannot be deleted by owners and accumulate; `get_mess_rating_summary` and `get_top_rated_approved_messes` are reachable only by signed-in users.

## Time and subscription accounting

- Store timestamps as UTC `timestamptz`.
- Interpret meal service days and cutoffs in `Asia/Kolkata`.
- Enforce cutoffs using database/server time, not a client-provided timestamp.
- Do not store a subscription `end_date`. The future single-source-of-truth calculation must account for entitlement, served meals, pauses, and mess availability.

The schema and student pause cutoff RPC are implemented. Pure progress and projected end-date calculations are in `lib/ledger/subscription.ts`; they take a server-supplied IST `asOfDate`, count distinct served slots, and project remaining entitlement through weekly availability while retaining paused meals as owed. The helper does not persist `end_date` and feeds the student dashboard's progress panel. Owner served marking and admin dispute resolution are implemented. Scheduled-slot generation and owner not-served marking are implemented; the student no-show entitlement rule remains separate feature increments.

## Automatic approval and trust (Task 8b)

Migration `20261216054056_auto_approval_and_rating_trust.sql`. New public RPCs: `become_mess_owner(p_mess_name, p_phone_number, p_upi_id)` and `get_mess_listing_gaps(p_mess_id)` (owner only; `null` for anyone else). Everything that changes `messes.status` is a private `SECURITY DEFINER` function that API roles cannot execute. The audit (`supabase/tests/rls_audit.sql`, now 254 checks) covers instant sign-up, rejected inputs, hidden pending messes, the checklist, auto-approval, the subscriber cap, suspension at ten reviews, subscriber access to a suspended mess, reinstatement, and that a banned mess is never reinstated.

Known limits: a suspended mess cannot gain new subscribers, so it can only recover through reviews from students who already subscribed; there is no admin screen yet to override a suspension or ban (use a manual SQL update for now). Rating manipulation is limited because only students with an active or completed subscription (activated by the owner after payment) can review.

## Migration discipline

Every migration recorded in the live Supabase project has a matching file under `supabase/migrations`. Those files are the schema source of truth, and each file's version number equals the version recorded in `supabase_migrations.schema_migrations` (reconciled 14 Dec 2026). New schema changes must be added as new timestamped migrations, verified with SQL checks and Supabase advisors, and committed with generated database types. After applying a migration, name the committed file with the exact version the database recorded so history never drifts.

## Later phases (8–20), as of 14 Dec 2026

- **Owner onboarding (Task 8b, 16 Dec 2026):** `/apply-owner` calls `become_mess_owner` (private definer function behind a public invoker wrapper). It requires the `student` role, validates the details, records an `approved` `owner_applications` row, sets the role to `mess_owner` and creates a `pending` mess. Triggers on `messes`, `mess_plans` and `mess_meal_settings` call `private.try_auto_approve_mess`, which sets `approved` as soon as `private.mess_listing_gaps` is empty. Trust is then rating-based: `reviews` has an AFTER INSERT trigger (`private.evaluate_mess_trust`) that moves a mess to `suspended` when it has 10+ reviews averaging under 2.5 and back to `approved` at 3.0 or better. `suspended` messes are invisible to anonymous users, discovery and new subscribers; current subscribers can still read the mess, its meal settings and its menu (`private.is_subscriber_of_mess`). While a mess has fewer than 3 reviews it may hold at most 5 live subscriptions (active, or pending created in the last 7 days). `banned` stays a manual admin state. The admin dashboard now only handles disputes and any legacy pending applications.
- **Manual UPI subscriptions:** a student creates a pending subscription; the owner verifies the transfer outside the app and activates the exact request through an RPC that checks owner, mess, student, plan, and pending state. Activation does not create scheduled meal slots.
- **Admin dispute resolution (Phase 18):** `admin_list_open_disputes`, `admin_resolve_dispute_for_student` (appends a `DISPUTE_ADJUSTMENT` credit), and `admin_resolve_dispute_for_owner` (appends `OWNER_MARKED_SERVED`). Each function checks the caller's trusted admin role; history is never edited.
- **Reviews and ratings (Phase 19):** the `reviews` table plus `get_mess_rating_summary` and `get_top_rated_approved_messes` feed discovery cards and the "top rated" fallback. Fixed 14 Dec 2026 (roadmap task 3): signed-in users previously had no table privileges on `reviews`, so submitting reviews and the discovery listing failed. Reads are now limited to the author's own rows, inserts to the four columns a student supplies, and both RPCs read ratings through the aggregate-only `private.mess_rating_stats` helper (no reviewer identity, no comments).
- **Push on shared devices (Task 12):** a push endpoint belongs to a browser, not a student. `public.save_push_subscription` (invoker wrapper over a private definer function, student role only, validates the endpoint and keys) moves the endpoint to the signed-in student and deletes the previous owner's row, so the previous student stops receiving reminders there. Student sign-out removes this device's subscription first (best effort, `components/auth/sign-out-form.tsx`), and the opt-in card shows "enabled" only when the server says the signed-in student owns the endpoint (`isPushSubscriptionActive`). Direct table writes stay locked to a student's own rows.
- **Push reminders (Phase 20):** `push_subscriptions` and `meal_reminder_deliveries`; the `meal-reminders` Edge Function runs every five minutes from Supabase Cron (`pg_cron` + `pg_net`), selects meals about two hours before cutoff in `Asia/Kolkata`, claims deliveries idempotently, and deletes endpoints that return 404/410. The VAPID private key and cron secret live in Supabase Vault. The client side is `public/sw.js` and `app/manifest.ts`.

## Roles and onboarding

New Auth users are created as students. Promoting a user to `mess_owner` or `admin` must be an explicit trusted administrative operation after verification. Do not allow self-service role changes or role claims from editable user metadata.