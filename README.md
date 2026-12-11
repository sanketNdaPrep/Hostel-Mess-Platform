# Hostel Mess Platform

A Next.js application for a hostel mess meal-ledger and discovery platform, backed by Supabase.

## Tech stack

- Next.js 14 (App Router)
- React 18 and TypeScript
- Supabase JavaScript client with `@supabase/ssr`

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local `.env.local` file in the project root:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

## Supabase

The app uses the Supabase SSR helpers in `utils/supabase/server.ts` and `utils/supabase/client.ts`. The home page currently attempts to read the `messes` table, so that table and its access policies must exist in the connected Supabase project for the query to succeed.

Use only the public/anon key in `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Never expose a Supabase service-role key in browser code or commit secrets to this repository.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |

## Project status

This repository is the source of truth for the Hostel Mess Platform. Update this document as the app's features, setup requirements, and deployment workflow evolve.
