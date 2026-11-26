-- ============================================================
-- Phase 2: Phone Auth Columns (additive only)
-- Adds three nullable TIMESTAMPTZ columns to public.profiles.
-- Zero impact on existing rows — all columns default to NULL.
-- Web application and existing RLS policies are untouched.
-- ============================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone_verified_at       TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS welcome_email_sent_at   TIMESTAMPTZ DEFAULT NULL;

COMMENT ON COLUMN public.profiles.phone_verified_at       IS 'Timestamp when this user completed Supabase Phone OTP verification. NULL = phone not yet OTP-verified.';
COMMENT ON COLUMN public.profiles.onboarding_completed_at IS 'Timestamp when the user completed full profile + society enrollment. NULL = onboarding incomplete.';
COMMENT ON COLUMN public.profiles.welcome_email_sent_at   IS 'Idempotent guard for the Phase 6 welcome email trigger. NULL = email not yet sent.';

