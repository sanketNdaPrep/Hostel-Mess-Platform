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

## Ledger event model

The canonical event stream currently accepts:

- `SCHEDULED`
- `STUDENT_PAUSED`
- `OWNER_MARKED_SERVED`
- `OWNER_MARKED_NOT_SERVED`
- `DISPUTE_OPENED`
- `DISPUTE_ADJUSTMENT`

A slot is identified by subscription, service date, and meal type. Events are ordered by the database-generated `event_no`; client time is not authoritative. Update, delete, and truncate are blocked on the canonical event table, including for the service role. Use compensating events for corrections.

## Authentication and route protection

- Email/password sign-up and sign-in execute through Next.js Server Actions and the server-side Supabase client.
- The `@supabase/ssr` middleware adapter reads all request cookies, writes refreshed cookies to both the forwarded request and response, and calls `auth.getUser()` to validate sessions.
- The PKCE email confirmation callback exchanges the one-time code for a cookie-backed session.
- `/student-dashboard` requires a matching `profiles.role = 'student'`; `/owner-dashboard` requires `profiles.role = 'mess_owner'`.
- Dashboard server components repeat the database role check. A cookie/session alone is not sufficient for authorization.
- The requested account type from signup metadata is informational only. New profiles remain `student` until a trusted administrator promotes them. Do not use `raw_user_meta_data` to authorize access.

## Security model

- RLS is enabled on every public table.
- Anonymous access is read-only and limited to approved listings, active plans, public meal settings, and approved-mess weekly menus.
- Authenticated profile access is self-scoped. The profile role cannot be updated by the user-facing profile grant.
- Mess owners can manage only their own listings, plans, and meal settings, subject to a trusted `mess_owner` role.
- Students and owners can read subscriptions and ledger records only when they are participants.
- Direct client inserts into the canonical event table are not granted. Event writes must be implemented in authenticated server-side workflows using server-only credentials or narrowly scoped database functions.
- The secret/service-role key must never enter browser code or a `NEXT_PUBLIC_*` variable.

## Time and subscription accounting

- Store timestamps as UTC `timestamptz`.
- Interpret meal service days and cutoffs in `Asia/Kolkata`.
- Enforce cutoffs using database/server time, not a client-provided timestamp.
- Do not store a subscription `end_date`. The future single-source-of-truth calculation must account for entitlement, served meals, pauses, and mess availability.

The current schema stores the needed settings and history, but the cutoff RPCs, scheduled-slot generation, progress/end-date view or function, and resolution transaction are **not yet implemented**. Build and test those as separate feature increments.

## Migration discipline

The live Supabase project has four migrations recorded. Their matching files under `supabase/migrations` are the schema source of truth. New schema changes must be added as new timestamped migrations, applied to a development/test environment first when available, verified with SQL checks and Supabase advisors, and committed with generated database types.

## Roles and onboarding

New Auth users are created as students. Promoting a user to `mess_owner` or `admin` must be an explicit trusted administrative operation after verification. Do not allow self-service role changes or role claims from editable user metadata.