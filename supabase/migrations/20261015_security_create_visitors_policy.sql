-- =============================================================================
-- AavaasIQ: Allow Security and Admin to create / register visitors at the gate
-- Run this in: Supabase Dashboard → SQL Editor
-- =============================================================================

-- 1. Ensure authenticated users have INSERT permission on visitors
GRANT INSERT, SELECT, UPDATE ON public.visitors TO authenticated;

-- 2. Allow security and admin to create visitor entries for their society
DROP POLICY IF EXISTS "Security and admin can create visitors" ON public.visitors;
CREATE POLICY "Security and admin can create visitors"
  ON public.visitors FOR INSERT
  TO authenticated
  WITH CHECK (
    is_society_admin(society_id) OR is_society_security(society_id)
  );
