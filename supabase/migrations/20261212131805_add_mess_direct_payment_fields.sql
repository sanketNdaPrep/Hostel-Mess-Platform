-- Adds direct-payment contact details to each mess.
-- Applied to the production Supabase project as add_mess_direct_payment_fields.

ALTER TABLE public.messes
  ADD COLUMN IF NOT EXISTS upi_id text,
  ADD COLUMN IF NOT EXISTS phone_number text,
  ADD COLUMN IF NOT EXISTS qr_code_url text;
