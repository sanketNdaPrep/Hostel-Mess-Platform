# Hostel Mess Platform

A hostel mess and tiffin discovery platform for students and mess owners. The product's core is a two-way verified Meal Ledger for breakfast, lunch, and dinner.

> **Project status:** database foundation, authentication/session protection, and the first student mess-discovery experience are implemented. Subscription and meal operations remain separate upcoming features.

## Stack

- Next.js 14 App Router
- React 18 and TypeScript (strict)
- Supabase PostgreSQL, Auth, RLS, and `@supabase/ssr`
- Vercel deployment

## Supabase project

- Project: `hostel-mess-platform`
- Ref: `grrwawuqospxsulwiavy`
- Region: `ap-southeast-1`

The database includes profiles, mess listings (including dietary category and HTTPS cover-image metadata), plans, per-meal settings, structured weekly menus, subscriptions, a legacy meal ledger, the canonical append-only event ledger, and disputes.

### Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Add the project URL and **publishable key** from the Supabase dashboard.
4. Set `NEXT_PUBLIC_SITE_URL=http://localhost:3000` for local email confirmation callbacks.
5. In Supabase Auth URL Configuration, allow the local callback (`http://localhost:3000/auth/callback`) and production callback (`https://hostel-mess-platform.vercel.app/auth/callback`).
6. Run `npm run dev`.
7. Run `npm run build` before proposing or merging application changes.

Only publishable keys belong in public application configuration. A Supabase secret/service-role key must remain server-only and must never use a `NEXT_PUBLIC_*` variable.

## Authentication and roles

- Email/password sign-up and sign-in use Next.js Server Actions.
- Supabase sessions are stored and refreshed through `@supabase/ssr` cookies.
- The PKCE callback exchanges the email confirmation code for a server session.
- Middleware protects `/student-dashboard` and `/owner-dashboard`; it validates the user with `auth.getUser()` and reads the trusted role from `profiles`.
- Server dashboard pages repeat the role check as defense in depth.
- Every new profile is created as `student`. Owner registration records only an informational signup intent; it does not grant privileges. A trusted administrator must promote the profile to `mess_owner` before owner routes are available.

## Database migrations

The live database has four migrations recorded. Matching SQL files are committed under `supabase/migrations`:

1. `20261211134116_hostel_mess_platform_foundation.sql`
2. `20261211134156_harden_default_grants_and_profile_timestamps.sql`
3. `20261211134231_index_remaining_foreign_keys.sql`
4. `20261211000400_mess_discovery_location_menu_radius.sql`
5. `20261211153337_mess_discovery_metadata.sql`

The legacy `meal_ledger` table remains for compatibility; new meal activity must use `meal_ledger_events`. Never add a stored subscription `end_date`: expiry must be derived from meal entitlement and ledger activity by a single server/database source of truth.

## Product invariants

- Students can pause a specific meal only before the configured server-side cutoff.
- Owners cannot mark a student as served when that meal was paused.
- A meal is settled only when student intent and owner action agree.
- Meal history is append-only. Corrections and dispute resolutions append events; they do not rewrite history.
- All cutoff decisions use PostgreSQL/server time. Persist timestamps in UTC and use `Asia/Kolkata` for local service-day rules and display.
- User-editable Auth metadata must never grant owner or admin privileges.

## Remaining work

Authentication and the first student discovery UI are in place. Discovery is served from the protected `/student-dashboard` route, reads approved messes and active INR plans on the server, and filters by dietary category and maximum starting price. Cover images and food type are optional listing metadata; listings without them remain honest placeholders. Numeric ratings are not shown because a review/rating system does not exist yet. Trusted owner verification/promotion, owner listing management/image uploads, subscription activation, scheduled meal-slot generation, cutoff-enforced pause/serve functions, end-date calculation, and dispute resolution still need their own tested feature increments. See [docs/DEVELOPMENT_CHECKLIST.md](docs/DEVELOPMENT_CHECKLIST.md).

## Repository

This repository is the source of truth for the Hostel Mess Platform. Do not build unrelated projects in this repository.