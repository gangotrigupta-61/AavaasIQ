// supabase/functions/link-phone-identity/index.ts
//
// AavaasIQ — Phone Identity Check & Safe Account Linking Edge Function (Phase 2)
//
// Modes:
//  1. action = "check" (default, called right after OTP verification):
//     - Requires authenticated caller JWT with BOTH `user.phone` AND `user.phone_confirmed_at`.
//       NEVER trusts any client-supplied phone number.
//     - Looks up `public.profiles` by normalised E.164 phone.
//     - Returns:
//        * "new_user"                      — no existing profile uses this phone
//        * "already_linked"                — phone already linked to caller's own UUID
//        * "duplicate_phone_error"         — >1 profiles share this phone (blocked)
//        * "requires_account_verification" — single legacy profile found on a DIFFERENT UUID;
//                                            never auto-links — returns maskedEmail only
//
//  2. action = "confirm_link" (called after user enters existing email + password):
//     - Requires authenticated caller JWT with BOTH `user.phone` AND `user.phone_confirmed_at`.
//     - Proves ownership of the existing email/password account via GoTrue signInWithPassword.
//     - Verifies signed-in user matches the matched legacy profile ID.
//     - Never deletes an existing user or profile; only deletes the ephemeral
//       phone-only OTP user (strictly verified to have no profile and no email)
//       immediately before linking the verified phone to the existing Auth identity.
//     - Never logs passwords, session tokens, or full PII.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? SERVICE_ROLE_KEY;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/** Extract digits-only and return canonical E.164 (`+<digits>`). */
function toE164(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return `+${digits}`;
}

/**
 * Normalise a legacy `profiles.phone` value for comparison against an E.164 OTP phone.
 * Handles web-format `+919876543210`, spaced `+91 98765 43210`, legacy 10-digit
 * Indian local numbers `9876543210` / `09876543210`, and missing leading `+`.
 */
function normaliseCandidateToE164(raw: string, otpE164: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (trimmed.startsWith('+')) {
    return `+${digits}`;
  }
  const localDigits = digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
  if (localDigits.length === 10 && otpE164.startsWith('+91')) {
    return `+91${localDigits}`;
  }
  return `+${digits}`;
}

/** Mask an email address for hint display without exposing full PII (e.g. `ra***@gmail.com`). */
function maskEmail(email: string): string {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex);
  if (local.length <= 2) return `${local[0]}***${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}${domain}`;
}

interface RequestBody {
  action?: 'check' | 'confirm_link';
  email?: string;
  password?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    // ── 1. Verify caller JWT ────────────────────────────────────────────────
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return json({ action: 'error', message: 'Missing authorization header.' }, 401);
    }
    const callerToken = authHeader.slice(7);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: { user: newUser }, error: userErr } = await admin.auth.getUser(callerToken);
    if (userErr || !newUser) {
      return json({ action: 'error', message: 'Invalid or expired verification session.' }, 401);
    }

    // ── 2. Enforce verified phone on authenticated Supabase user record ─────
    // CRITICAL: NEVER accept a client-supplied phone number from the request body.
    if (!newUser.phone) {
      return json(
        { action: 'error', message: 'Authenticated account does not have a phone number.' },
        400,
      );
    }
    if (!newUser.phone_confirmed_at) {
      return json(
        { action: 'error', message: 'Phone number verification is required.' },
        403,
      );
    }

    const otpE164 = toE164(newUser.phone);
    const otpDigits = otpE164.replace(/\D/g, '');
    if (!otpE164 || otpDigits.length < 7) {
      return json(
        { action: 'error', message: 'Authenticated phone number is not valid E.164.' },
        400,
      );
    }

    // Parse request action & optional confirmation credentials
    let body: RequestBody = {};
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === 'object') {
        body = parsed as RequestBody;
      }
    } catch {
      // Empty body defaults to action = 'check'
    }
    const mode = body.action === 'confirm_link' ? 'confirm_link' : 'check';

    // ── 3. Check if caller already owns a profile ───────────────────────────
    const { data: newUserOwnProfile, error: ownProfileErr } = await admin
      .from('profiles')
      .select('id, phone')
      .eq('id', newUser.id)
      .maybeSingle();

    if (ownProfileErr) {
      console.error('[link-phone-identity] own profile lookup error:', ownProfileErr.message);
      return json({ action: 'error', message: 'Database error during account lookup.' }, 500);
    }

    // ── 4. Look up candidate matches in public.profiles ─────────────────────
    const suffix2 = otpDigits.slice(-2);
    const { data: candidates, error: profilesErr } = await admin
      .from('profiles')
      .select('id, phone')
      .not('phone', 'is', null)
      .ilike('phone', `%${suffix2}%`)
      .limit(1000);

    if (profilesErr) {
      console.error('[link-phone-identity] profiles query error:', profilesErr.message);
      return json({ action: 'error', message: 'Database error during profile lookup.' }, 500);
    }

    const matches = (candidates ?? []).filter(
      (row: { id: string; phone: string | null }) =>
        row.phone && normaliseCandidateToE164(row.phone, otpE164) === otpE164,
    );

    // ── 5. No matching phone in profiles ────────────────────────────────────
    if (matches.length === 0) {
      if (newUserOwnProfile) {
        // User already owns a profile on this verified Auth user
        await admin
          .from('profiles')
          .update({ phone_verified_at: new Date().toISOString() })
          .eq('id', newUser.id);
        return json({ action: 'already_linked' }, 200);
      }
      return json({ action: 'new_user' }, 200);
    }

    // ── 6. Duplicate profiles.phone → block and alert support ───────────────
    if (matches.length > 1) {
      console.error(
        `[link-phone-identity] Duplicate profiles.phone detected for phone ending ***${otpDigits.slice(-4)}`,
      );
      return json({
        action: 'duplicate_phone_error',
        message: 'Multiple accounts are associated with this phone number. Please contact support.',
      }, 200);
    }

    const existingProfile = matches[0];

    // ── 7. Phone already belongs to THIS exact Auth user ────────────────────
    if (existingProfile.id === newUser.id) {
      await admin
        .from('profiles')
        .update({ phone_verified_at: new Date().toISOString() })
        .eq('id', newUser.id);
      return json({ action: 'already_linked' }, 200);
    }

    // ── 8. Phone belongs to a DIFFERENT existing Auth user ──────────────────
    // Safety guard: never merge or delete if caller already has its own profile or email
    if (newUserOwnProfile || newUser.email) {
      console.error('[link-phone-identity] Conflict: caller already owns an account', newUser.id);
      return json({
        action: 'duplicate_phone_error',
        message: 'Account conflict detected for this phone number. Please contact support.',
      }, 200);
    }

    const existingUserId = existingProfile.id;
    const { data: existingAuthData, error: existingAuthErr } =
      await admin.auth.admin.getUserById(existingUserId);

    if (existingAuthErr || !existingAuthData?.user) {
      console.error('[link-phone-identity] Existing auth user lookup failed:', existingAuthErr?.message);
      return json({ action: 'error', message: 'Could not locate existing user account.' }, 500);
    }

    const existingUser = existingAuthData.user;

    // Never overwrite a different confirmed phone already attached to the existing Auth user
    if (existingUser.phone && toE164(existingUser.phone) !== otpE164) {
      return json({
        action: 'error',
        message: 'The matching account already has a different verified mobile number. Please contact support.',
      }, 409);
    }

    if (!existingUser.email) {
      return json({
        action: 'error',
        message: 'Existing account cannot be verified automatically. Please contact support.',
      }, 409);
    }

    // ── Mode 1 ("check"): Do NOT auto-link — require email/password challenge
    if (mode === 'check') {
      return json({
        action: 'requires_account_verification',
        maskedEmail: maskEmail(existingUser.email),
        message:
          'An existing AavaasIQ account uses this mobile number. Please confirm your email and password to link your number safely.',
      }, 200);
    }

    // ── Mode 2 ("confirm_link"): Verify email + password ownership first ────
    const submittedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const submittedPassword = typeof body.password === 'string' ? body.password : '';

    if (!submittedEmail || !submittedPassword) {
      return json({
        action: 'invalid_credentials',
        message: 'Please enter both your email address and password.',
      }, 400);
    }

    if (submittedEmail !== existingUser.email.toLowerCase()) {
      return json({
        action: 'invalid_credentials',
        message: 'Invalid email or password. Please try again.',
      }, 401);
    }

    // Verify password directly via stateless GoTrue signInWithPassword
    const authClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: signInData, error: signInErr } = await authClient.auth.signInWithPassword({
      email: existingUser.email,
      password: submittedPassword,
    });

    if (signInErr || !signInData.session || !signInData.user) {
      const errMsgLower = signInErr?.message?.toLowerCase() ?? '';
      if (errMsgLower.includes('email not confirmed')) {
        return json({
          action: 'invalid_credentials',
          message: 'Please confirm your account email address first, or contact support.',
        }, 403);
      }
      return json({
        action: 'invalid_credentials',
        message: 'Invalid email or password. Please try again.',
      }, 401);
    }

    // Strict identity match guard before mutating Auth users
    if (signInData.user.id !== existingUserId) {
      console.error('[link-phone-identity] Verified signIn user ID mismatch');
      return json({ action: 'error', message: 'Account verification mismatch.' }, 403);
    }

    // Delete ONLY the ephemeral phone-only OTP user (no profile, no email) so
    // auth.users.phone unique index is freed before updating the existing account.
    const { error: deleteErr } = await admin.auth.admin.deleteUser(newUser.id);
    if (deleteErr) {
      console.error('[link-phone-identity] deleteUser failed for temp user:', deleteErr.message);
      return json({ action: 'error', message: 'Failed to consolidate temporary phone session.' }, 500);
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(existingUserId, {
      phone: otpE164,
      phone_confirm: true,
    });
    if (updateErr) {
      console.error('[link-phone-identity] updateUserById failed:', updateErr.message);
      return json({
        action: 'error',
        message: 'Account verified, but phone linking failed. Please sign in and retry.',
      }, 500);
    }

    await admin
      .from('profiles')
      .update({ phone_verified_at: new Date().toISOString() })
      .eq('id', existingUserId);

    console.log(
      `[link-phone-identity] Linked verified phone (***${otpDigits.slice(-4)}) from ephemeral user ${newUser.id} to verified existing user ${existingUserId}`,
    );

    return json({
      action: 'linked',
      existingUserId,
      session: {
        access_token: signInData.session.access_token,
        refresh_token: signInData.session.refresh_token,
      },
    }, 200);
  } catch (err) {
    console.error('[link-phone-identity] Unhandled error:', err instanceof Error ? err.message : 'unknown');
    return json({ action: 'error', message: 'Internal server error' }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
    },
  });
}
