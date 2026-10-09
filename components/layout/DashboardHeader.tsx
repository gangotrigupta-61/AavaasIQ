'use client';

import { useState } from 'react';
import {
  Menu,
  ChevronDown,
  User,
  Settings,
  LogOut,
  Home,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { getInitials } from '@/lib/utils';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

interface DashboardHeaderProps {
  title: string;
  onMenuToggle: () => void;
  userName: string;
  userSubtitle?: string;
  homeHref?: string;
  hideSearch?: boolean;
}

export default function DashboardHeader({
  title,
  onMenuToggle,
  userName,
  userSubtitle,
  homeHref,
}: DashboardHeaderProps) {
  const pathname = usePathname();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Determine profile and settings URLs dynamically based on active route
  const isResident =
    pathname.startsWith('/resident') ||
    (!pathname.startsWith('/admin') &&
      !pathname.startsWith('/security') &&
      !pathname.startsWith('/provider'));
  const profileUrl = isResident
    ? '/resident/profile'
    : pathname.startsWith('/admin')
      ? '/admin/settings'
      : pathname.startsWith('/security')
        ? '/security/settings'
        : '/provider/settings';
  const settingsUrl = isResident
    ? '/resident/settings'
    : pathname.startsWith('/admin')
      ? '/admin/settings'
      : pathname.startsWith('/security')
        ? '/security/settings'
        : '/provider/settings';

  return (
    <>
      {/* ── Main header bar ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 bg-white dark:bg-[#0f141c] border-b border-neutral-200 dark:border-neutral-800 shrink-0 transition-colors">
        {/* Top row: hamburger + home + right controls (pinned to top-right) */}
        <div className="flex items-center gap-2 sm:gap-3 h-14 px-4 sm:px-6">
          {/* Hamburger (mobile) */}
          <button
            onClick={onMenuToggle}
            className="lg:hidden p-2 rounded-lg text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Home button (desktop) */}
          {homeHref && pathname !== homeHref && (
            <Link
              href={homeHref}
              className="hidden lg:flex min-h-[34px] min-w-[34px] items-center justify-center p-1.5 rounded-lg text-neutral-400 dark:text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-primary-600 dark:hover:text-primary-400 transition-colors shrink-0"
              aria-label="Go to Dashboard"
              title="Dashboard Home"
            >
              <Home className="w-4 h-4" />
            </Link>
          )}

          {/* Right controls — pinned to top right */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            {/* Theme Toggle */}
            <ThemeToggle />

            {/* User avatar + dropdown */}
            <div className="relative">
              <button
                onClick={() => setDropdownOpen((prev) => !prev)}
                className="flex items-center gap-2 pl-1.5 pr-1 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                aria-label="User menu"
              >
                <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center shrink-0 shadow-sm">
                  <span className="text-white text-xs font-bold">{getInitials(userName || 'User')}</span>
                </div>
                <div className="hidden sm:block text-left min-w-0">
                  <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 leading-tight truncate max-w-[120px]">{userName}</p>
                  {userSubtitle && (
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate max-w-[120px]">{userSubtitle}</p>
                  )}
                </div>
                <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500 shrink-0" />
              </button>

              {/* Dropdown */}
              {dropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setDropdownOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-[#131924] border border-neutral-200 dark:border-[#222b3d] rounded-2xl shadow-xl z-30 py-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 py-2.5 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/50">
                      <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">{userName}</p>
                      {userSubtitle && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                          {userSubtitle}
                        </p>
                      )}
                    </div>

                    <div className="py-1">
                      <Link
                        href={profileUrl}
                        onClick={() => setDropdownOpen(false)}
                        className={cn(dropdownItemCls)}
                      >
                        <User className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                        <span>My Profile &amp; Pass</span>
                      </Link>
                      <Link
                        href={settingsUrl}
                        onClick={() => setDropdownOpen(false)}
                        className={cn(dropdownItemCls)}
                      >
                        <Settings className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                        <span>Account Settings</span>
                      </Link>
                    </div>

                    <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                    <div className="px-1 py-0.5">
                      <Link
                        href="/login"
                        onClick={() => setDropdownOpen(false)}
                        className={cn(dropdownItemCls, 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg mx-1')}
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Page title bar (shows current section name) */}
        {title && (
          <div className="hidden lg:flex items-center gap-1.5 px-6 pb-2">
            <h1 className="text-xs font-medium text-neutral-400 dark:text-neutral-500">{title}</h1>
          </div>
        )}
      </header>
    </>
  );
}

const dropdownItemCls =
  'flex items-center gap-2.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 hover:text-neutral-900 dark:hover:text-white transition-colors';
