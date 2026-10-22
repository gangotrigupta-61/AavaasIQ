/**
 * VerifiedBadge — LinkedIn-style verification badge component.
 *
 * Renders a small blue checkmark badge that appears next to a resident's
 * name/avatar when verification_status === 'verified'.
 *
 * Usage:
 *   <VerifiedBadge />                    // default size
 *   <VerifiedBadge size="lg" />          // larger variant
 *   <VerifiedBadge showLabel />          // with "Verified" text label
 */

import { BadgeCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VerifiedBadgeProps {
  /** Visual size of the badge. Default: 'sm' */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Whether to show a "Verified" text label alongside the icon. Default: false */
  showLabel?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { icon: 12, wrapper: 'w-4 h-4', text: 'text-[10px]' },
  sm: { icon: 14, wrapper: 'w-5 h-5', text: 'text-xs' },
  md: { icon: 16, wrapper: 'w-6 h-6', text: 'text-sm' },
  lg: { icon: 20, wrapper: 'w-7 h-7', text: 'text-sm' },
};

/**
 * A LinkedIn-inspired blue verified badge.
 * Shows only when explicitly rendered — callers decide when to show it
 * based on verificationStatus === 'verified'.
 */
export function VerifiedBadge({ size = 'sm', showLabel = false, className }: VerifiedBadgeProps) {
  const s = SIZE_MAP[size];

  if (showLabel) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 text-blue-600 dark:text-blue-400',
          s.text,
          className,
        )}
        title="Identity verified by society admin"
        aria-label="Verified member"
      >
        <BadgeCheck
          size={s.icon}
          className="text-blue-600 dark:text-blue-400 shrink-0 fill-blue-100 dark:fill-blue-900/60"
          strokeWidth={2.5}
        />
        <span className="font-semibold">Verified</span>
      </span>
    );
  }

  return (
    <span
      className={cn('inline-flex items-center justify-center', s.wrapper, className)}
      title="Identity verified by society admin"
      aria-label="Verified member"
    >
      <BadgeCheck
        size={s.icon}
        className="text-blue-600 dark:text-blue-400 fill-blue-100 dark:fill-blue-900/60"
        strokeWidth={2.5}
      />
    </span>
  );
}

/**
 * Pending verification badge — shown to residents who have uploaded
 * their agreement but are awaiting admin review.
 */
export function PendingVerificationBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium',
        'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60',
        className,
      )}
      title="Your agreement is uploaded and awaiting admin verification"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
      Pending Verification
    </span>
  );
}
