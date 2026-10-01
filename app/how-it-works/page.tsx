'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import {
  UserPlus,
  ShieldCheck,
  LayoutDashboard,
  Zap,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import Link from 'next/link';

const steps = [
  {
    number: '01',
    icon: UserPlus,
    title: 'Create Your Account',
    desc: 'Sign up in under 2 minutes. Choose your role and complete the registration wizard — no training required.',
    details: [
      'Select your community role',
      'Enter basic personal details',
      'Add society name, flat, or service category',
      'Account is ready immediately',
    ],
    iconColor: 'text-primary-600 dark:text-primary-400',
    iconBg: 'bg-primary-50 dark:bg-primary-950/50',
    activeBg: 'bg-primary-50/60 dark:bg-primary-950/20',
    activeBorder: 'border-primary-300 dark:border-primary-700',
    numColor: 'text-primary-500 dark:text-primary-500',
    dotColor: 'bg-primary-500',
    progressColor: 'bg-primary-500',
  },
  {
    number: '02',
    icon: ShieldCheck,
    title: 'Get Verified',
    desc: 'Society membership is verified through your society name and flat details. Service professionals are onboarded through the Admin portal.',
    details: [
      'Residents: society name + flat number',
      'Admins: society name + unit count',
      'Security: assigned by admin',
      'Providers: category + experience',
    ],
    iconColor: 'text-green-600 dark:text-green-400',
    iconBg: 'bg-green-50 dark:bg-green-950/50',
    activeBg: 'bg-green-50/60 dark:bg-green-950/20',
    activeBorder: 'border-green-300 dark:border-green-700',
    numColor: 'text-green-500 dark:text-green-500',
    dotColor: 'bg-green-500',
    progressColor: 'bg-green-500',
  },
  {
    number: '03',
    icon: LayoutDashboard,
    title: 'Access Your Portal',
    desc: "After login, you land directly on your role-specific dashboard. No clutter from features that don't apply to you.",
    details: [
      'Resident: visitors, deliveries, complaints',
      'Admin: residents, analytics, notices',
      'Security: gate log, delivery log',
      'Provider: bookings, schedule, earnings',
    ],
    iconColor: 'text-amber-600 dark:text-amber-400',
    iconBg: 'bg-amber-50 dark:bg-amber-950/50',
    activeBg: 'bg-amber-50/60 dark:bg-amber-950/20',
    activeBorder: 'border-amber-300 dark:border-amber-700',
    numColor: 'text-amber-500 dark:text-amber-500',
    dotColor: 'bg-amber-500',
    progressColor: 'bg-amber-500',
  },
  {
    number: '04',
    icon: Zap,
    title: 'Manage in Real Time',
    desc: 'AavaasIQ uses real-time data sync — when security logs a visitor, the resident sees it instantly.',
    details: [
      'Live visitor and delivery updates',
      'Instant complaint status changes',
      'Real-time booking notifications',
      'Admin analytics always current',
    ],
    iconColor: 'text-rose-600 dark:text-rose-400',
    iconBg: 'bg-rose-50 dark:bg-rose-950/50',
    activeBg: 'bg-rose-50/60 dark:bg-rose-950/20',
    activeBorder: 'border-rose-300 dark:border-rose-700',
    numColor: 'text-rose-500 dark:text-rose-500',
    dotColor: 'bg-rose-500',
    progressColor: 'bg-rose-500',
  },
];

const AUTO_INTERVAL = 5000;

export default function HowItWorksPage() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [animating, setAnimating] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const goTo = useCallback(
    (idx: number) => {
      if (idx === active || animating) return;
      setAnimating(true);
      setTimeout(() => {
        setActive(idx);
        setAnimating(false);
      }, 180);
    },
    [active, animating],
  );

  const goNext = useCallback(() => {
    goTo((active + 1) % steps.length);
  }, [active, goTo]);

  const goPrev = useCallback(() => {
    goTo((active - 1 + steps.length) % steps.length);
  }, [active, goTo]);

  const handleManual = useCallback(
    (idx: number) => {
      setPaused(true);
      goTo(idx);
    },
    [goTo],
  );

  useEffect(() => {
    if (paused) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setAnimating(true);
      setTimeout(() => {
        setActive((prev) => (prev + 1) % steps.length);
        setAnimating(false);
      }, 180);
    }, AUTO_INTERVAL);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [paused]);

  const step = steps[active];
  const StepIcon = step.icon;

  return (
    <>
      <Navbar />
      <main className="pt-16 bg-white dark:bg-[#0b0f17] min-h-screen transition-colors">

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section className="py-16 sm:py-20 px-4 text-center border-b border-neutral-100 dark:border-neutral-800">
          <div className="max-w-3xl mx-auto">
            <p className="text-xs font-semibold text-primary-600 dark:text-primary-400 tracking-widest uppercase mb-3">
              How It Works
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-neutral-900 dark:text-neutral-50 leading-tight tracking-tight">
              Up and running in minutes
            </h1>
            <p className="mt-4 text-base sm:text-lg text-neutral-500 dark:text-neutral-400 max-w-xl mx-auto leading-relaxed">
              AavaasIQ is designed for immediate use — no complex setup, no training required.
            </p>

            {/* Journey pill indicators */}
            <div className="mt-8 flex items-center justify-center gap-1 sm:gap-2 flex-wrap">
              {steps.map((s, i) => (
                <div key={s.number} className="flex items-center gap-1 sm:gap-2">
                  <button
                    onClick={() => handleManual(i)}
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
                      i === active
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 hover:bg-primary-50 dark:hover:bg-primary-950/40 hover:text-primary-600 dark:hover:text-primary-400'
                    }`}
                  >
                    <span className="font-bold">{s.number}</span>
                    <span className="hidden sm:inline">{s.title.split(' ')[0]}</span>
                  </button>
                  {i < steps.length - 1 && (
                    <ChevronRight className="w-3 h-3 text-neutral-300 dark:text-neutral-600 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Interactive Step Experience ───────────────────────────────── */}
        <section className="py-14 sm:py-20 px-4">
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 lg:gap-8 items-start">

              {/* Step Navigator */}
              <nav aria-label="Step navigation" className="flex flex-row lg:flex-col gap-2 overflow-x-auto pb-2 lg:pb-0 scrollbar-none">
                {steps.map((s, i) => {
                  const SIcon = s.icon;
                  const isActive = i === active;
                  return (
                    <button
                      key={s.number}
                      onClick={() => handleManual(i)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`group flex items-center gap-3 px-4 py-3.5 rounded-xl border text-left transition-all duration-200 cursor-pointer shrink-0 lg:shrink ${
                        isActive
                          ? `${s.activeBorder} ${s.activeBg} shadow-sm`
                          : 'border-transparent hover:border-neutral-200 dark:hover:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                          isActive ? s.iconBg : 'bg-neutral-100 dark:bg-neutral-800'
                        } ${isActive ? 'scale-110' : 'group-hover:scale-105'}`}
                      >
                        <SIcon
                          className={`w-4 h-4 ${isActive ? s.iconColor : 'text-neutral-400 dark:text-neutral-500'}`}
                          strokeWidth={2}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className={`text-[10px] font-bold tracking-wider uppercase ${isActive ? s.numColor : 'text-neutral-400 dark:text-neutral-500'}`}>
                          {s.number}
                        </p>
                        <p className={`text-sm font-semibold leading-tight truncate ${isActive ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 dark:text-neutral-400'}`}>
                          {s.title}
                        </p>
                      </div>
                      {isActive && (
                        <ChevronRight className={`w-4 h-4 shrink-0 ml-auto hidden lg:block ${s.iconColor}`} />
                      )}
                    </button>
                  );
                })}

                {/* Auto-play status */}
                <button
                  onClick={() => setPaused((p) => !p)}
                  className="hidden lg:flex items-center gap-2 px-4 py-2.5 mt-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-500 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors cursor-pointer"
                >
                  <span className={`w-2 h-2 rounded-full ${paused ? 'bg-neutral-400' : 'bg-primary-500 animate-pulse'}`} />
                  {paused ? 'Auto-play paused' : 'Auto-playing'}
                </button>
              </nav>

              {/* Active Step Panel */}
              <div
                className={`relative rounded-2xl border ${step.activeBorder} ${step.activeBg} p-6 sm:p-8 transition-all duration-200 ${animating ? 'opacity-0 translate-y-1' : 'opacity-100 translate-y-0'}`}
              >
                {/* Icon + step number */}
                <div className="flex items-start justify-between mb-5">
                  <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl ${step.iconBg} flex items-center justify-center shadow-sm`}>
                    <StepIcon className={`w-7 h-7 sm:w-8 sm:h-8 ${step.iconColor}`} strokeWidth={1.75} />
                  </div>
                  <span className={`text-5xl sm:text-6xl font-black ${step.numColor} opacity-15 select-none leading-none`}>
                    {step.number}
                  </span>
                </div>

                {/* Content */}
                <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 mb-2 tracking-tight">
                  {step.title}
                </h2>
                <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed mb-5 max-w-lg">
                  {step.desc}
                </p>

                {/* Key points */}
                <ul className="space-y-2.5 mb-6">
                  {step.details.map((d) => (
                    <li key={d} className="flex items-start gap-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${step.iconColor}`} />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>

                {/* Progress bar */}
                <div className="h-0.5 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden mb-5">
                  <div
                    className={`h-full ${step.progressColor} rounded-full transition-all duration-500`}
                    style={{ width: `${((active + 1) / steps.length) * 100}%` }}
                  />
                </div>

                {/* Prev / Next */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => { setPaused(true); goPrev(); }}
                    disabled={active === 0}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>
                  <span className="text-xs text-neutral-400 dark:text-neutral-500 font-medium tabular-nums">
                    {active + 1} / {steps.length}
                  </span>
                  <button
                    onClick={() => { setPaused(true); goNext(); }}
                    disabled={active === steps.length - 1}
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold ${step.iconColor} hover:opacity-80 disabled:opacity-30 disabled:cursor-not-allowed transition-opacity cursor-pointer`}
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Dot indicators */}
                <div className="flex items-center justify-center gap-1.5 mt-4">
                  {steps.map((s, i) => (
                    <button
                      key={s.number}
                      onClick={() => handleManual(i)}
                      aria-label={`Go to step ${s.number}`}
                      className={`rounded-full transition-all duration-300 cursor-pointer ${
                        i === active ? `w-5 h-1.5 ${s.dotColor}` : 'w-1.5 h-1.5 bg-neutral-300 dark:bg-neutral-600 hover:bg-neutral-400 dark:hover:bg-neutral-500'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── CTA ──────────────────────────────────────────────────────── */}
        <section className="py-14 sm:py-16 px-4 bg-neutral-50 dark:bg-[#0c121e] border-t border-neutral-100 dark:border-neutral-800">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-3">
              Ready to get started?
            </h2>
            <p className="text-sm sm:text-base text-neutral-500 dark:text-neutral-400 mb-6 max-w-md mx-auto">
              Create your AavaasIQ account in under 2 minutes and start managing your society smarter.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <Link
                href="/signup"
                className="group min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white text-sm font-semibold shadow-sm hover:shadow-md active:scale-[0.98] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
              </Link>
              <Link
                href="/features"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 text-sm font-semibold hover:bg-neutral-50 dark:hover:bg-neutral-800 active:scale-[0.98] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                Explore Features
              </Link>
            </div>
          </div>
        </section>

        {/* ── Prev / Next Navigation ───────────────────────────────────── */}
        <section className="py-10 sm:py-12 px-4 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-[#0b0f17]">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href="/features"
              className="group min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 dark:text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform duration-150" />
              <span>Platform Features</span>
            </Link>
            <Link
              href="/roles"
              className="group min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-primary-600 dark:text-primary-400 hover:underline transition-colors"
            >
              <span>Next: Roles &amp; Stakeholders</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
            </Link>
          </div>
        </section>

      </main>
      <Footer />
    </>
  );
}
