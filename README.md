# Hostel Mess Platform

A hostel mess and tiffin discovery platform for students and mess owners. The product's core is a two-way verified Meal Ledger for breakfast, lunch, and dinner.

> **Project status (14 Dec 2026):** deployed on Vercel with a Supabase backend. Implemented: authentication and roles, owner applications with admin approval, mess discovery (filters, nearby search, ratings), manual-UPI subscription requests with owner activation, student pause/unpause, owner served verification with automatic disputes, admin dispute resolution, reviews and ratings, and web-push meal reminders. Still open: automated tests and CI, and a security/privacy hardening pass. See [docs/DEVELOPMENT_CHECKLIST.md](docs/DEVELOPMENT_CHECKLIST.md).

## Stack

- Next.js 16 App Router (`16.5.1`); session refresh runs in `proxy.ts`
- React 19 and TypeScript (strict); Zod 4 for server-side input validation
- Tailwind CSS 3.4.17 with `tailwindcss-motion`; Motion for React interactions; Radix Dialog; Lucide icons
- Supabase PostgreSQL, Auth, RLS, Storage, Edge Functions, Cron, and `@supabase/ssr`
- `web-push` for browser push notifications
- Vercel deployment from `main`

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Public landing page |
| `/register`, `/login`, `/auth/callback` | Email/password sign-up and sign-in, PKCE email confirmation |
| `/student-dashboard` | Subscription progress, weekly ledger, pause/resume, discovery, reviews, push opt-in |
| `/owner-dashboard` | Mess settings, payment setup, pending payments, next-meal verification |
| `/apply-owner` (`/owner-pending` redirects here) | Instant owner sign-up; the mess goes live automatically once the setup checklist is complete |
| `/admin-dashboard` | Owner application approval and dispute resolution |
| `/access-denied` | Role/access failure page |

## Supabase project

- Project: `hostel-mess-platform`
- Ref: `grrwawuqospxsulwiavy`
- Region: `ap-southeast-1`

The database includes profiles, mess listings, plans, per-meal settings, structured weekly menus, subscriptions, a legacy meal ledger, the canonical append-only event ledger, disputes, owner applications, reviews, push subscriptions, and reminder delivery records.

### Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Add the project URL and **publishable key** from the Supabase dashboard.
4. Set `NEXT_PUBLIC_SITE_URL=http://localhost:3000` for local email confirmation callbacks.
   Optionally set `NEXT_PUBLIC_SENTRY_DSN` to report errors to Sentry (leave empty to disable).
5. In Supabase Auth URL Configuration, allow the local callback (`http://localhost:3000/auth/callback`) and production callback (`https://hostel-mess-platform.vercel.app/auth/callback`).
6. Run `npm run dev`.
7. Run `npm test` (Vitest, ledger math and IST helpers) and `npm run build` before proposing or merging application changes.

Only publishable keys belong in public application configuration. A Supabase secret/service-role key must remain server-only and must never use a `NEXT_PUBLIC_*` variable.

## Authentication and roles

- Email/password sign-up and sign-in use Next.js Server Actions.
- Supabase sessions are stored and refreshed through `@supabase/ssr` cookies; `proxy.ts` validates the user with `auth.getUser()`.
- The PKCE callback exchanges the email confirmation code for a server session.
- `/student-dashboard`, `/owner-dashboard`, and `/admin-dashboard` repeat a trusted database role check on the server; a session cookie alone is never enough.
- Every new profile is created as `student`. Owner registration records only an informational signup intent. A user becomes `mess_owner` only when an administrator approves their owner application.

## Database migrations

Every migration recorded in the live database has a matching file under `supabase/migrations` with the identical version number. This was reconciled on 14 Dec 2026: four files were renamed to the recorded versions, and `admin_dispute_resolution` and `reviews_and_mess_ratings` (applied earlier but never recorded) were added to the history without re-running their SQL.

**Rule for new migrations:** after applying a migration (Supabase MCP `apply_migration` or the dashboard), name the committed file with the exact version the database recorded, so the repo and live history never drift again.

The legacy `meal_ledger` table remains for compatibility; new meal activity must use `meal_ledger_events`. Never add a stored subscription `end_date`: expiry must be derived from meal entitlement and ledger activity by a single server/database source of truth.

## Product invariants

- Students can pause a specific meal only before the configured server-side cutoff.
- If an owner marks a student served after the student paused the meal, the database transaction records `OWNER_MARKED_SERVED`, creates an OPEN dispute, and appends `DISPUTE_OPENED`.
- A meal is settled only when student intent and owner action agree.
- Meal history is append-only. Corrections and dispute resolutions append events (`DISPUTE_ADJUSTMENT`, `OWNER_MARKED_SERVED`); they do not rewrite history.
- All cutoff decisions use PostgreSQL/server time. Persist timestamps in UTC and use `Asia/Kolkata` for local service-day rules and display.
- User-editable Auth metadata must never grant owner or admin privileges.

## Remaining work

- Student no-show handling (owner "not served" means the mess failed to serve and is credited back; a student who simply does not turn up is not modelled).
- Automated database tests (RLS, cutoffs, concurrency, disputes) and a CI workflow. Ledger math and IST date helpers are covered by `npm test`.
- Security hardening: the RLS audit is done (`supabase/tests/rls_audit.sql`, re-run it after schema changes). Supabase's built-in leaked-password protection needs the Pro plan, so sign-up checks Have I Been Pwned in the app instead. No admin account exists yet; the first one must be created by a trusted manual database change (procedure in `CLAUDE.md`). Until then the admin dashboard cannot be used and owner applications cannot be approved.
- Manual UPI is not a payment gateway: there is no automated reconciliation, refund, or payout flow.

## Repository

This repository is the source of truth for the Hostel Mess Platform. Do not build unrelated projects in this repository.
