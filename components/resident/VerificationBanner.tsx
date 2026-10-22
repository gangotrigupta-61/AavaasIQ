'use client';

/**
 * Resident Verification Status Banner — shown on the resident dashboard.
 *
 * - Fetches initial verification status from Supabase on mount.
 * - Subscribes to Supabase Realtime on society_memberships for the current
 *   user so that Admin verification instantly updates the UI without a page refresh.
 * - Shows:
 *   • "Pending Verification" amber banner while waiting
 *   • "Identity Verified" green/blue banner with VerifiedBadge once verified
 *   • Nothing for users with no membership or already verified (clean state)
 */

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getResidentVerificationStatus } from '@/app/actions/verification';
import { VerifiedBadge, PendingVerificationBadge } from '@/components/ui/VerifiedBadge';
import { ShieldCheck, Clock } from 'lucide-react';

interface VerificationBannerProps {
  /** Initial status from server (avoids flicker on first render). */
  initialStatus?: 'pending' | 'verified' | null;
  userId: string;
}

export function VerificationBanner({ initialStatus, userId }: VerificationBannerProps) {
  const [status, setStatus] = useState<'pending' | 'verified' | null>(initialStatus ?? null);

  useEffect(() => {
    // Initial fetch (covers the case where server prop was not passed)
    if (initialStatus === undefined) {
      getResidentVerificationStatus().then((result) => {
        if (result.verificationStatus !== undefined) {
          setStatus(result.verificationStatus);
        }
      });
    }

    // Subscribe to Supabase Realtime on society_memberships for this user
    const supabase = createClient();

    const channel = supabase
      .channel(`verification:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'society_memberships',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          // Derive verification status from verified_at
          const isVer = Boolean(payload.new?.verified_at);
          setStatus(isVer ? 'verified' : 'pending');
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, initialStatus]);

  // Don't show anything for null (no membership yet) or suppressed states
  if (!status) return null;

  if (status === 'verified') {
    return (
      <div className="flex items-center gap-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-xl px-4 py-3">
        <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/60 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-blue-800 dark:text-blue-200">
              Identity Verified
            </span>
            <VerifiedBadge size="sm" />
          </div>
          <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">
            Your society agreement has been approved. Full resident access granted.
          </p>
        </div>
      </div>
    );
  }

  // Pending
  return (
    <div className="flex items-center gap-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl px-4 py-3">
      <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center shrink-0">
        <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-amber-800 dark:text-amber-200">
            Verification Pending
          </span>
          <PendingVerificationBadge />
        </div>
        <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
          Your agreement has been uploaded. The society admin is reviewing it — no action needed.
        </p>
      </div>
    </div>
  );
}

interface ResidentWelcomeHeaderProps {
  userId: string;
  initialStatus?: 'pending' | 'verified' | null;
  firstName: string;
  greeting: string;
  greetingEmoji: string;
  initials: string;
}

/**
 * Resident Welcome Header — combines avatar, greeting, name with VerifiedBadge,
 * and the realtime verification banner in a single reactive container.
 */
export function ResidentWelcomeHeader({
  userId,
  initialStatus,
  firstName,
  greeting,
  greetingEmoji,
  initials,
}: ResidentWelcomeHeaderProps) {
  const [status, setStatus] = useState<'pending' | 'verified' | null>(initialStatus ?? null);

  useEffect(() => {
    if (initialStatus === undefined) {
      getResidentVerificationStatus().then((result) => {
        if (result.verificationStatus !== undefined) {
          setStatus(result.verificationStatus);
        }
      });
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`verification_header:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'society_memberships',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const isVer = Boolean(payload.new?.verified_at);
          setStatus(isVer ? 'verified' : 'pending');
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, initialStatus]);

  return (
    <div className="space-y-3">
      {/* ── Welcome Section with avatar + name + Verified Badge ────── */}
      <div className="flex items-center gap-3">
        <div className="relative w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center shrink-0 shadow-sm">
          <span className="text-white text-sm font-bold">{initials}</span>
          {status === 'verified' && (
            <span className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-[#0b0f17] rounded-full p-0.5 shadow-xs">
              <VerifiedBadge size="xs" />
            </span>
          )}
        </div>
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 leading-tight">
              {greeting}, {firstName} {greetingEmoji}
            </h2>
            {status === 'verified' && <VerifiedBadge size="sm" />}
            {status === 'pending' && <PendingVerificationBadge />}
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Here&apos;s what&apos;s happening in your society today
          </p>
        </div>
      </div>

      {/* ── Realtime Status Banner ─────────────────────────────────── */}
      {status === 'verified' && (
        <div className="flex items-center gap-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-xl px-4 py-3 animate-in fade-in duration-200">
          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/60 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-blue-800 dark:text-blue-200">
                Identity Verified
              </span>
              <VerifiedBadge size="sm" />
            </div>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">
              Your society agreement has been approved. Full resident access granted.
            </p>
          </div>
        </div>
      )}

      {status === 'pending' && (
        <div className="flex items-center gap-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl px-4 py-3">
          <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-amber-800 dark:text-amber-200">
                Verification Pending
              </span>
              <PendingVerificationBadge />
            </div>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
              Your agreement has been uploaded. The society admin is reviewing it — no action needed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

