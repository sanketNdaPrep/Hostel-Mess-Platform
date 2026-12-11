# Hostel Mess Platform

A hostel mess and tiffin discovery platform for students and mess owners. The product's core is a two-way verified Meal Ledger for breakfast, lunch, and dinner.

> **Project status:** foundation stage. The existing home page is a connectivity placeholder, not the finished product UI.

## Stack

- Next.js 14 App Router
- React 18 and TypeScript (strict)
- Supabase PostgreSQL, Auth, RLS, and SSR clients
- Vercel deployment

## Supabase project

- Project: `hostel-mess-platform`
- Ref: `grrwawuqospxsulwiavy`
- Region: `ap-southeast-1`

The database already had `profiles`, `messes`, `subscriptions`, and a legacy `meal_ledger` table. The foundation adds mess plans, per-meal settings, structured weekly menus, a delivery-radius field, an append-only event ledger, and persistent disputes.

### Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Add the project URL and **publishable key** from the Supabase dashboard.
4. Run `npm run dev`.
5. Run `npm run build` before proposing or merging application changes.

Only publishable keys belong in public application configuration. A Supabase secret/service-role key must remain server-only and must never use a `NEXT_PUBLIC_*` variable.

### Database migrations

The live database has the following migration history. The matching SQL files are committed under `supabase/migrations`:

1. `20261211134116_hostel_mess_platform_foundation.sql`
2. `20261211134156_harden_default_grants_and_profile_timestamps.sql`
3. `20261211134231_index_remaining_foreign_keys.sql`\n4. `20261211000400_mess_discovery_location_menu_radius.sql`

The schema migrations preserve the legacy tables and add the canonical event ledger, plans, per-meal settings, disputes, and the normalized weekly menu. The legacy `meal_ledger` table remains for compatibility; new meal activity must use `meal_ledger_events`. Never add a stored subscription `end_date`: expiry must be derived from meal entitlement and ledger activity by a single server/database source of truth.

## Product invariants

- Students can pause a specific meal only before the configured server-side cutoff.
- Owners cannot mark a student as served when that meal was paused.
- A meal is settled only when student intent and owner action agree.
- Meal history is append-only. Corrections and dispute resolutions append events; they do not rewrite history.
- All cutoff decisions use PostgreSQL/server time. Persist timestamps in UTC and use `Asia/Kolkata` for local service-day rules and display.
- User-editable Auth metadata must never grant owner or admin privileges.

## Important next work

The schema foundation is in place, but workflows are not yet implemented. Authentication/session refresh, trusted role provisioning, subscription activation, scheduled meal-slot generation, cutoff-enforced pause/serve functions, end-date calculation, and full dispute resolution need their own tested features. See [docs/DEVELOPMENT_CHECKLIST.md](docs/DEVELOPMENT_CHECKLIST.md).

## Repository

This repository is the source of truth for the Hostel Mess Platform. Do not build unrelated projects in this repository.
