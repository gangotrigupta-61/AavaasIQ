-- =============================================================================
-- AavaasIQ — Service Booking Status Lifecycle & Realtime Hardening
-- =============================================================================
-- PURPOSE:
--   1. Ensure the status CHECK constraint on public.service_bookings supports
--      the full lifecycle: 'pending' -> 'accepted' -> 'completed'
--      and rejection:      'pending' -> 'rejected'
--      (while retaining backward compatibility with legacy 'declined', 'confirmed',
--       'in_progress', 'cancelled').
--   2. Set REPLICA IDENTITY FULL on public.service_bookings so that Supabase
--      Realtime carries all column values (including resident_id and provider_id)
--      in WAL for reliable RLS and client-side filter matching on UPDATE.
--   3. Ensure public.service_bookings is present in the supabase_realtime publication.
--
-- IMPORTANT:
--   - Does NOT drop or recreate the service_bookings table.
--   - Does NOT delete or alter existing booking data.
--   - Does NOT weaken any existing RLS policies.
--   - Safe and idempotent to run multiple times.
--
-- MANUAL EXECUTION REQUIRED:
--   Run this in the Supabase SQL Editor.
-- =============================================================================

-- ─── 1. Update Status Check Constraint ───────────────────────────────────────
ALTER TABLE public.service_bookings
  DROP CONSTRAINT IF EXISTS service_bookings_status_check;

ALTER TABLE public.service_bookings
  ADD CONSTRAINT service_bookings_status_check
  CHECK (status IN (
    'pending',
    'accepted',
    'rejected',
    'declined',
    'confirmed',
    'in_progress',
    'completed',
    'cancelled'
  ));

-- ─── 2. REPLICA IDENTITY FULL for Realtime ───────────────────────────────────
-- Required for Supabase Realtime postgres_changes filters (e.g. resident_id=eq...)
-- on UPDATE and DELETE events.
ALTER TABLE public.service_bookings REPLICA IDENTITY FULL;

-- ─── 3. Ensure Table is in supabase_realtime Publication ────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'service_bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.service_bookings;
  END IF;
END $$;

-- ─── 4. Verification ────────────────────────────────────────────────────────
SELECT
  tc.constraint_name,
  cc.check_clause
FROM information_schema.table_constraints tc
JOIN information_schema.check_constraints cc
  ON tc.constraint_name = cc.constraint_name
WHERE tc.table_name = 'service_bookings'
  AND tc.constraint_type = 'CHECK';
