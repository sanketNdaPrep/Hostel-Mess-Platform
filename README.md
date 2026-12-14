# Hostel Mess Platform

A hostel mess and tiffin discovery platform for students and mess owners. The product's core is a two-way verified Meal Ledger for breakfast, lunch, and dinner.

> **Project status:** database foundation, authentication, student discovery, student pause controls, subscription ledger projection, and the first owner meal-verification dashboard are implemented. Subscription activation and scheduled-slot generation remain separate upcoming features.

## Stack

- Next.js 14 App Router
- React 18 and TypeScript (strict)
- Tailwind CSS 3.4.17 with `tailwindcss-motion`; Motion for React interactions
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

The live database has ten migrations recorded. Matching SQL files are committed under `supabase/migrations`, including the student pause RPC, owner served-verification RPC, and owner-scoped profile read policy.

The legacy `meal_ledger` table remains for compatibility; new meal activity must use `meal_ledger_events`. Never add a stored subscription `end_date`: expiry must be derived from meal entitlement and ledger activity by a single server/database source of truth.

## Product invariants

- Students can pause a specific meal only before the configured server-side cutoff.
- If an owner marks a student served after the student paused the meal, the database transaction records `OWNER_MARKED_SERVED`, creates an OPEN dispute, and appends `DISPUTE_OPENED`.
- A meal is settled only when student intent and owner action agree.
- Meal history is append-only. Corrections and dispute resolutions append events; they do not rewrite history.
- All cutoff decisions use PostgreSQL/server time. Persist timestamps in UTC and use `Asia/Kolkata` for local service-day rules and display.
- User-editable Auth metadata must never grant owner or admin privileges.

## Remaining work

The student dashboard shows the active subscription projection, weekly ledger, pause/resume controls, and mess discovery. The owner dashboard shows the next configured service, real scheduled headcount excluding paused students, and per-student served verification; marking a paused meal served automatically opens a dispute. Both dashboards now have layout-matched Skeleton loading states, polished empty/error panels, reduced-motion-aware Motion entrances and list transitions, and card fade presets via `tailwindcss-motion`. Subscription activation, scheduled-slot generation, owner-not-served marking, and dispute resolution still require separate implementation and testing. Numeric ratings are not shown because a review/rating system does not exist yet. See [docs/DEVELOPMENT_CHECKLIST.md](docs/DEVELOPMENT_CHECKLIST.md).

## Repository

This repository is the source of truth for the Hostel Mess Platform. Do not build unrelated projects in this repository.
<!-- Connector check: Claude session verified read/commit/push access on 2026-12-14. -->
