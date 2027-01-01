# CLAUDE.md — Hostel Mess & Tiffin Discovery Platform

This file is the source of truth for how you work on this project. Read it fully at the start of every session and follow it strictly.

---

## 1. Mission & USP

### Mission
Build a **Hostel Mess & Tiffin discovery platform** where students find, subscribe to, and manage mess/tiffin services near their hostel, and where mess owners run their service with fewer disputes and less paperwork.

### Core USP: The Meal Ledger (two-way verification)
The Meal Ledger is the heart of the product. Every meal is a record that both sides can see and verify.

**Meals tracked:** Breakfast, Lunch, Dinner.

**Student side**
- A student can **pause** any meal for a given date **before the server-side cutoff time**.
- After the cutoff, the pause request is rejected by the server. No exceptions.

**Mess owner side**
- A mess owner can mark a student as **"Served"** for a meal on a date.
- Owners can mark a scheduled meal as served. If the student paused the meal, marking it served must automatically open a dispute.

**Two-way verification**
- A meal is only fully settled when both the student's intent and the owner's action are recorded and agree.
- Any mismatch must be surfaced and can be raised as a **dispute**.

**Subscription end-dates are NEVER stored directly**
- There is **no** `end_date` column on subscriptions.
- The end date is **always dynamically calculated from the ledger**: start date + purchased meal entitlement, extended by paused meals, reduced by consumed meals.
- Implement this as a Postgres view/function and/or a server-side helper, and use that single source for every screen.

**Disputes must be logged**
- Disputes are persistent records: who raised it, ledger entry, reason, status, resolver, timestamps.
- Resolving a dispute never edits history. It appends a new ledger adjustment entry.

---

## 2. Tech Stack & Environment

| Layer | Choice |
|---|---|
| Framework | Next.js 16.5.1 (App Router) |
| UI | React 19, TypeScript (strict) |
| Backend / DB | Supabase (PostgreSQL, Auth, RLS) |
| Hosting | Vercel (auto-deploys from `main`) |
| Local Environment | `C:\Users\acer\Projects\Hostel-Mess-Platform` |

### Your Toolkit (MCP Connectors)
You have access to the following tools. You MUST use them:
1. **Desktop Commander**: Use this to read/edit local files, run terminal commands (`npm run build`), and use local Git to commit/push.
2. **Supabase MCP**: Use to query the live DB, check schema, and verify RLS.
3. **Vercel MCP**: Use to check deployment logs and ensure builds turn green.
4. **Context7 MCP**: Use to fetch the latest Next.js 16, Supabase, and Tailwind documentation.

### Architecture principles
- **Server is the source of truth** for time, cutoffs, extensions, and end-dates.
- **Database enforces security** through RLS; the UI is never the only guard.
- **Ledger is append-only.** History is corrected by adding entries, not editing.
- Keep business logic in small, testable, pure functions under `/lib/ledger`.

---

## 3. Design System & Animation

- **UI library:** `shadcn/ui` for accessible, pre-built components. Add via CLI.
- **Icons:** `Lucide React` only.
- **Styling:** Tailwind CSS, **mobile-first** (~375px screen first).
- **Animations:** `motion` for React interactions and `tailwindcss-motion` for simple CSS effects. Respect `prefers-reduced-motion`.
- **Tailwind compatibility:** keep Tailwind CSS pinned at `3.4.17` while using `tailwindcss-motion@1.1.1`; verify plugin compatibility before upgrading the Tailwind patch version.
- **Complex UI:** Use the **21st.dev Magic MCP** to generate complex UI cards, then adapt to design tokens.
- **Accessibility:** Keyboard-navigable, proper labels, tap targets of at least 44px on mobile.
- **States:** Every data-driven view needs loading, empty, and error states.

---

## 4. Coding Rules (Strict)

### TypeScript
- **No `any` types.** Use strict TypeScript. Prefer `unknown` plus narrowing.
- Use generated Supabase types for all DB access.

### Server-side logic
- **Cutoff times and meal extensions MUST be calculated on the server.**
- Use Postgres `now()`, never `Date.now()` on the client.
- Store timestamps in UTC. Apply `Asia/Kolkata` (IST) only when computing "which day" and displaying.
- Validate all inputs on the server. Never trust client-supplied times.

### Supabase & RLS
- **Every new table MUST have RLS enabled** in the same migration that creates it. Default deny.
- Students can only read/write their own rows. Owners can only access rows for their own mess.
- The `service_role` key is **server-only**. Never expose via `NEXT_PUBLIC_*`.
- After schema changes, regenerate types.

### Authentication and roles
- Email/password sign-up and sign-in are implemented as Next.js Server Actions.
- Session cookies and refresh are handled through `@supabase/ssr`; the Next.js `proxy.ts` entrypoint refreshes sessions with `auth.getClaims()` (and validates admin sessions with `auth.getUser()`).
- `/student-dashboard` requires database role `student`; `/owner-dashboard` requires `mess_owner`.
- Dashboard pages also verify the role server-side.
- Any route that checks the session must be in the `proxy.ts` matcher so the session cookie is refreshed. `requireRole` uses `getClaims()` for student/owner and `getUser()` for admin.
- Every signup creates a `student` profile. Owner signup intent is informational only and never grants privileges.
- Promotion to `admin` is a trusted manual database change only. Promotion to `mess_owner` happens only inside the validated database function `become_mess_owner` (it rechecks the caller is a `student`, validates the details and creates the pending mess); there is no other path except the legacy admin approval. Never authorize from `raw_user_meta_data`.

### Ledger rules
- The ledger table is **append-only**: no `UPDATE` or `DELETE` policies for normal roles.
- Corrections and dispute resolutions are new entries that reference the adjusted entry.

### General code quality
- **Never read files from disk at runtime** (`fs.readFileSync`, `process.cwd()` paths into `public/`). Vercel's functions do not contain `public/`, so it works locally and in the build but crashes live (this took the home page down once). Embed small assets as text (see `lib/seo/logo-data.ts`) or load them with `next/image` / a URL.
- Prefer Server Components; use Client Components only when interactivity requires it.
- Mutations go through Server Actions with auth checked at the start.
- No secrets in code / Git. Keep `.env*` files out of Git.

---

## 5. Workflow Rule: The "NEXT" Rule

**Do not build the whole app at once.** We work feature by feature.

For each feature:
1. State briefly what you're about to build and which files/tables it touches.
2. Build only that feature.
3. Run `npm run build` locally using Desktop Commander.
4. If the build passes, commit and push to `main`.
5. Check Vercel via MCP to ensure the deployment turns green.
6. Report in 2-4 lines: what was done, what was pushed, and anything the user must do manually.
7. **STOP and wait for the user to say "NEXT".**

### Suggested feature order
1. Project scaffold, Tailwind, shadcn/ui, Supabase clients, env setup
2. Auth and roles (student / owner)
3. Mess and tiffin listings and discovery (student discovery page implemented)
4. Subscriptions and plans
5. Meal Ledger core: schema, RLS, append-only entries
6. Student pause flow with server-side cutoff
7. Owner "Served" marking
8. Dynamic end-date calculation (view/function + UI)
9. Dispute logging and resolution
10. Polish: animations, empty/error states, accessibility pass

---

## 6. Definition of Done (per feature)

- [ ] Works on a mobile viewport first, then desktop
- [ ] No `any`, no TS errors, no lint errors
- [ ] Any new table has RLS enabled with explicit policies
- [ ] Time-sensitive logic runs on the server
- [ ] Loading, empty, and error states handled
- [ ] `npm run build` passes
- [ ] Committed with a `feat:` message and pushed to `origin main`
- [ ] Stopped and waiting for "NEXT"

---

## 7. Communication Style

- Be concise and plain. Explain unfamiliar concepts in simple terms.
- Flag risks (security, data loss, irreversible migrations) before acting.
- Never claim something was built, tested, or pushed unless it actually was.

---

## 8. Current Foundation State (2026-12-14)

### Connected project
- Supabase project ref: `grrwawuqospxsulwiavy` (`hostel-mess-platform`).
- Matching schema migrations are tracked in `supabase/migrations`.
- Current database types are in `types/database.ts`; regenerate after every schema change.
- Every migration recorded in the live database has a matching file in `supabase/migrations` with the exact recorded version. After applying any migration, name the committed file with the version the database recorded.

### Canonical tables and rules
- `meal_ledger` is a legacy table retained for compatibility. Do not add new writes to it.
- `meal_ledger_events` is the canonical append-only event stream. Never update, delete, or truncate it.
- `mess_plans` stores purchasable plan definitions.
- `mess_meal_settings` stores each meal's configured cutoff and availability.
- `mess_weekly_menu` stores menu items by ISO weekday and meal type; approved mess menus are publicly readable and only the owning mess owner can manage them.
- `mess_photos` (kitchen/dining gallery, max 10 per mess) and `mess_dish_photos` (dish library: one picture per normalised dish name, max 200 per mess) hold owner pictures; the public bucket `mess-photos` (3 MB, jpeg/png/webp) stores the files under `{mess_id}/cover|gallery|dishes/`. Only the owning owner can write rows or files; everyone can read pictures of visible messes. `dish_key` is computed by the `lib/menu` helper, which is the single source of truth for name matching. `messes.pricing_note` (max 500 chars) is the owner's "how we count meals" text. Deleting a row does not delete its file: the app deletes the row first, then removes the file best-effort.
- Owner pictures and menu (Task 21, step 4): the owner dashboard has a Menu section (`components/owner/mess-media-panel.tsx` and the forms beside it) for cover, kitchen/dining photos, dish pictures, weekly menu and the pricing note. Browsers shrink and convert pictures to webp (`lib/images/compress.ts`, sizes in `lib/images/resize-plan.ts`) and upload straight to the `mess-photos` bucket; the Server Actions in `app/owner-dashboard/photo-actions.ts` then record rows with the owner's own session (RLS is the guard) and validate paths with `lib/menu/storage-paths.ts`. Dish names are cleaned and matched only through `lib/menu/dish-name.ts`. Shared form helpers live in `components/owner/setup-shared.tsx`. The tsconfig target is `es5`, so build Unicode regexes with `new RegExp(source, 'gu')`, not a `/…/u` literal.
- Menu matching (step 5): `lib/menu/dish-pictures.ts` (`matchDishPictures`) pairs menu lines with the owner's dish pictures by exact normalised name (no fuzzy matching; no picture means text only), and `lib/menu/current-meal.ts` (`pickMenuView`) chooses which meal and weekday a student's menu opens on from `mess_meal_settings` and the IST clock from `getIstDateTime()`. Both are pure and tested. `addDaysToIstDate` and `isoWeekdayOfIstDate` in `lib/ledger/ist.ts` are the shared date helpers for new code.
- Mess detail page (step 6): `/student-dashboard/mess/[id]` (`app/student-dashboard/mess/[id]/`, with its own `loading.tsx` and `error.tsx`) is a server page for students. `lib/discovery/mess-detail.ts` reads the mess, active plans, meal times, weekly menu, kitchen photos, dish library and rating with the student's own session (RLS decides visibility; a failed side query becomes a warning, a failed mess query throws to the error boundary). `components/mess-detail/` renders it: per-meal price comes from `lib/discovery/plan-pricing.ts`, the map link from `lib/discovery/maps.ts`, and the menu opens on `pickMenuView` for the server's IST clock with dishes matched by `buildMenuCells`. Payment fields are fetched only to feed the existing checkout dialog and are never rendered on the page. Discovery cards link to this page.
- `messes.delivery_radius_km` stores the delivery radius in kilometers (greater than 0 and at most 50); latitude and longitude must be supplied together.
- `messes.owner_id` is nullable only for explicitly admin-managed directory imports (`admin_managed = true`); the consistency constraint requires every normal mess to retain a real owner. `directory_listing_id` links an imported mess to its source directory row. The Ranchi import created 100 approved admin-managed messes with no fabricated owners, plans, payment credentials, reviews, or coordinates. Provider onboarding remains `become_mess_owner`: a signed-in student becomes the real owner and receives an owner-linked `pending` mess; the existing setup checklist then auto-approves it.
- `disputes` stores persistent disputes. Resolution must append an adjustment event.
- `owner_applications` is the audit trail of owner sign-ups. New owners are recorded as `approved` by `become_mess_owner`; the older admin approval (`admin_approve_owner_application`) remains only for legacy pending rows.
- `reviews` stores one immutable rating per student per mess; students can read and insert only their own rows, and public ratings come only from the aggregate helper `private.mess_rating_stats`. Never expose `student_id` or review comments publicly. `push_subscriptions` stores student browser push endpoints. `meal_reminder_deliveries` is service-role only (RLS enabled, no client policies).
- Directory phones and map pins (Ranchi import, steps 2-4): `directory_listings.phone` is not readable by `anon` (column grants; signed-in users can read it). `messes.location_precision` is `exact` (decoded from a Google plus code, about 14 m, or placed by an owner) or `approximate` (geocoded from the address); the trigger `messes_reset_location_precision` clears it when a signed-in user moves a pin. Never store Google Places coordinates. 13 listings have exact pins; the rest wait for `scripts/geocode-directory.ts` (run on a person's own computer, OpenStreetMap Nominatim, about 1 request per second), whose `geocode-pins.sql` output only fills messes that have no coordinates. Pure helpers are in `lib/directory` (tested). The student mess page (`/student-dashboard/mess/[id]`) shows an imported listing with `components/mess-detail/directory-details.tsx` (Google rating labelled with the snapshot date, never mixed with platform reviews; call buttons; "listed from public sources, not verified") and `components/mess-detail/mess-map.tsx` (Leaflet 1.9.4 + OpenStreetMap tiles, client-only, loaded near the viewport, no scroll trapping on phones). Imported listings hide plans, the empty menu and the delivery radius (the default radius is not real data).
- Search engine (Ranchi import, step 5, database only): `public.mess_search_index` (one row per mess: name, area, zone, dishes, `tsvector` doc, copied Google rating; no phone or payment data) is kept fresh by triggers on `messes`, `mess_weekly_menu` and `directory_listings` through `private.refresh_mess_search`; signed-in users read it only for messes they can read, nobody writes it through the API. Students search through `public.search_messes` (every typed word must match as a prefix, a synonym such as roti/chapati or tiffin/dabba, or a near-spelling for words of 4+ letters; filters food, min rating, zone, max price, distance; sorts relevance, rating, reviews, distance, name) and `public.search_suggestions` (messes, dishes, areas). Both are `SECURITY INVOKER`, signed-in only (anon is denied), time-free and pure reads. The diet filter uses the stored `food_type`, else a diet read only from text that says it plainly (`diet_inferred = true`); listings with an unknown diet are left out when a diet filter is on (only about a third have one). "Open now" is deferred until hours are structured. Synonym groups live in `private.search_token_query`; change them by migration only.
- Search UI (Ranchi import, step 6): `/student-dashboard/search` (`app/student-dashboard/search/`, with `loading.tsx` and `error.tsx`) is a server page for students; the whole search lives in the address (`q`, `food`, `rating`, `zone`, `lat`, `lng`, `km`, `sort`, `page`) and is read leniently by `lib/discovery/search/params.ts` (`parseSearchParams`, `buildSearchHref`, `toRpcArgs`; bad values fall back to defaults, never an error). `lib/discovery/search/fetch.ts` calls `search_messes` with the student's own session (a failed search shows an inline retry panel, a failed area list only hides the area filter). Pure helpers with tests: `highlight.ts` (bold the typed start of words), `recent.ts` (last 6 searches, kept in the browser's localStorage only), `results.ts` (row mapping, distance text, suggestion grouping). `components/search/` holds the combobox `SearchBox` (suggestions come from `search_suggestions` through the browser client with the student's session; 180 ms debounce; arrow keys, Enter, Escape, Delete removes a recent), `SearchFilterBar` (chips for Veg, Non-veg, Google rating 3.5+/4.0+/4.5+, Near me with 1/3/5/10 km, area and sort menus; every choice changes the address), `SearchResultCard` and `SearchResultsView` (20 per page with Previous/Next links). The search box also sits at the top of the dashboard's Discover section. Ratings on the cards are the Google snapshot, labelled as such, never platform reviews. The price filter exists in the database (`p_max_price_minor`) but has no UI yet, because no mess has plans; add it when owners publish plans.
- My tiffin (self-tracked meals, step 1, database only): `personal_trackers` (one per mess a student tracks: linked `mess_id` or a typed custom `mess_name`, service type, start date, plan size in meals/days/months, `skips_extend_plan`, optional `price_paid_minor`, status `active`/`ended`), `personal_tracker_slots` (one row per weekday and meal the student takes) and `personal_tracker_away` (date ranges or single meals the student is away, with an optional or compulsory reason). This is a private calculator, NOT the verified Meal Ledger: never write to `meal_ledger` or `meal_ledger_events` from it, never show it to owners or admins (RLS: own rows only, writes students only), and always label it "Tracked by you, not verified by the mess" (the calendar says "Eaten (assumed)", never "Served"). No end date is stored; the app calculates it. Rules live in the database: 5 active trackers per student, 200 away entries per tracker, start date within the last year or next 120 days, and a reason of 3+ characters is compulsory for a future date or more than one meal (several days, or all meals); one meal today or in the past needs none (forgotten meals can be marked). Create a tracker with `public.create_personal_tracker` (SECURITY INVOKER, student only); `private.tracker_today()` is the IST date. Plan and steps: project doc `claude/my-tiffin-tracker-plan.md`. The audit section for these tables is at the end of `supabase/tests/rls_audit.sql`.
- My tiffin (step 2, pure maths): `lib/tracker` holds the calculator for the self-tracked meals (no database, no UI, tested under `lib/tracker/__tests__`). `plan.ts` (`resolvePlan`) is the one place that finds the end date; `summary.ts` (`calculateTrackerSummary`: eaten, skipped, left, end date, cost per meal) and `calendar.ts` (`buildTrackerCalendar`: one cell per meal with state eaten/today/upcoming/away/before/after) both use it, so counts and calendar cannot disagree. A meal before today that is not marked away is "eaten (assumed)"; meals today count as left. In a meals plan the meals after the plan's last meal on the final day are outside the plan (`isAfterPlan`). `away-rules.ts` mirrors the database reason rule (reason of 3+ characters is compulsory for a future date, several days, or all meals; not for one meal today or earlier); keep the two in step. Dates use `lib/ledger/ist.ts` helpers; the caller passes the server's IST `today`.
- My tiffin (step 3, create flow): `/student-dashboard/my-tiffin/new` (`app/student-dashboard/my-tiffin/new/`, with `loading.tsx` and `error.tsx`; optional `?mess=<uuid>` links a mess the student can see, otherwise it is "Add my own mess"). `components/my-tiffin/tracker-form.tsx` asks the questions (service type, meals, weekdays, start date, plan counted in meals/days/months, whether skipped meals are given back, optional price) and previews the end date with the step 2 maths; chips are in `choice-chips.tsx`. `lib/tracker/create-form.ts` (`parseTrackerForm`, tested) is the single place that checks the answers and builds the slots; limits mirror the database. The Server Action `createTrackerAction` (`app/student-dashboard/my-tiffin/actions.ts`) uses the server's IST date, reads a linked mess's name from the database itself, calls `create_personal_tracker` with the student's own session, and returns the summary; it never touches the ledger. Entry points (`components/my-tiffin/track-mess-link.tsx`): "Track this mess" on the mess page (also for listings with plans, next to Subscribe) and on every search card, `CustomMessCard` ("Can't find your mess?") in the dashboard Discover section and under search results, and "Add my custom mess" on the profile page. After saving, the form shows a confirmation; the tracker list, detail page and calendar are step 4, away marking is step 5.
- My tiffin (step 4, list and tracker page): `lib/tracker/fetch.ts` reads the student's own trackers, slots and away rows with their own session (`fetchActiveTrackers` for the list, max 5; `fetchTrackerDetail` for one; a failed read is an error, never an empty list) and `lib/tracker/rows.ts` (`buildTrackerInput`, tested) turns rows into the calculator input. `lib/tracker/view.ts` (tested) has the labels, month grid and week helpers. `/student-dashboard/my-tiffin/[id]` (`loading.tsx`, `error.tsx`, unknown or foreign ids give 404 because RLS hides them) shows the numbers, a progress bar, "This week" (`tracker-week.tsx`), a month calendar (`tracker-calendar.tsx`, client; tap a day for its meals and reasons; month through `?month=YYYY-MM`) and the list of days away. The "My tiffin" section (`components/my-tiffin/my-tiffin-section.tsx`) sits on the dashboard (hidden when there are no trackers and no error) and on the profile (always). Cell states and their icons/labels are in `tracker-status.tsx`; the word "Served" is never used there. Away marking is step 5; until then the page says so.
- My tiffin (step 5, away marking): the tracker page can now add and remove away entries. Server Actions in `app/student-dashboard/my-tiffin/away-actions.ts` (`addAwayAction`, `removeAwayAction`) use the student's own session on `personal_tracker_away` (RLS and the guard trigger are the final check; no migration), read the tracker's start date and meals themselves, take "today" from `getIstDate()` and validate with `lib/tracker/away-form.ts` (`parseAwayForm`, tested) which wraps `validateAwayEntry`. Rules: a reason of 3+ characters is compulsory for a future date, several days or all meals; one meal today or in the past needs none (forgotten meals can be marked). UI: `components/my-tiffin/tracker-away-manager.tsx` (client) holds one draft shared by the month calendar (tap a day, then "Mark away", "I didn't eat this" or "Mark the whole day away"), the form (`away-form.tsx`) and the list with a Remove button per entry (`remove-away-button.tsx`, the undo). Away rows now carry their `id`. Ended trackers are read-only. Editing a tracker's weekly schedule after creation is not built.
- My tiffin (step 6, share and polish): `lib/tracker/share-text.ts` (`buildShareText`, `whatsappShareUrl`, tested) builds a plain-text summary on the server (name, schedule, plan end date, meals left, eaten and skipped counts, up to 5 upcoming away entries; never reasons or price; ends with "Tracked by me, not verified by the mess."). `components/my-tiffin/share-tracker.tsx` (client) shows "Share on WhatsApp" (wa.me link, new tab), "Copy summary" (clipboard with a polite status message) and a message preview on the tracker page. An axe-core pass at 375px found one contrast problem (days outside the month used `ink-400`; now `ink-500`); do not use `text-ink-400` for text. The full RLS audit must be re-run by a person after this step (it now includes the tracker tables).
- Show/hide password (profile and passwords plan, step 1): every password field uses `components/ui/password-input.tsx` (`PasswordInput`: client component, Eye/EyeOff button with 44px tap target, `aria-pressed`, hides the password again on form submit; browsers' own reveal icon is hidden in `globals.css`). It is used on `/login`, `/register` and the home `HomeLoginCard`; use it for every new password field (reset, change password) instead of a bare `type="password"` input.
- Forgot password (profile and passwords plan, step 2): `/forgot-password` and `/reset-password` (both noindex, disallowed in robots; `/reset-password` is in the `proxy.ts` matcher). `requestPasswordResetAction` (`app/auth/password-actions.ts`) calls `resetPasswordForEmail` with `redirectTo = <origin>/auth/callback?next=/reset-password` (built by `resetRedirectUrl`, unencoded on purpose) and shows the same message whether or not the email has an account (only a bad address, rate limit, failed send or missing config differ). `/auth/callback` treats ONLY the exact `next=/reset-password` as a reset (`isResetNext`, no open redirect): it exchanges the PKCE code, sets the httpOnly `pw_reset` cookie (15 minutes) and redirects to `/reset-password`; a missing or bad code goes to `/forgot-password?error=link_expired`. The reset page and `updatePasswordAction` need BOTH a valid session and the `pw_reset` cookie, validate with `validateNewPassword` (8 to 72 bytes, both boxes equal), run the breach check, call `updateUser`, delete the cookie, sign out every session (`scope: 'global'`) and send the person to `/login?notice=password_changed`. PKCE means the link must be opened in the same browser that asked for it. Supabase Auth > URL configuration must allow `<site>/auth/callback?next=/reset-password`; the built-in Supabase email sender allows only a few emails an hour, so connect a proper SMTP sender (for example Resend) before real students use it. Pure helpers and tests: `lib/auth/reset-password.ts`.
- Change password (profile and passwords plan, step 3): `components/account/change-password-card.tsx` (client, "Security" card with `id="security"`) sits at the bottom of `/student-dashboard/profile` and `/owner-dashboard/profile`: current password, new password twice (`PasswordInput`), a strength hint (`passwordStrength`, advice only) and a "sign me out on my other devices" tick box (on by default). `changePasswordAction` (`app/auth/password-actions.ts`) returns a result object instead of redirecting: it validates with `validateChangePassword` (`lib/auth/change-password.ts`, tested), proves the current password with a fresh `signInWithPassword` for the signed-in user's own email, runs the breach check, calls `updateUser`, and optionally `signOut({ scope: 'others' })`. Never log or return the passwords.
- Profile details (profile and passwords plan, step 4): `public.profile_details` (one optional row per account: `phone`, `bio` up to 300, `hostel_name`, `city`, `area`, `food_preference` of `veg|non_veg|eggetarian|no_preference`; migration `20261231121807_profile_details`) is deliberately a SEPARATE table from `profiles`, because the owner-reads-own-students policy on `profiles` would otherwise expose phone numbers to owners. RLS: the account itself can select, insert and update its own row (column grants: insert of `user_id` plus the six boxes, update of the six boxes only); there is no delete grant (rows go with the account), and owners, other students, admins and signed-out visitors cannot read anything. Blank boxes are null; the database refuses empty, padded or too-long text and phones that are not 10 to 15 digits with an optional leading plus. Pure rules mirror the constraints in `lib/profile/details.ts` (`parseProfileDetails`, `normalizePhone`, `formatPhone`, tested); `lib/profile/fetch-details.ts` reads the caller's row with their own session (no row is normal; a failed read is `error: true`, never "empty"); `saveProfileDetailsAction` (`app/profile-actions.ts`) takes the id from the verified session, updates first and inserts when there is no row (an upsert would try to rewrite `user_id`). Forms and the picture column come in the next steps. The audit has a 29-check section for this table (`supabase/tests/rls_audit.sql`, ran clean: failed=0).
- Student profile, full version (profile and passwords plan, step 5): `/student-dashboard/profile` now has jump links (`components/student-profile/profile-nav.tsx`, sections carry ids `details`, `plans`, `my-tiffin`, `payments`, `disputes`, `notifications`, `security`), a "Your details" section (`components/student-profile/details-section.tsx` around the shared client form `components/account/edit-details-form.tsx`: full name, phone, hostel or college, city, area, food preference, bio with a character counter; inline field errors with focus and `aria-invalid`; the owner profile reuses the same form with `showFoodPreference={false}` and its own labels) and a Notifications section (the existing `PushNotificationOptIn`, per device). `saveProfileDetailsAction` now also saves `full_name` on `profiles` when the form sends it (`parseFullName`, 2 to 100 characters; the only column a person may edit there) and revalidates the dashboard layouts so the header name updates. The form takes an optional `action` prop only so tests and previews can pass a fake; production uses the real Server Action. Account deletion is deliberately NOT built: it needs a decision about what happens to ledger history (append-only) and a service-role path; do not add a delete button without that decision.
- Owner profile, full version (profile and passwords plan, step 6): `/owner-dashboard/profile` now has jump links (`components/account/section-nav.tsx`, shared with the student page), a private "Your details" section (`components/owner-profile/owner-details-section.tsx` around the shared `EditDetailsForm` with `showFoodPreference={false}`: name, phone, kitchen or business name, city, area, bio; only the owner can read them, and the mess phone, UPI ID and address stay on the dashboard), the existing mess sections wrapped in `id="mess"`, a Notifications section (`owner-notifications-section.tsx`, the existing `OwnerPushOptIn` for payment alerts) and the Security card. The student list still shows names, plan and start date only. Mess-facing contact fields (a public WhatsApp or contact email) are NOT built: they belong on `messes` with column grants and an audit, as a separate step.
- There is no subscription `end_date` column. Do not add one.

### Auth and keys
- Frontend environment uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- `NEXT_PUBLIC_SITE_URL` may be configured to set the canonical email confirmation callback origin.
- Never put a Supabase secret/service-role key in `NEXT_PUBLIC_*`, browser bundles, Git, or client components.
- New accounts are always created as `student`; the database trigger enforces this.
- `signup_intent` in Auth user metadata is informational only and is never used to authorize.
- Never authorize using user-editable `raw_user_meta_data`.
- Authenticated profile reads are self-scoped, with an additional owner-only read of active students subscribed to the owner's own mess. Do not grant owners general profile access.

### Current implementation limits
- Email/password registration, login, logout, PKCE email confirmation callback, SSR session refresh through `proxy.ts`, and student/owner dashboard role guards are implemented.
- Owner onboarding (Task 8b) is instant and automatic: a student submits name, phone and UPI ID at `/apply-owner`, the `becomeMessOwner` Server Action calls the `become_mess_owner` RPC, and the user lands on `/owner-dashboard` with a `pending` mess. `/owner-pending` only redirects to `/apply-owner`. Owner-intent signups are still `student` until they complete that form.
- Auto-approval: a `pending` mess becomes `approved` by database triggers (`messes`, `mess_plans`, `mess_meal_settings`) the moment `private.mess_listing_gaps` is empty (address, map pin, phone, UPI id, QR url, one active plan, one available meal). The owner dashboard shows the checklist through `get_mess_listing_gaps` and has forms for address/details, plans and meal times (`app/owner-dashboard/setup-actions.ts`, `components/owner/mess-setup-panel.tsx`).
- Trust rules (change them only together with `lib/discovery/trust.ts` and the audit): a mess with fewer than 3 reviews can hold at most 5 live subscriptions (`MESS_NEW_SUBSCRIBER_LIMIT` in `create_pending_subscription`). With 10 or more reviews an average below 2.5 moves `approved` to `suspended` (hidden from discovery and new subscriptions; existing subscribers keep read access) and an average of 3.0 or better reinstates it automatically. `banned` is manual and never auto-reversed. Discovery cards show a New badge (no reviews) or a Verified badge (10+ reviews, 4.0+).
- Student mess discovery is implemented at `/student-dashboard`: approved listings and active INR starting prices are fetched on the server; food preference and maximum-price filters are client-side; cover-image and dietary metadata are optional. Ratings come from the `reviews` table through `get_mess_rating_summary` and `get_top_rated_approved_messes`; no reviews have been submitted yet.
- Student meal pause/unpause is implemented as the `toggleMealPause` Server Action in `app/student-dashboard/actions.ts`. It validates input with Zod and requires the trusted `student` role. The `public.toggle_meal_pause` database function rechecks the authenticated student, active owned subscription, selected meal type, availability, scheduled slot, and current IST cutoff, then appends `STUDENT_PAUSED` or `STUDENT_UNPAUSED` to `meal_ledger_events`.
- Never write new rows to legacy `meal_ledger`; all new ledger history goes to append-only `meal_ledger_events` through approved database functions. Direct authenticated inserts remain denied.
- Pure progress and projected end-date helpers live in `lib/ledger/subscription.ts`. The student dashboard now fetches the active subscription and its append-only event history on the server, displays ledger progress and the calculated end-date projection, and renders the current week from actual scheduled slots. The pause/resume controls call the Phase 4 Server Action; the database remains authoritative for cutoffs. No `end_date` is stored. Owner activation of paid (manual UPI) subscriptions now automatically generates scheduled slots (see below); the UI still shows empty/awaiting-schedule states when no slots exist rather than fabricated data. `OWNER_MARKED_NOT_SERVED` means the mess failed to serve: the meal is credited back (never consumed), its date is skipped in the projection, and the slot generator replaces it. Student no-shows are not modelled; do not guess a rule for them.
- Scheduled slots are generated by `private.generate_subscription_slots` (SECURITY DEFINER, not callable by API roles): an AFTER UPDATE trigger on `subscriptions` runs it when status becomes `active`, and pg_cron job `hostel-mess-slot-top-up` (00:00 IST daily) tops up all active subscriptions. It writes `SCHEDULED` events for a rolling 14-IST-day window, only for purchased meal types available that weekday, and never lets committed slots exceed `entitled_meals`. Paused, not-served and dispute-credited slots free budget; unresolved past slots stay committed because the rule for meals nobody marked is undecided. Pre-existing slots are never duplicated.
- Owner meal verification is implemented at `/owner-dashboard`: the server scopes messes and subscriptions to the trusted owner, selects the next configured meal using IST service settings, and derives headcount from actual scheduled rows excluding paused slots.
- `markMealServedForDashboard` calls the public `SECURITY INVOKER` RPC `mark_meal_served`. The internal `private.mark_meal_served` function rechecks owner role, mess ownership, active subscription, configured meal availability, service date, and scheduled slot.
- If the latest slot state is `STUDENT_PAUSED`, the function atomically appends `OWNER_MARKED_SERVED`, creates an OPEN dispute, and appends `DISPUTE_OPENED`. It serializes against student pause requests by locking the same subscription row and returns an idempotent result on retry.
- Owner reads of student names are restricted by the combined `profiles_select_own_or_active_mess_students` policy. Do not broaden this to all profiles.
- Student and owner dashboards have layout-matched Skeleton loading states, short Motion page entrances, Motion layout transitions for changing lists, and `tailwindcss-motion` card fades. Motion honours `prefers-reduced-motion`; loading and empty states do not fabricate database records.
- Tailwind CSS is pinned to `3.4.17` for compatibility with `tailwindcss-motion@1.1.1`; verify the plugin before upgrading the patch release.
- Admin dispute resolution is implemented (`admin_resolve_dispute_for_student` appends `DISPUTE_ADJUSTMENT`; `admin_resolve_dispute_for_owner` appends `OWNER_MARKED_SERVED`). Web-push meal reminders run from a Supabase Edge Function and Cron job. Owner not-served marking is implemented (`mark_meal_not_served`). Empty UI states are used when records do not exist; do not imply those workflows work.
- CI (`.github/workflows/ci.yml`) runs `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` on every push to `main` and every pull request; run the same four before pushing. The RLS audit is manual (needs database access).
- Ledger math and IST helpers have Vitest tests (`npm test`, files under `lib/ledger/__tests__`). Keep `lib/ledger` pure and add a test with every rule change; run `npm test` before every push. Use `lib/ledger/ist.ts` for IST dates; do not re-implement them in pages.
- Error boundaries and Sentry error reporting are in place (`NEXT_PUBLIC_SENTRY_DSN`, errors only, no cookies/headers/bodies/user info collected; see `lib/monitoring/sentry-options.ts`). Never enable tracing, replay or PII collection without reviewing what leaves the app.
- A hardening roadmap of 20 micro-tasks is tracked in `docs/DEVELOPMENT_CHECKLIST.md`; follow it in order and stop for "NEXT" after each task.
- RLS audit (Task 8): `supabase/tests/rls_audit.sql` is a single rolled-back SQL script (383 checks, last full run 2026-12-22: failed=0) that acts as a signed-out visitor, two students, two owners and a temporary admin. Run it as ONE statement (Supabase MCP `execute_sql` or the SQL editor) after every migration that touches tables, policies, grants or functions; it always ends in an exception reading `RLS_AUDIT total=<n> failed=<m>` and changes nothing. `failed=0` is required before pushing such a migration.
- Discovery UI (Task 13): `components/discovery/mess-discovery.tsx` only assembles the page. State and paging are in `use-mess-discovery.ts`; shared types and formatters are in `lib/discovery/types.ts` and `format.ts` (import types from there; `mess-discovery.tsx` re-exports them for older imports). Keep new discovery UI in its own file instead of growing the assembler.
- Mobile shell (Task 14): dashboards draw their own header and a phone-only `MobileBottomNav` (`components/shell/`) that links to sections already on the page (add `id` plus `data-nav-section` to a section to link it; wrap page content in `.has-bottom-nav` so the nav never covers it). Nav items with icons must be created inside a client component (functions cannot cross from a Server Component). Buttons are 44px tall on phones by default; keep every new tap target at least 44px.
- Manual UPI (Task 15): the platform never handles money. `lib/payments/upi.ts` builds the `upi://pay` link (INR only, validated UPI id, names and notes cannot inject parameters). Owners see a pending-payments banner and a badge on the Payments tab; confirmation stays a manual owner action. Owners get a browser push alert for new payment requests (step 8, below).
- Reject and cancel (step 7): `subscriptions.status` also allows `rejected` and `cancelled`; `subscriptions.rejection_reason` (3-200 chars, required when rejected) is readable by the student and the owner of that mess only. Only `pending` rows can change: owners reject through `reject_pending_subscription` (Server Action `rejectSubscription`, dialog `components/owner/reject-payment-dialog.tsx`, reason rules in `lib/payments/reject-reason.ts`), students cancel through `cancel_pending_subscription` (Server Action `cancelPendingSubscription`, `components/discovery/cancel-request-button.tsx`). Both are idempotent, never touch the ledger, and never apply to active subscriptions (no refund logic; the platform never handles money). Because of `UNIQUE(student_id, mess_id)`, `create_pending_subscription` revives a rejected or cancelled row to `pending` when the student subscribes again, and the new-mess subscriber cap ignores rejected and cancelled rows. The student dashboard shows the latest declined request (with the reason) for 14 days through `components/student-dashboard/rejected-payment-notice.tsx`.
- Owner payment alerts (step 8): the same `push_subscriptions` table and the same validated `save_push_subscription` function now accept a student or a `mess_owner` (the column `student_id` holds the user id of either role; direct inserts stay student-only, admins cannot save endpoints). Owners turn alerts on in the Payments section (`components/owner/owner-push-opt-in.tsx`, actions in `app/owner-dashboard/push-actions.ts`, shared card `components/push/push-opt-in-card.tsx`); owner sign-out removes the device subscription like the student one. Triggers `subscriptions_notify_owner_on_insert` / `_on_pending` (a new or revived `pending` row only) call `private.notify_owner_of_payment_request`, which queues a `pg_net` request to the Edge Function `owner-payment-alerts` (`supabase/functions/owner-payment-alerts`, JWT verification off, same Vault `x-cron-secret` check as `meal-reminders`). The function asks `get_owner_payment_alert_recipients` (service role only) for the push endpoints of the owner of that mess and sends one notification per request (`tag` = request id, no student name in the payload). There is no delivery log: a failed push is only written to the Edge Function logs and never blocks the payment request. Real-phone delivery must be verified by a person.
- Motion (Task 16): take easing, durations and the page entrance from `lib/motion.ts`. Radix dialogs animate with `tailwindcss-motion` classes (`data-[state=open]:motion-scale-in-95` and the matching `-out-` classes), not `animate-in` (that plugin is not installed). Page transitions are enter-only. Every Motion component sits inside `MotionConfig reducedMotion="user"`.
- Loading and error states (Task 17): every route segment that fetches data has a `loading.tsx` (skeleton shaped like the page) and an `error.tsx` built on `components/ErrorState.tsx` (Sentry-reported, friendly retry). `app/loading.tsx`, `app/error.tsx`, `app/global-error.tsx` and `app/not-found.tsx` cover everything else. A new route that reads data needs its own `loading.tsx` and `error.tsx`.
- Images (Task 18): `next.config.ts` allow-lists only this project's public Supabase Storage (`/storage/v1/object/public/**`) for `/_next/image`. Cover images use `canOptimizeImage` (`lib/discovery/images.ts`) and fall back to `unoptimized` for any other https host, because `next/image` throws on hosts that are not allow-listed. QR codes are always `unoptimized` so they stay scannable. Never add `<img>`; lint warns.
- SEO (Task 19): site name, description and canonical origin live in `lib/site.ts` (`NEXT_PUBLIC_SITE_URL`, else Vercel's production domain, else localhost). Only `PUBLIC_PATHS` (home, login, register) are in `app/sitemap.ts` and allowed in `app/robots.ts`; every signed-in page exports `PRIVATE_PAGE_METADATA` (noindex). A new private route needs that export and a `disallow` line in robots; a new public route goes in `PUBLIC_PATHS`. Link-preview card is generated by `lib/seo/social-image.tsx`.
- Search Console: the site is a `*.vercel.app` address, so use a URL-prefix property with the HTML tag method. The tag comes from the server-side env var `GOOGLE_SITE_VERIFICATION` (only the `content` value; checked by `resolveGoogleVerification` in `lib/site.ts`) and is added by `app/layout.tsx`. After setting it in Vercel, redeploy, then verify in Search Console and submit `/sitemap.xml`.
- Final QA (Task 20): see the end of `docs/DEVELOPMENT_CHECKLIST.md` for the QA result and the current list of open items. Phone-sized tap targets (44px) also apply to links like the logo and the auth footer links.
- Speed (login fix, step 1): the database is in Singapore (ap-southeast-1), so `vercel.json` pins functions to `sin1`; the Vercel default (`iad1`, US) made every database call cross the world. Keep functions and database in the same region if either ever moves. Auth and guard steps log `[timing] <label> <ms>ms region=<id>` through `lib/monitoring/timing.ts` (labels and durations only, never emails or ids); read them in Vercel runtime logs to find a slow stage.
- Stay signed in (profile plan, step 2): `/`, `/login` and `/register` call `redirectSignedInUser` (`utils/supabase/redirect-signed-in.ts`), which sends a signed-in person to `dashboardPathForRole(profiles.role)` (`lib/auth/dashboard-path.ts`); an unknown role or any failure just renders the public page. `/login` and `/register` skip the redirect when an `error` query is shown so a rejected session can never loop. These three routes are in the `proxy.ts` matcher so the session cookie is refreshed there. The auth cookie already lasts 400 days (library default); a person is signed out only by the sign-out action. Dashboard logos link to the person's own dashboard, not `/`.
- Profile button and student profile (profile plan, steps 3-4): student and owner headers show `components/shell/profile-menu.tsx` (round initial button, Radix Dialog panel with name, role, optional `profileHref` link and Sign out). `/student-dashboard/profile` (`app/student-dashboard/profile/`, with `loading.tsx` and `error.tsx`) is a server page for students: `lib/profile/fetch-student-profile.ts` reads the student's own profile, subscriptions, meal settings, ledger events (shared `lib/ledger/fetch-events.ts`) and the disputes RLS lets them see, with the student's session only; a failed subscription read throws to the error boundary, smaller failures become warnings. Pure labels, totals and date formats are in `lib/profile/student-profile.ts` (tested). "Payments confirmed" is the sum of plan prices whose owner confirmed (`active`, `paused`, `ended`), never a bank balance, because the platform never handles money. Meals used, meals left and the end date come from `calculateSubscriptionLedgerSummary`; no `end_date` is stored. Subscription statuses are `pending, active, paused, ended, rejected, cancelled` (there is no `completed`).
- Owner profile (profile plan, step 5): `/owner-dashboard/profile` (`app/owner-dashboard/profile/`, with `loading.tsx` and `error.tsx`) is a server page for mess owners. `lib/profile/fetch-owner-profile.ts` reads, with the owner's own session only, their messes, those messes' subscriptions (newest 1000), the rating through `get_mess_rating_summary`, student names (RLS shows only active and pending students; anyone else falls back to `Student · XXXXXX`) and the disputes RLS lets them see. A failed mess read throws to the error boundary; smaller failures become warnings. Counts and totals are in `lib/profile/owner-profile.ts` (tested): "students" are `active` or `paused` plans, "payments confirmed" are plan prices the owner confirmed, never a bank balance. The student list shows names, plan and start date only, never emails or phone numbers; do not broaden profile access for it. The shared stat card is `components/ui/stat-tile.tsx`.
- Pending state (login fix, step 2): every `<form action={serverAction}>` submit button uses `SubmitButton` or `AuthSubmitButton` from `components/ui/submit-button.tsx` (spinner, disabled, screen-reader status) so a slow server never looks frozen. Forms that submit through client code (`onSubmit`) show `LoaderCircle` from their own pending state instead.
- Push endpoints: browsers, not students, own a push endpoint. Students save subscriptions only through `save_push_subscription` (it reassigns the endpoint on shared devices); student sign-out removes the device subscription first. Real-phone delivery must be verified by a person; it cannot be tested from the cloud session.
- Caching: only data identical and safe for every visitor may be cached (today the home-page approved count via `lib/discovery/public-listings.ts`, tag `public-listings`, invalidated with `revalidateTag(tag, 'max')`). Never cache anything read with the user's session (student listings carry payment fields).
- Anonymous visitors can read only the listing columns of `messes` (no `upi_id`, `phone_number`, `contact_phone`, `qr_code_url`). `nearby_messes` is for signed-in users only. Owners cannot write payment columns directly; they use `save_mess_payment_details` (public invoker wrapper over a private definer function).
- Never name a plpgsql variable after a SQL keyword such as `current_role`; use a `v_` prefix. Policies on `messes`/`subscriptions`/`profiles` must use `private.is_current_user_mess_owner()` instead of reading `profiles` directly, or Postgres reports infinite recursion (42P17).
- First admin: no admin account exists. Create one only by a trusted manual database change after the user names the account: `update public.profiles set role = 'admin' where id = '<user uuid>';` (run in the Supabase SQL editor as the project owner; verify with `select id, role from public.profiles where role = 'admin';`). Never from app code or user metadata.
- Do not imply these workflows work until they are implemented and tested independently.
- Keep changes feature-sized and follow the NEXT rule. Never modify unrelated applications or repositories.
