/**
 * AavaasIQ Mobile — Role Constants
 *
 * Mirrors the role definitions used by:
 * - web lib/supabase/types.ts (UserRole type)
 * - web proxy.ts (ROLE_PORTAL map)
 * - web app/actions/auth.ts (ROLE_REDIRECTS map)
 *
 * DO NOT introduce new roles here — use only the existing 4 roles.
 */

import type { UserRole } from '@/lib/supabase/types';

/** All valid AavaasIQ user roles. */
export const VALID_ROLES: UserRole[] = ['resident', 'admin', 'security', 'provider'];

/**
 * Maps each role to the Expo Router route group path.
 * Must match the folder names in app/(resident)/, app/(provider)/, etc.
 */
export const ROLE_HOME_ROUTE: Record<UserRole, string> = {
  resident: '/(resident)/dashboard',
  admin:    '/(admin)/dashboard',
  security: '/(security)/dashboard',
  provider: '/(provider)/dashboard',
};

/** Human-readable label for each role. */
export const ROLE_LABEL: Record<UserRole, string> = {
  resident: 'Resident',
  admin:    'Society Admin',
  security: 'Security',
  provider: 'Service Provider',
};

/** Short label used in tab bars and badges. */
export const ROLE_SHORT_LABEL: Record<UserRole, string> = {
  resident: 'Resident',
  admin:    'Admin',
  security: 'Security',
  provider: 'Provider',
};
