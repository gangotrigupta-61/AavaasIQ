-- ============================================================
-- AavaasIQ — Resident Agreement & Verification Migration
-- Run this in: Supabase Dashboard → SQL Editor
-- ============================================================

-- ── 1. Add verification columns to society_memberships ──────────────────────
-- These columns store per-resident agreement metadata.
-- agreement_path: Supabase Storage path (bucket/user_id/agreement.pdf)
-- verified_at:    Timestamp when admin verified the resident
-- verified_by:    Profile ID of the admin who verified

ALTER TABLE society_memberships
  ADD COLUMN IF NOT EXISTS agreement_path TEXT,
  ADD COLUMN IF NOT EXISTS verified_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by    UUID REFERENCES profiles(id) ON DELETE SET NULL;

-- ── 2. Enable Supabase Realtime on society_memberships ───────────────────────
-- This allows the resident dashboard to receive live UPDATE events
-- when an admin verifies them, so the badge appears instantly.
-- Run only once:
ALTER PUBLICATION supabase_realtime ADD TABLE society_memberships;

-- ── 3. Create the resident-agreements Storage Bucket ─────────────────────────
-- Run this via Supabase Dashboard:
--   Storage → New Bucket
--   Name: resident-agreements
--   Public: OFF (private)
--   File size limit: 10485760 (10 MB)
--   Allowed MIME types: application/pdf
--
-- Alternatively via SQL (requires pg_storage extension):
-- INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- VALUES (
--   'resident-agreements',
--   'resident-agreements',
--   false,
--   10485760,
--   ARRAY['application/pdf']
-- )
-- ON CONFLICT (id) DO NOTHING;

-- ── 4. Storage RLS Policies ───────────────────────────────────────────────────
-- Run in Supabase Dashboard → Storage → Policies, or via SQL below:

-- Policy A: Residents can upload/read ONLY their own agreement folder
-- (path must start with auth.uid()::text)
CREATE POLICY "Residents manage own agreement"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'resident-agreements'
    AND auth.uid()::text = (string_to_array(name, '/'))[1]
  )
  WITH CHECK (
    bucket_id = 'resident-agreements'
    AND auth.uid()::text = (string_to_array(name, '/'))[1]
  );

-- Policy B: Admins can read agreements of residents in their society
-- (Admins use getResidentAgreementUrl which generates a signed URL server-side)
-- This policy allows the service role to generate signed URLs for admins.
-- Because signed URL generation happens server-side, no extra policy is
-- needed for direct admin reads — the server action uses createClient()
-- which runs with the logged-in admin's JWT.
-- Supabase Storage RLS: allow admin to read objects via signed URL
CREATE POLICY "Admins can read resident agreements"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'resident-agreements'
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- ── 5. Verify columns were added ─────────────────────────────────────────────
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'society_memberships'
  AND column_name IN ('agreement_path', 'verified_at', 'verified_by');
