CLAUDE.md — Hostel Mess Platform

A meal ledger and discovery platform for hostel messes. Read this file first in every session.

Stack
Next.js 14.2 (App Router) · React 18 · TypeScript · Supabase (@supabase/ssr and @supabase/supabase-js) · Tailwind CSS · deploy on Vercel.

Where things are
app/ — pages and layouts (App Router). The folder structure here IS the URL structure.
utils/supabase/client.ts — Supabase client for browser (client components).
utils/supabase/server.ts — Supabase client for the server (server components, route handlers, server actions).

Commands
npm run dev — run locally
npm run build — must pass before anything is pushed
No test runner yet.

Hard Rules & Domain Logic
- Never change the Supabase client files in utils/supabase/ unless I ask for exactly that.
- No route changes: do not rename or move anything under app/ unless I ask.
- Secrets: never put keys, passwords or .env values in code, commits or chat. Use environment variables.
- Database changes (tables, policies, RLS) are written as SQL migration files in supabase/migrations/ and shown to me first. Every new table gets Row Level Security on.
- Auth and data access stay server-side where possible.
- Install packages only when needed, and tell me which and why.
- **Meal Ledger Core**: Never store a subscription end date directly. Always calculate it dynamically from the meal_ledger table.
- **Cutoff Times**: Meal skip/resume cutoffs MUST be enforced using server-side time, never client-side browser time.
- **Styling**: Use Tailwind CSS for all styling. Mobile-first approach.

How we work
- One change at a time. After each one: run npm run build, report plainly what changed, then wait for me to say "NEXT".
- Before a big task, tell me what you understood and what you will do, and wait for my OK.
- Write short, clear code with comments in simple English. 
- Commit with a clear message and push to main. Vercel deploys from main.

Known gaps / TODO
- Only a starter app exists. Pages for meals, ledger and discovery are still to be built.
