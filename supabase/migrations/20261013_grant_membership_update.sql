-- =============================================================================
-- AavaasIQ: Grant UPDATE on society_memberships for resident agreements & admin verification
-- Run this in: Supabase Dashboard → SQL Editor
-- =============================================================================

-- 1. Grant UPDATE on society_memberships to authenticated users
GRANT UPDATE ON public.society_memberships TO authenticated;

-- 2. Allow residents to update their own agreement_path and status
DROP POLICY IF EXISTS "Users can update own membership agreement" ON public.society_memberships;
CREATE POLICY "Users can update own membership agreement"
  ON public.society_memberships FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. Allow admins to update memberships in their society (verify / revoke)
DROP POLICY IF EXISTS "Admins can update society memberships" ON public.society_memberships;
CREATE POLICY "Admins can update society memberships"
  ON public.society_memberships FOR UPDATE
  TO authenticated
  USING (is_society_admin(society_id))
  WITH CHECK (is_society_admin(society_id));
