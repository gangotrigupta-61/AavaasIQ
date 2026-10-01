'use client';

import { useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import {
  ArrowRight,
  CheckCircle,
  Home,
  Building2,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';

interface RoleData {
  icon: LucideIcon;
  label: string;
  shortLabel: string;
  tagline: string;
  desc: string;
  signupCta: string;
  signupHref: string;
  color: string;
  activeBg: string;
  activeTabBg: string;
  activeBorder: string;
  iconBg: string;
  features: string[];
}

const roles: RoleData[] = [
  {
    icon: Home,
    label: 'Resident',
    shortLabel: 'Resident',
    tagline: 'Your home, managed smartly',
    desc: 'A clean, simple portal that handles everything from expecting a guest to paying maintenance dues — all in one place.',
    signupCta: 'Sign Up as Resident',
    signupHref: '/signup',
    color: 'text-primary-600 dark:text-primary-400',
    activeBg: 'bg-primary-50/60 dark:bg-primary-950/20',
    activeTabBg: 'bg-primary-600',
    activeBorder: 'border-primary-300 dark:border-primary-700',
    iconBg: 'bg-primary-50 dark:bg-primary-950/50',
    features: [
      'Pre-register visitors with pass codes',
      'Track package deliveries in real time',
      'Raise and track complaints',
      'View and manage maintenance dues',
      'Book verified home service professionals',
      'Read society notices and RSVP to events',
      'Access emergency contacts instantly',
    ],
  },
  {
    icon: Building2,
    label: 'Society Admin',
    shortLabel: 'Admin',
    tagline: 'Run your society, not spreadsheets',
    desc: 'Complete control over residents, complaints, finances, and community communications — all from a unified admin portal.',
    signupCta: 'Sign Up as Admin',
    signupHref: '/signup',
    color: 'text-indigo-600 dark:text-indigo-400',
    activeBg: 'bg-indigo-50/60 dark:bg-indigo-950/20',
    activeTabBg: 'bg-indigo-600',
    activeBorder: 'border-indigo-300 dark:border-indigo-700',
    iconBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    features: [
      'Full residents directory with flat assignments',
      'Analytics: complaint rates, collection %, traffic',
      'Publish notices to all residents instantly',
      'Track and resolve complaints with priority',
      'Maintenance billing and collection oversight',
      'Manage verified service partner listings',
      'Society settings and configuration',
    ],
  },
  {
    icon: ShieldCheck,
    label: 'Security Staff',
    shortLabel: 'Security',
    tagline: 'Gate-to-gate visibility',
    desc: 'A focused, no-clutter console to manage gate activity, verify visitors, and handle emergencies with confidence.',
    signupCta: 'Sign Up as Security',
    signupHref: '/signup',
    color: 'text-green-600 dark:text-green-400',
    activeBg: 'bg-green-50/60 dark:bg-green-950/20',
    activeTabBg: 'bg-green-600',
    activeBorder: 'border-green-300 dark:border-green-700',
    iconBg: 'bg-green-50 dark:bg-green-950/50',
    features: [
      'Verify pre-approved visitors with pass codes',
      'Add and approve walk-in visitors',
      'Log delivery arrivals with flat and courier',
      'Full gate entry and exit audit trail',
      'One-tap access to emergency contacts',
      'Society security and admin escalation lines',
    ],
  },
  {
    icon: Wrench,
    label: 'Service Professional',
    shortLabel: 'Provider',
    tagline: 'Grow your business, one booking at a time',
    desc: 'A clean partner desk to manage bookings, view your schedule, and track monthly earnings as a verified provider.',
    signupCta: 'Sign Up as Service Pro',
    signupHref: '/signup',
    color: 'text-orange-600 dark:text-orange-400',
    activeBg: 'bg-orange-50/60 dark:bg-orange-950/20',
    activeTabBg: 'bg-orange-600',
    activeBorder: 'border-orange-300 dark:border-orange-700',
    iconBg: 'bg-orange-50 dark:bg-orange-950/50',
    features: [
      'Receive booking requests from residents',
      'Accept or decline jobs from your phone',
      'View daily and weekly job schedule',
      'Update job status (in-progress, completed)',
      'Track monthly earnings and transactions',
      'Build reputation through resident ratings',
    ],
  },
];

export default function RolesPage() {
  const [active, setActive] = useState(0);
  const [animating, setAnimating] = useState(false);

  const handleSelect = (idx: number) => {
    if (idx === active) return;
    setAnimating(true);
    setTimeout(() => {
      setActive(idx);
      setAnimating(false);
    }, 160);
  };

  const role = roles[active];
  const RoleIcon = role.icon;

  return (
    <>
      <Navbar />
      <main className="pt-16 bg-white dark:bg-[#0b0f17] min-h-screen transition-colors">

        {/* ── Hero ───────────────────────────────────────────────────── */}
        <section className="py-16 sm:py-20 px-4 text-center border-b border-neutral-100 dark:border-neutral-800">
          <div className="max-w-3xl mx-auto">
            <p className="text-xs font-semibold text-primary-600 dark:text-primary-400 tracking-widest uppercase mb-3">
              Roles &amp; Access
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-neutral-900 dark:text-neutral-50 leading-tight tracking-tight">
              The right tools for every role
            </h1>
            <p className="mt-4 text-base sm:text-lg text-neutral-500 dark:text-neutral-400 max-w-xl mx-auto leading-relaxed">
              Every stakeholder in a housing society sees only what they need. No role sees irrelevant features.
            </p>

            {/* Role selector pills (hero level) */}
            <p className="mt-8 text-sm font-medium text-neutral-500 dark:text-neutral-400">
              Choose a role to explore
            </p>
          </div>
        </section>

        {/* ── Interactive Role Explorer ───────────────────────────────── */}
        <section className="py-12 sm:py-16 px-4">
          <div className="max-w-5xl mx-auto">

            {/* Role Selector Tabs */}
            <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-2 scrollbar-none mb-8 sm:mb-10">
              {roles.map((r, i) => {
                const RIcon = r.icon;
                const isActive = i === active;
                return (
                  <button
                    key={r.label}
                    onClick={() => handleSelect(i)}
                    aria-pressed={isActive}
                    className={`group flex items-center gap-2 px-4 sm:px-5 py-3 rounded-xl border text-sm font-semibold transition-all duration-200 cursor-pointer shrink-0 ${
                      isActive
                        ? `${r.activeTabBg} text-white border-transparent shadow-sm`
                        : 'bg-white dark:bg-[#131924] border-neutral-200 dark:border-[#222b3d] text-neutral-600 dark:text-neutral-400 hover:border-neutral-300 dark:hover:border-neutral-600 hover:-translate-y-0.5 hover:shadow-sm'
                    }`}
                  >
                    <RIcon
                      className={`w-4 h-4 transition-transform duration-200 ${isActive ? 'text-white scale-110' : `${r.color} group-hover:scale-105`}`}
                      strokeWidth={2}
                    />
                    <span className="hidden sm:inline">{r.label}</span>
                    <span className="sm:hidden">{r.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Detail Panel */}
            <div
              className={`rounded-2xl border ${role.activeBorder} ${role.activeBg} overflow-hidden transition-all duration-200 ${animating ? 'opacity-0 translate-y-1' : 'opacity-100 translate-y-0'}`}
            >
              <div className="grid grid-cols-1 md:grid-cols-[1fr_1px_1fr] gap-0">

                {/* Left: Role summary */}
                <div className="p-6 sm:p-8">
                  {/* Icon + role label */}
                  <div className="flex items-center gap-4 mb-5">
                    <div className={`w-14 h-14 rounded-2xl ${role.iconBg} flex items-center justify-center shadow-sm`}>
                      <RoleIcon className={`w-7 h-7 ${role.color}`} strokeWidth={1.75} />
                    </div>
                    <div>
                      <h2 className={`text-xl sm:text-2xl font-bold ${role.color} tracking-tight`}>
                        {role.label}
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-medium">
                        {role.tagline}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed mb-6">
                    {role.desc}
                  </p>

                  <Link
                    href={role.signupHref}
                    className={`group inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white ${role.activeTabBg} hover:opacity-90 active:scale-[0.98] transition-all duration-150 shadow-sm hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500`}
                  >
                    <span>{role.signupCta}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
                  </Link>
                </div>

                {/* Divider */}
                <div className={`hidden md:block w-px bg-neutral-200 dark:bg-neutral-700/60 self-stretch`} />

                {/* Right: Features list */}
                <div className="p-6 sm:p-8 border-t md:border-t-0 border-neutral-200 dark:border-neutral-700/60">
                  <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 tracking-widest uppercase mb-4">
                    What you can do
                  </p>
                  <ul className="space-y-3">
                    {role.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                        <CheckCircle className={`w-4 h-4 shrink-0 mt-0.5 ${role.color}`} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Role switcher dots */}
            <div className="flex items-center justify-center gap-2 mt-6">
              {roles.map((r, i) => (
                <button
                  key={r.label}
                  onClick={() => handleSelect(i)}
                  aria-label={`Select ${r.label}`}
                  className={`rounded-full transition-all duration-300 cursor-pointer ${
                    i === active
                      ? `w-5 h-1.5 ${r.activeTabBg}`
                      : 'w-1.5 h-1.5 bg-neutral-300 dark:bg-neutral-600 hover:bg-neutral-400 dark:hover:bg-neutral-500'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ── CTA ──────────────────────────────────────────────────────── */}
        <section className="py-14 sm:py-16 px-4 bg-neutral-50 dark:bg-[#0c121e] border-t border-neutral-100 dark:border-neutral-800">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-3 tracking-tight">
              Which role are you?
            </h2>
            <p className="text-neutral-500 dark:text-neutral-400 mb-6 text-sm sm:text-base">
              AavaasIQ guides you to the correct portal based on your role during sign-up.
            </p>
            <Link
              href="/signup"
              className="group min-h-[44px] inline-flex items-center justify-center gap-2 px-8 py-3 rounded-lg bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white text-sm font-semibold shadow-sm hover:shadow-md active:scale-[0.98] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
            </Link>
          </div>
        </section>

        {/* ── Prev / Next Navigation ───────────────────────────────────── */}
        <section className="py-10 sm:py-12 px-4 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-[#0b0f17]">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href="/how-it-works"
              className="group min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 dark:text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              <ArrowRight className="w-4 h-4 rotate-180 group-hover:-translate-x-0.5 transition-transform duration-150" />
              <span>How It Works</span>
            </Link>
            <Link
              href="/services"
              className="group min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-primary-600 dark:text-primary-400 hover:underline transition-colors"
            >
              <span>Next: Home Services</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
            </Link>
          </div>
        </section>

      </main>
      <Footer />
    </>
  );
}


