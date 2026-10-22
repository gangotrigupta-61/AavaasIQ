-- =============================================================================
-- AavaasIQ: Allow residents to pre-register / insert their own deliveries
-- Run this in: Supabase Dashboard → SQL Editor
-- =============================================================================

-- 1. Ensure authenticated users have INSERT permission on deliveries
GRANT INSERT, SELECT, UPDATE ON public.deliveries TO authenticated;

-- 2. Allow residents to insert delivery entries for their own society
DROP POLICY IF EXISTS "Residents can create own delivery entries" ON public.deliveries;
CREATE POLICY "Residents can create own delivery entries"
  ON public.deliveries FOR INSERT
  TO authenticated
  WITH CHECK (
    resident_id = auth.uid() AND is_society_member(society_id)
  );

-- 3. Ensure residents can view their own deliveries
DROP POLICY IF EXISTS "Residents can view own deliveries" ON public.deliveries;
CREATE POLICY "Residents can view own deliveries"
  ON public.deliveries FOR SELECT
  TO authenticated
  USING (resident_id = auth.uid());

-- 4. Ensure security and admin can view all deliveries in their society
DROP POLICY IF EXISTS "Security and admin can view society deliveries" ON public.deliveries;
DROP POLICY IF EXISTS "Security can view society deliveries" ON public.deliveries;
CREATE POLICY "Security can view society deliveries"
  ON public.deliveries FOR SELECT
  TO authenticated
  USING (
    is_society_security(society_id) OR is_society_admin(society_id)
  );
