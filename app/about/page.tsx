'use client';

import { useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import {
  Shield,
  Users,
  Wrench,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Zap,
  Lock,
  Home,
  Building2,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import Link from 'next/link';

const pillars = [
  {
    icon: Shield,
    iconBg: 'bg-primary-50 dark:bg-primary-950/60',
    iconColor: 'text-primary-600 dark:text-primary-400',
    hoverBorder: 'hover:border-primary-300 dark:hover:border-primary-700',
    title: 'Gate & Perimeter Security',
    desc: 'Real-time visitor passcode validation and instant delivery notifications to residents.',
    size: 'md:col-span-1',
  },
  {
    icon: Users,
    iconBg: 'bg-indigo-50 dark:bg-indigo-950/60',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    hoverBorder: 'hover:border-indigo-300 dark:hover:border-indigo-700',
    title: 'Community Governance',
    desc: 'Broadcast notices, coordinate meetings, and handle grievances systematically.',
    size: 'md:col-span-1',
  },
  {
    icon: Wrench,
    iconBg: 'bg-amber-50 dark:bg-amber-950/60',
    iconColor: 'text-amber-600 dark:text-amber-400',
    hoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700',
    title: 'Facility Maintenance',
    desc: 'Maintenance collections, vendor management, and verified on-demand household services.',
    size: 'md:col-span-1',
  },
  {
    icon: Zap,
    iconBg: 'bg-rose-50 dark:bg-rose-950/60',
    iconColor: 'text-rose-600 dark:text-rose-400',
    hoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700',
    title: 'Real-Time Data Sync',
    desc: 'Every action — gate entry, complaint, booking — is reflected instantly across all stakeholders.',
    size: 'md:col-span-1',
  },
];

const principles = [
  {
    num: '01',
    title: 'Simplicity',
    desc: 'Zero unnecessary overhead or complex training required.',
    color: 'text-primary-600 dark:text-primary-400',
    bg: 'bg-primary-50 dark:bg-primary-950/40',
  },
  {
    num: '02',
    title: 'Role Clarity',
    desc: 'Role-tailored dashboards preventing information overload.',
    color: 'text-indigo-600 dark:text-indigo-400',
    bg: 'bg-indigo-50 dark:bg-indigo-950/40',
  },
  {
    num: '03',
    title: 'Real-Time Sync',
    desc: 'Real-time data synchronization across gate and residents.',
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
  },
  {
    num: '04',
    title: 'Privacy-First',
    desc: 'Complete privacy-first community records architecture.',
    color: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-950/40',
  },
];

const ecosystem = [
  { icon: Home, label: 'Residents', color: 'text-primary-600 dark:text-primary-400', bg: 'bg-primary-50 dark:bg-primary-950/50' },
  { icon: Building2, label: 'Society Mgmt', color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/50' },
  { icon: ShieldCheck, label: 'Security', color: 'text-green-600 dark:text-green-400', bg: 'bg-green-50 dark:bg-green-950/50' },
  { icon: Wrench, label: 'Home Services', color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/50' },
];

export default function AboutPage() {
  const [activePrinciple, setActivePrinciple] = useState<number | null>(null);

  return (
    <>
      <Navbar />
      <main className="pt-16 bg-white dark:bg-[#0b0f17] min-h-screen transition-colors">

        {/* ── Hero ─────────────────────────────────────────────────── */}
        <section className="py-16 sm:py-20 px-4 text-center border-b border-neutral-100 dark:border-neutral-800">
          <div className="max-w-3xl mx-auto">
            <p className="text-xs font-semibold text-primary-600 dark:text-primary-400 tracking-widest uppercase mb-3">
              About AavaasIQ
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-neutral-900 dark:text-neutral-50 leading-tight tracking-tight">
              Smarter Societies.{' '}
              <span className="text-primary-600 dark:text-primary-400">Better Living.</span>
            </h1>
            <p className="mt-4 text-base sm:text-lg text-neutral-500 dark:text-neutral-400 max-w-xl mx-auto leading-relaxed">
              Replacing paper registers, scattered messaging groups, and manual logbooks with a transparent, role-aware digital operating system.
            </p>
          </div>
        </section>

        {/* ── What is AavaasIQ — Split layout ────────────────────────── */}
        <section className="py-14 sm:py-16 px-4">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-10 items-start">

            {/* Left: Explanation */}
            <div className="space-y-4">
              <p className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 tracking-widest uppercase">
                What We Do
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                Built for real housing society dynamics
              </h2>
              <p className="text-neutral-600 dark:text-neutral-300 text-sm leading-relaxed">
                Modern residential societies face communication gaps between management committees, residents, gate security teams, and local service professionals. AavaasIQ was created to unite these four critical stakeholders into a synchronized ecosystem.
              </p>
              <p className="text-neutral-600 dark:text-neutral-300 text-sm leading-relaxed">
                Every feature is built around accountability: entries are logged with verified timestamps, complaints have assigned resolution workflows, and maintenance payments are tracked transparently.
              </p>
            </div>

            {/* Right: Ecosystem visual */}
            <div className="flex flex-col items-center gap-3">
              <p className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 tracking-widest uppercase mb-1 self-start">
                The Ecosystem
              </p>
              <div className="w-full max-w-sm">
                {/* Central hub */}
                <div className="flex flex-col items-center gap-3">
                  {/* Top node */}
                  {ecosystem.map((node, i) => {
                    const NodeIcon = node.icon;
                    return (
                      <div key={node.label} className="flex flex-col items-center w-full gap-1">
                        <div className={`group flex items-center gap-3 w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-700/60 bg-white dark:bg-[#131924] hover:border-neutral-300 dark:hover:border-neutral-600 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200`}>
                          <div className={`w-9 h-9 rounded-xl ${node.bg} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200`}>
                            <NodeIcon className={`w-4 h-4 ${node.color}`} strokeWidth={2} />
                          </div>
                          <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">{node.label}</span>
                          <ChevronRight className="w-4 h-4 text-neutral-400 dark:text-neutral-500 ml-auto" />
                        </div>
                        {i < ecosystem.length - 1 && (
                          <div className="w-px h-4 bg-neutral-200 dark:bg-neutral-700" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* AavaasIQ connecting label */}
                <div className="mt-4 flex items-center justify-center">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-600 text-white text-xs font-semibold shadow-sm">
                    <Zap className="w-3 h-3" />
                    Connected by AavaasIQ
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── What AavaasIQ Brings Together — Bento grid ────────────── */}
        <section className="py-12 sm:py-14 px-4 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-[#0c121e]/60">
          <div className="max-w-5xl mx-auto">
            <div className="mb-8">
              <p className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 tracking-widest uppercase mb-2">
                Platform Pillars
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                What AavaasIQ brings together
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {pillars.map((p) => {
                const Icon = p.icon;
                return (
                  <div
                    key={p.title}
                    className={`group p-5 rounded-2xl border border-neutral-200 dark:border-[#222b3d] bg-white dark:bg-[#131924] ${p.hoverBorder} hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 ${p.size}`}
                  >
                    <div className={`w-11 h-11 rounded-xl ${p.iconBg} ${p.iconColor} flex items-center justify-center mb-3.5 group-hover:scale-110 transition-transform duration-200`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm mb-1.5">{p.title}</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{p.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Our Principles — Interactive list ─────────────────────── */}
        <section className="py-12 sm:py-14 px-4 border-t border-neutral-100 dark:border-neutral-800">
          <div className="max-w-5xl mx-auto">
            <div className="mb-8">
              <p className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 tracking-widest uppercase mb-2">
                Our Principles
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                How we build
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {principles.map((p, i) => {
                const isActive = activePrinciple === i;
                return (
                  <button
                    key={p.title}
                    onClick={() => setActivePrinciple(isActive ? null : i)}
                    aria-expanded={isActive}
                    className={`group text-left flex items-start gap-4 p-4 rounded-xl border transition-all duration-200 cursor-pointer ${
                      isActive
                        ? `${p.bg} border-neutral-200 dark:border-neutral-700 shadow-sm`
                        : 'border-neutral-200 dark:border-[#222b3d] bg-white dark:bg-[#131924] hover:border-neutral-300 dark:hover:border-neutral-600 hover:-translate-y-0.5 hover:shadow-sm'
                    }`}
                  >
                    <span className={`text-2xl font-black ${p.color} opacity-30 group-hover:opacity-50 transition-opacity duration-200 select-none leading-none shrink-0`}>
                      {p.num}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-sm font-bold ${isActive ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-700 dark:text-neutral-300'} transition-colors duration-200`}>
                        {p.title}
                      </p>
                      <p className={`text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed mt-0.5 overflow-hidden transition-all duration-300 ${isActive ? 'max-h-20 opacity-100' : 'max-h-0 opacity-0'}`}>
                        {p.desc}
                      </p>
                      {!isActive && (
                        <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5 line-clamp-1">{p.desc}</p>
                      )}
                    </div>
                    <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${p.color} transition-all duration-200 ${isActive ? 'opacity-100 scale-110' : 'opacity-0 scale-90'}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Privacy note ──────────────────────────────────────────── */}
        <section className="py-10 px-4 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-[#0c121e]">
          <div className="max-w-3xl mx-auto">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-5 sm:p-6 rounded-2xl border border-primary-200/60 dark:border-primary-800/40 bg-primary-50/40 dark:bg-primary-950/20">
              <div className="w-11 h-11 rounded-xl bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm mb-0.5">
                  Privacy-first architecture
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-xl">
                  AavaasIQ operates on a strict role-based access model. Residents only see their own data. Admins see society-level data. No cross-society data exposure.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Prev / Next Navigation ─────────────────────────────────── */}
        <section className="py-10 sm:py-12 px-4 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-[#0b0f17]">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href="/services"
              className="group min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 dark:text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform duration-150" />
              <span>Previous: Home Services</span>
            </Link>
            <Link
              href="/contact"
              className="group min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-primary-600 dark:text-primary-400 hover:underline transition-colors"
            >
              <span>Next: Contact &amp; Demo</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
            </Link>
          </div>
        </section>

      </main>
      <Footer />
    </>
  );
}


