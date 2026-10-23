-- =============================================================================
-- AavaasIQ — Provider Society Association & Realtime for service_providers
-- =============================================================================
-- PURPOSE:
--   1. Enable Supabase Realtime for the service_providers table so that
--      Resident + Admin pages receive live updates when providers join/change.
--   2. Create a SECURITY DEFINER function enroll_new_provider() that safely
--      creates or updates a service_providers row linked to the authenticated user
--      and their chosen society during provider signup.
--
-- IMPORTANT:
--   - Does NOT drop, modify, or recreate any existing tables, triggers, or policies.
--   - Does NOT modify existing Phase 1–5 objects.
--   - Does NOT change existing RLS SELECT/UPDATE/DELETE policies.
--   - Safe to re-run (idempotent).
--
-- MANUAL EXECUTION REQUIRED:
--   Run this in the Supabase SQL Editor.
-- =============================================================================

-- ─── 1. Enable Realtime for service_providers ───────────────────────────────
-- Supports: Resident/Admin see new providers appear in real time (INSERT)
--           Resident/Admin see provider profile/status changes (UPDATE)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'service_providers'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.service_providers;
  END IF;
END $$;

-- Enable REPLICA IDENTITY FULL for robust filter matching on UPDATE/DELETE
ALTER TABLE public.service_providers REPLICA IDENTITY FULL;

-- ─── 2. Provider Self-Registration RPC ──────────────────────────────────────
-- Called during provider signup. Creates or updates the service_providers row linked to
-- the authenticated user's profile and the selected society.
--
-- Security model:
--   - SECURITY DEFINER so it can INSERT/UPDATE into service_providers & societies.
--   - Verifies auth.uid() IS NOT NULL.
--   - Verifies the caller has role = 'provider' in profiles.
--   - Handles duplicate registration gracefully (updates existing row).
--   - Finds society by name (case-insensitive) or creates it.

CREATE OR REPLACE FUNCTION public.enroll_new_provider(
  p_society_name    TEXT,
  p_name            TEXT,
  p_category        TEXT,
  p_phone           TEXT DEFAULT NULL,
  p_experience      TEXT DEFAULT NULL,
  p_starting_price  INTEGER DEFAULT 299,
  p_bio             TEXT DEFAULT NULL,
  p_city            TEXT DEFAULT 'Pune',
  p_state           TEXT DEFAULT 'Maharashtra'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id       UUID;
  v_user_role     TEXT;
  v_society_id    UUID;
  v_provider_id   UUID;
BEGIN
  -- 1. Verify the caller is authenticated
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- 2. Verify the caller has the provider role
  SELECT role INTO v_user_role
  FROM public.profiles
  WHERE id = v_user_id;

  IF v_user_role IS NULL OR v_user_role <> 'provider' THEN
    RAISE EXCEPTION 'Provider role required' USING ERRCODE = '42501';
  END IF;

  -- 3. Find existing society by name (case-insensitive) or create it
  SELECT id INTO v_society_id
  FROM public.societies
  WHERE lower(trim(name)) = lower(trim(p_society_name))
  LIMIT 1;

  IF v_society_id IS NULL THEN
    INSERT INTO public.societies (name, city, state)
    VALUES (trim(p_society_name), p_city, p_state)
    RETURNING id INTO v_society_id;
  END IF;

  -- 4. Check if provider record already exists for this user
  IF EXISTS (
    SELECT 1 FROM public.service_providers
    WHERE user_id = v_user_id
  ) THEN
    -- Update existing provider row with new society and details
    UPDATE public.service_providers
    SET society_id     = v_society_id,
        name           = COALESCE(NULLIF(trim(p_name), ''), name),
        category       = COALESCE(NULLIF(trim(p_category), ''), category),
        phone          = COALESCE(p_phone, phone),
        experience     = COALESCE(p_experience, experience),
        starting_price = GREATEST(COALESCE(p_starting_price, starting_price), 0),
        bio            = COALESCE(p_bio, bio),
        updated_at     = NOW()
    WHERE user_id = v_user_id
    RETURNING id INTO v_provider_id;

    RETURN jsonb_build_object(
      'provider_id',      v_provider_id,
      'society_id',       v_society_id,
      'already_enrolled', true
    );
  END IF;

  -- 5. Create new service_providers row
  INSERT INTO public.service_providers (
    society_id, user_id, name, category, phone,
    experience, starting_price, bio,
    rating, review_count, verified, available
  ) VALUES (
    v_society_id,
    v_user_id,
    trim(p_name),
    trim(p_category),
    p_phone,
    p_experience,
    GREATEST(COALESCE(p_starting_price, 299), 0),
    COALESCE(p_bio, trim(p_category) || ' professional serving ' || trim(p_society_name)),
    5.0,
    0,
    FALSE,
    TRUE
  ) RETURNING id INTO v_provider_id;

  -- 6. Return result
  RETURN jsonb_build_object(
    'provider_id',      v_provider_id,
    'society_id',       v_society_id,
    'already_enrolled', false
  );
END;
$$;

-- Grant EXECUTE permission to authenticated users only
REVOKE ALL ON FUNCTION public.enroll_new_provider(TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enroll_new_provider(TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) TO authenticated;

-- ─── 3. VERIFICATION ────────────────────────────────────────────────────────
-- Run after the above to confirm service_providers is in the publication:
SELECT schemaname, tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
  AND tablename = 'service_providers';
-- Expected: 1 row (public, service_providers)
