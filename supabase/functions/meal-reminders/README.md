# Meal reminder Edge Function

The `meal-reminders` function is deployed to the linked Supabase project with JWT verification disabled and a separate Vault-backed `x-cron-secret` check in the function body.

## Runtime

- Supabase Cron invokes the function every five minutes through `pg_net`.
- The database selects only active subscriptions with a still-scheduled meal whose pause cutoff is approximately two hours away (Asia/Kolkata).
- `meal_reminder_deliveries` provides an idempotency key per scheduled ledger event and browser subscription.
- Failed deliveries can retry; expired browser endpoints (HTTP 404/410) are removed.
- VAPID private material and the cron invocation secret are stored in Supabase Vault, never in Git or browser code.
- The public VAPID key is intentionally public and is kept in `lib/push/vapid-public-key.ts`.

## Provisioning a new Supabase project

Before scheduling the migration in a new project, provision two Vault entries:

1. `meal_reminder_vapid_private_key_v2`: a private key generated with `web-push generate-vapid-keys`. Update the public key constant in the Next.js app to match the generated public key.
2. `meal_reminder_cron_secret`: a long random secret. The cron job reads it from Vault and sends it as `x-cron-secret`; the Edge Function validates it through a service-role-only database function.

The Supabase Edge Function also relies on the platform-provided `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` runtime variables. Do not copy these into source files.

## Owner payment alerts

`supabase/functions/owner-payment-alerts` is a second Edge Function that reuses the same Vault secrets (`meal_reminder_cron_secret`, `meal_reminder_vapid_private_key_v2`). It is not scheduled: the database trigger `private.notify_owner_of_payment_request` calls it through `pg_net` whenever a subscription becomes `pending`. It only notifies the push endpoints of the owner of that mess (`get_owner_payment_alert_recipients`, service role only). Deploy it with JWT verification off; the function body checks the secret itself.
