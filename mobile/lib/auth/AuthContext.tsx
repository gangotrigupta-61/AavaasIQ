/**
 * AavaasIQ Mobile — Auth Context (Phase 2 Security Hardened)
 *
 * Manages Supabase Auth session (SecureStore), Phone OTP verification,
 * safe two-factor re-authentication for legacy account linking, and
 * profile/role resolution.
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import {
  FunctionsHttpError,
  type Session,
  type User,
  type AuthError,
} from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/supabase/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MobileUserProfile {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  role: UserRole;
  societyId: string | null;
  societyName: string | null;
  flatNumber: string | null;
  block: string | null;
  membershipStatus: string | null;
  verificationStatus: 'pending' | 'verified' | null;
  agreementPath: string | null;
  providerId?: string | null;
  providerName?: string | null;
  providerCategory?: string | null;
  phoneVerifiedAt: string | null;
  onboardingCompletedAt: string | null;
}

export interface SignInResult {
  error: string | null;
  role: UserRole | null;
}

/** Result returned by verifyOtp — drives navigation cleanly without stale state. */
export type OtpVerifyAction =
  | 'dashboard'         // Existing verified & onboarded user → go to role dashboard
  | 'new_user'          // Verified phone, no profile yet → show LandingView
  | 'incomplete'        // Profile exists without society/onboarding → LandingView
  | 'requires_link'     // Legacy unverified profile matches phone → require email+password auth
  | 'duplicate_phone'   // Multiple profiles share this phone → block
  | 'reVerify'          // Fallback if re-verification is needed
  | 'error';            // Verification or server error (temp session cleared)

export interface VerifyOtpResult {
  action: OtpVerifyAction;
  role: UserRole | null;
  error: string | null;
}

export interface ConfirmLinkResult {
  success: boolean;
  role: UserRole | null;
  fatalSessionError?: boolean;
  error: string | null;
}

export interface PendingAccountLink {
  maskedEmail: string | null;
  phone: string;
}

export type OnboardingStatus =
  | 'loading'
  | 'new_user'
  | 'incomplete'
  | 'complete'
  | 'link_required';

interface LinkPhoneResponse {
  action:
    | 'new_user'
    | 'already_linked'
    | 'requires_account_verification'
    | 'linked'
    | 'invalid_credentials'
    | 'reVerify'
    | 'duplicate_phone_error'
    | 'error';
  message?: string;
  maskedEmail?: string;
  existingUserId?: string;
  session?: {
    access_token: string;
    refresh_token: string;
  };
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: MobileUserProfile | null;
  loading: boolean;
  authError: string | null;
  onboardingStatus: OnboardingStatus;
  pendingLink: PendingAccountLink | null;

  signIn: (email: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;

  signInWithOtp: (phone: string) => Promise<{ error: AuthError | null }>;
  verifyOtp: (phone: string, token: string) => Promise<VerifyOtpResult>;
  confirmPhoneAccountLink: (email: string, password: string) => Promise<ConfirmLinkResult>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function parseEdgeErrorPayload(err: unknown): Promise<LinkPhoneResponse | null> {
  if (err instanceof FunctionsHttpError && err.context) {
    try {
      const payload = await err.context.json();
      if (payload && typeof payload === 'object') {
        return payload as LinkPhoneResponse;
      }
    } catch {
      // Response body was not JSON
    }
  }
  return null;
}

async function clearSupabaseSession(): Promise<void> {
  try {
    await supabase.auth.signOut();
  } catch {
    // Fallback to local-only clear so SecureStore never keeps a dead/invalid token
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  }
}

async function fetchUserProfile(userId: string): Promise<MobileUserProfile | null> {
  try {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, full_name, phone, avatar_url, role, created_at, phone_verified_at, onboarding_completed_at')
      .eq('id', userId)
      .maybeSingle();

    if (profileError) {
      console.error('[AuthContext] Profile fetch error:', profileError.message);
      return null;
    }

    if (!profile) {
      return null;
    }

    const role = profile.role as UserRole;

    if (role === 'provider') {
      const { data: pro } = await supabase
        .from('service_providers')
        .select('id, name, category, society_id, societies(id, name)')
        .eq('user_id', userId)
        .maybeSingle();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const society = (pro?.societies as any) ?? null;

      return {
        id: userId,
        fullName: profile.full_name || '',
        phone: profile.phone || null,
        email: null,
        avatarUrl: profile.avatar_url || null,
        role,
        societyId: pro?.society_id ?? null,
        societyName: society?.name ?? null,
        flatNumber: null,
        block: null,
        membershipStatus: null,
        verificationStatus: null,
        agreementPath: null,
        providerId: pro?.id ?? null,
        providerName: pro?.name ?? null,
        providerCategory: pro?.category ?? null,
        phoneVerifiedAt: profile.phone_verified_at ?? null,
        onboardingCompletedAt: profile.onboarding_completed_at ?? null,
      };
    }

    const { data: membership } = await supabase
      .from('society_memberships')
      .select('id, society_id, flat_number, block, status, agreement_path, verified_at, societies(id, name)')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle();

    const { data: anyMembership } = !membership
      ? await supabase
          .from('society_memberships')
          .select('id, society_id, flat_number, block, status, agreement_path, verified_at, societies(id, name)')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
      : { data: null };

    const mem = membership ?? anyMembership;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const society = (mem?.societies as any) ?? null;

    const verificationStatus: 'pending' | 'verified' | null =
      mem?.verified_at ? 'verified' :
      (mem?.status === 'active' || mem?.status === 'pending') ? 'pending' :
      null;

    return {
      id: userId,
      fullName: profile.full_name || '',
      phone: profile.phone || null,
      email: null,
      avatarUrl: profile.avatar_url || null,
      role,
      societyId: mem?.society_id ?? null,
      societyName: society?.name ?? null,
      flatNumber: mem?.flat_number ?? null,
      block: mem?.block ?? null,
      membershipStatus: mem?.status ?? null,
      verificationStatus,
      agreementPath: mem?.agreement_path ?? null,
      phoneVerifiedAt: profile.phone_verified_at ?? null,
      onboardingCompletedAt: profile.onboarding_completed_at ?? null,
    };
  } catch (err) {
    console.error('[AuthContext] fetchUserProfile unexpected error:', err);
    return null;
  }
}

function deriveOnboardingStatus(profile: MobileUserProfile | null): OnboardingStatus {
  if (!profile) return 'new_user';
  if (profile.onboardingCompletedAt || profile.societyId || profile.providerId) {
    return 'complete';
  }
  return 'incomplete';
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<MobileUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [onboardingStatus, setOnboardingStatus] = useState<OnboardingStatus>('loading');
  const [pendingLink, setPendingLink] = useState<PendingAccountLink | null>(null);

  const isLinkingRef = useRef(false);

  const resetSignedOutState = useCallback(async (errMsg: string | null = null) => {
    await clearSupabaseSession();
    setSession(null);
    setUser(null);
    setProfile(null);
    setPendingLink(null);
    setOnboardingStatus('new_user');
    setAuthError(errMsg);
  }, []);

  const loadProfile = useCallback(async (userId: string, userEmail: string | undefined): Promise<MobileUserProfile | null> => {
    const fetched = await fetchUserProfile(userId);
    if (fetched) {
      fetched.email = userEmail ?? null;
      setProfile(fetched);
      setPendingLink(null);
      setOnboardingStatus(deriveOnboardingStatus(fetched));
      return fetched;
    } else {
      setProfile(null);
      setOnboardingStatus('new_user');
      return null;
    }
  }, []);

  const runPhoneIdentityCheck = useCallback(async (accessToken: string): Promise<{
    payload: LinkPhoneResponse | null;
    errorMessage: string | null;
  }> => {
    try {
      const { data: fnData, error: fnErr } = await supabase.functions.invoke<LinkPhoneResponse>(
        'link-phone-identity',
        {
          body: { action: 'check' },
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (fnErr) {
        const errPayload = await parseEdgeErrorPayload(fnErr);
        return {
          payload: errPayload,
          errorMessage:
            errPayload?.message ??
            (fnErr.message || 'Unable to verify mobile identity with server.'),
        };
      }

      if (!fnData) {
        return {
          payload: null,
          errorMessage: 'Empty response from identity verification service.',
        };
      }

      return { payload: fnData, errorMessage: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error verifying phone identity.';
      return { payload: null, errorMessage: msg };
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      if (!mounted) return;

      if (!initialSession?.user) {
        setSession(null);
        setUser(null);
        setProfile(null);
        setPendingLink(null);
        setOnboardingStatus('new_user');
        if (mounted) setLoading(false);
        return;
      }

      setSession(initialSession);
      setUser(initialSession.user);

      const fetched = await loadProfile(initialSession.user.id, initialSession.user.email);

      // If restored session has a phone but no profile yet, verify it isn't an unresolved
      // legacy phone match so the user cannot bypass account linking via app restart.
      if (!fetched && initialSession.user.phone) {
        const { payload, errorMessage } = await runPhoneIdentityCheck(initialSession.access_token);
        if (!mounted) return;

        if (errorMessage || !payload || payload.action === 'error' || payload.action === 'duplicate_phone_error') {
          await resetSignedOutState(payload?.message ?? errorMessage ?? 'Session could not be verified.');
        } else if (payload.action === 'requires_account_verification') {
          setPendingLink({
            maskedEmail: payload.maskedEmail ?? null,
            phone: initialSession.user.phone,
          });
          setOnboardingStatus('link_required');
        }
      }

      if (mounted) setLoading(false);
    }).catch(() => {
      if (mounted) {
        setOnboardingStatus('new_user');
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        if (!mounted || isLinkingRef.current) return;
        setSession(newSession);
        setUser(newSession?.user ?? null);
        if (newSession?.user) {
          await loadProfile(newSession.user.id, newSession.user.email);
        } else {
          setProfile(null);
          setPendingLink(null);
          setOnboardingStatus('new_user');
        }
      },
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile, resetSignedOutState, runPhoneIdentityCheck]);

  // ── Sign In (email+password — preserved internally) ───────────────────────
  const signIn = useCallback(async (email: string, password: string): Promise<SignInResult> => {
    setAuthError(null);
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      setLoading(false);
      const msg = 'Invalid email or password. Please try again.';
      setAuthError(msg);
      return { error: msg, role: null };
    }

    setSession(data.session);
    setUser(data.user);

    const userProfile = await loadProfile(data.user.id, data.user.email);
    setLoading(false);

    return { error: null, role: userProfile?.role ?? null };
  }, [loadProfile]);

  // ── Sign Out ──────────────────────────────────────────────────────────────
  const signOut = useCallback(async () => {
    setLoading(true);
    await resetSignedOutState(null);
    setLoading(false);
  }, [resetSignedOutState]);

  // ── Refresh Profile ───────────────────────────────────────────────────────
  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadProfile(user.id, user.email);
    }
  }, [user, loadProfile]);

  // ── Phase 2: Send OTP ─────────────────────────────────────────────────────
  const signInWithOtp = useCallback(async (phone: string): Promise<{ error: AuthError | null }> => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) {
      setAuthError(error.message);
    }
    return { error: error ?? null };
  }, []);

  // ── Phase 2: Verify OTP ───────────────────────────────────────────────────
  const verifyOtp = useCallback(async (
    phone: string,
    token: string,
  ): Promise<VerifyOtpResult> => {
    setAuthError(null);
    isLinkingRef.current = true;

    try {
      const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
      if (error || !data.session || !data.user) {
        const msg = error?.message ?? 'OTP verification failed.';
        setAuthError(msg);
        return { action: 'error', role: null, error: msg };
      }

      const { payload, errorMessage } = await runPhoneIdentityCheck(data.session.access_token);

      if (errorMessage || !payload || payload.action === 'error') {
        const errMsg = payload?.message ?? errorMessage ?? 'Unable to verify phone identity.';
        await resetSignedOutState(errMsg);
        return { action: 'error', role: null, error: errMsg };
      }

      if (payload.action === 'duplicate_phone_error') {
        const dupMsg = payload.message ?? 'Multiple accounts found for this phone number.';
        await resetSignedOutState(dupMsg);
        return { action: 'duplicate_phone', role: null, error: dupMsg };
      }

      if (payload.action === 'reVerify') {
        await resetSignedOutState(null);
        return { action: 'reVerify', role: null, error: null };
      }

      if (payload.action === 'requires_account_verification') {
        // Keep the temporary OTP session ONLY while user confirms email + password
        setSession(data.session);
        setUser(data.user);
        setProfile(null);
        setPendingLink({
          maskedEmail: payload.maskedEmail ?? null,
          phone: data.user.phone || phone,
        });
        setOnboardingStatus('link_required');
        return { action: 'requires_link', role: null, error: null };
      }

      // 'already_linked' or 'new_user'
      setPendingLink(null);
      setSession(data.session);
      setUser(data.user);

      const userProfile = await loadProfile(data.user.id, data.user.email);
      if (!userProfile) {
        return { action: 'new_user', role: null, error: null };
      }

      const status = deriveOnboardingStatus(userProfile);
      if (status === 'complete') {
        return { action: 'dashboard', role: userProfile.role, error: null };
      }

      return {
        action: 'incomplete',
        role: userProfile.role,
        error: null,
      };
    } finally {
      isLinkingRef.current = false;
    }
  }, [loadProfile, resetSignedOutState, runPhoneIdentityCheck]);

  // ── Phase 2 Security: Confirm Legacy Account Link via Email + Password ────
  const confirmPhoneAccountLink = useCallback(async (
    email: string,
    password: string,
  ): Promise<ConfirmLinkResult> => {
    setAuthError(null);
    isLinkingRef.current = true;

    try {
      const { data: currentSessionData } = await supabase.auth.getSession();
      const accessToken = currentSessionData.session?.access_token ?? session?.access_token;

      if (!accessToken) {
        const expiredMsg = 'Phone verification session expired. Please verify your mobile number again.';
        await resetSignedOutState(expiredMsg);
        return { success: false, role: null, fatalSessionError: true, error: expiredMsg };
      }

      const { data: fnData, error: fnErr } = await supabase.functions.invoke<LinkPhoneResponse>(
        'link-phone-identity',
        {
          body: { action: 'confirm_link', email: email.trim(), password },
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      let resolvedPayload: LinkPhoneResponse | null = fnData ?? null;
      let httpErrorMsg: string | null = null;

      if (fnErr) {
        resolvedPayload = await parseEdgeErrorPayload(fnErr);
        httpErrorMsg = resolvedPayload?.message ?? fnErr.message ?? 'Verification failed.';
      }

      if (resolvedPayload?.action === 'invalid_credentials') {
        const credMsg = resolvedPayload.message ?? 'Invalid email or password. Please try again.';
        setAuthError(credMsg);
        return { success: false, role: null, fatalSessionError: false, error: credMsg };
      }

      if (fnErr || !resolvedPayload || resolvedPayload.action !== 'linked' || !resolvedPayload.session) {
        const fatalMsg =
          resolvedPayload?.message ??
          httpErrorMsg ??
          'Unable to link phone number to existing account.';
        await resetSignedOutState(fatalMsg);
        return { success: false, role: null, fatalSessionError: true, error: fatalMsg };
      }

      const { data: linkedData, error: setErr } = await supabase.auth.setSession({
        access_token: resolvedPayload.session.access_token,
        refresh_token: resolvedPayload.session.refresh_token,
      });

      if (setErr || !linkedData.session || !linkedData.user) {
        const swapMsg = 'Account linked, but session setup failed. Please verify with OTP again.';
        await resetSignedOutState(swapMsg);
        return { success: false, role: null, fatalSessionError: true, error: swapMsg };
      }

      setPendingLink(null);
      setSession(linkedData.session);
      setUser(linkedData.user);

      const userProfile = await loadProfile(linkedData.user.id, linkedData.user.email);
      return {
        success: true,
        role: userProfile?.role ?? null,
        error: null,
      };
    } finally {
      isLinkingRef.current = false;
    }
  }, [loadProfile, resetSignedOutState, session?.access_token]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        authError,
        onboardingStatus,
        pendingLink,
        signIn,
        signOut,
        refreshProfile,
        signInWithOtp,
        verifyOtp,
        confirmPhoneAccountLink,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('[AavaasIQ] useAuth must be used within AuthProvider');
  }
  return ctx;
}
