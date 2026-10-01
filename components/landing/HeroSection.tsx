'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronRight } from 'lucide-react';

// ── Carousel slides ─────────────────────────────────────────────────────────
// All sourced from /public. Visually verified:
//   Family.png          → Indian family walking in society courtyard
//   Security.png        → AavaasIQ guard at society gate
//   LandingHero.png     → Wide society scene with professionals + residents
//   FamilyGathering.png → Multi-generational family on society lawn
//   Electrical.png      → Electrician service provider at work
//   Plumber.png         → Plumber service provider at work
const SLIDES = [
  {
    src: '/Family.png',
    alt: 'A happy Indian family walking together in the lush courtyard of a modern residential society',
    label: 'Happy Family',
  },
  {
    src: '/Security.png',
    alt: 'An AavaasIQ security guard managing visitor entry at the gate of a residential society',
    label: 'Security & Safety',
  },
  {
    src: '/Electrical.png',
    alt: 'A trusted electrician service provider arriving at a resident\'s home in a modern society',
    label: 'Electrical Services',
  },
  {
    src: '/LandingHero.png',
    alt: 'A service professional and residents at the entrance of a modern residential society',
    label: 'Trusted Professionals',
  },
  {
    src: '/Plumber.png',
    alt: 'A skilled plumber service provider fixing plumbing for a resident in a modern housing society',
    label: 'Plumbing Services',
  },
  {
    src: '/FamilyGathering.png',
    alt: 'Happy residents of all ages enjoying community life on the green lawn of a residential society',
    label: 'Community Living',
  },
] as const;

const INTERVAL_MS = 4000;
const SLIDE_DURATION_MS = 600; // CSS transition duration

interface HeroSectionProps {
  dashboardHref?: string | null;
}

export default function HeroSection({ dashboardHref }: HeroSectionProps = {}) {
  const [current, setCurrent] = useState(0);
  // Lazy initializer: runs once on the client; defaults to false on SSR.
  const [prefersReducedMotion] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Restart auto-play (also called after manual navigation to avoid racing)
  const resetTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (prefersReducedMotion) return;
    timerRef.current = setInterval(() => {
      setCurrent((prev) => (prev + 1) % SLIDES.length);
    }, INTERVAL_MS);
  }, [prefersReducedMotion]);

  useEffect(() => {
    resetTimer();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [resetTimer]);

  const goNext = useCallback(() => {
    setCurrent((prev) => (prev + 1) % SLIDES.length);
    resetTimer();
  }, [resetTimer]);

  const goTo = useCallback(
    (index: number) => {
      setCurrent(index);
      resetTimer();
    },
    [resetTimer],
  );

  return (
    <section
      id="home"
      className="relative overflow-hidden transition-colors duration-300"
    >
      {/* ── Light-mode green gradient ─────────────────────────────── */}
      <div
        className="absolute inset-0 dark:hidden"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 28%, #f3fef6 58%, #ffffff 100%)',
        }}
      />

      {/* ── Dark-mode green gradient ──────────────────────────────── */}
      <div
        className="absolute inset-0 hidden dark:block"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(135deg, #071a0e 0%, #0b2010 25%, #0b1710 55%, #0b0f17 100%)',
        }}
      />

      {/* ── Radial green accent (desktop right side) ──────────────── */}
      <div
        className="absolute inset-y-0 right-0 w-1/2 pointer-events-none hidden lg:block"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse at 80% 50%, rgba(22,163,74,0.09) 0%, transparent 65%)',
        }}
      />

      {/* ── Content ──────────────────────────────────────────────── */}
      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-6 xl:gap-10 items-center py-8 sm:py-10 lg:py-12">

          {/* ── Text column ──────────────────────────────────────── */}
          <div className="flex flex-col gap-3 lg:gap-4">

            {/* Badge */}
            <div className="inline-flex items-center self-start gap-2 bg-white/80 dark:bg-green-950/60 border border-green-200 dark:border-green-800/60 text-green-700 dark:text-green-300 text-xs font-semibold px-3.5 py-1.5 rounded-full shadow-sm backdrop-blur-sm tracking-wide">
              Introducing AavaasIQ
            </div>

            {/* Heading */}
            <h1 className="text-[2.55rem] leading-[1.12] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.1] font-bold text-neutral-900 dark:text-white tracking-tight transition-colors duration-300">
              Smarter Societies.{' '}
              <br className="hidden sm:block" />
              <span className="text-primary-600 dark:text-primary-400">
                Better Living.
              </span>
            </h1>

            {/* Description */}
            <p className="text-base lg:text-[1.05rem] text-neutral-700 dark:text-neutral-300 leading-relaxed max-w-[490px] transition-colors duration-300">
              AavaasIQ brings residents, society management, security teams and
              trusted home-service professionals together on one intelligent
              platform.
            </p>

            {/* CTA buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href={dashboardHref || '/signup'}
                className="inline-flex items-center justify-center bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white font-semibold px-6 py-3.5 lg:py-3 rounded-lg text-sm shadow-md hover:shadow-lg w-full sm:w-auto transition-all duration-200 active:scale-[0.98]"
              >
                {dashboardHref ? 'Go to Dashboard' : 'Get Started Free'}
              </Link>

            </div>

            {/* Trust line */}
            <p className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400 transition-colors duration-300">
              <span className="inline-flex w-4 h-4 rounded-full bg-green-100 dark:bg-green-950 text-green-600 dark:text-green-400 items-center justify-center text-[10px] font-bold shrink-0">
                ✓
              </span>
              Built for modern housing societies &amp; gated communities
            </p>
          </div>

          {/* ── Carousel column ──────────────────────────────────── */}
          <div className="flex items-center justify-center lg:justify-end">
            <div className="relative w-full max-w-[600px]">

              {/* Soft green glow behind the card */}
              <div
                className="absolute -inset-6 -z-10 rounded-3xl opacity-20 blur-3xl pointer-events-none"
                aria-hidden="true"
                style={{
                  background:
                    'radial-gradient(ellipse at 60% 50%, #16a34a 0%, transparent 68%)',
                }}
              />

              {/* ── Card ───────────────────────────────────────── */}
              <div className="relative rounded-2xl overflow-hidden border border-green-200/60 dark:border-green-900/40 shadow-2xl bg-white dark:bg-neutral-900">

                {/* Minimal browser-chrome bar — traffic-light dots only, no URL text */}
                <div className="flex items-center gap-1.5 px-4 py-2.5 bg-green-50/80 dark:bg-neutral-800/80 border-b border-green-100 dark:border-neutral-700/60">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-400/90" />
                </div>

                {/* ── Slide track — horizontal slide-left animation ─── */}
                {/*
                  Strategy: render all slides in a flex row (each 100% wide).
                  Translate the entire track left by `current * 100%` so the
                  active slide is always visible. CSS transition handles the smooth motion.
                  overflow-hidden on the viewport clip prevents other slides showing.
                */}
                <div
                  className="relative w-full overflow-hidden bg-green-50 dark:bg-neutral-800"
                  style={{ aspectRatio: '4 / 3' }}
                  role="region"
                  aria-label="AavaasIQ community preview"
                  aria-live="polite"
                >
                  {/* Slide track */}
                  <div
                    className="flex h-full w-full"
                    style={{
                      transform: `translateX(-${current * 100}%)`,
                      transition: prefersReducedMotion
                        ? 'none'
                        : `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`,
                      willChange: 'transform',
                    }}
                  >
                    {SLIDES.map((slide, i) => (
                      <div
                        key={slide.src}
                        className="relative shrink-0 w-full h-full"
                        aria-hidden={i !== current}
                      >
                        <Image
                          src={slide.src}
                          alt={slide.alt}
                          fill
                          sizes="(max-width: 768px) 95vw, (max-width: 1280px) 50vw, 600px"
                          className="object-cover object-center"
                          priority={i === 0}
                        />
                      </div>
                    ))}
                  </div>

                  {/* ── Right-edge next arrow ──────────────────────── */}
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={goNext}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-9 h-9 rounded-full bg-white/88 dark:bg-neutral-900/88 shadow-lg border border-white/40 dark:border-neutral-600 hover:bg-white dark:hover:bg-neutral-800 hover:scale-105 active:scale-95 transition-all duration-150 backdrop-blur-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1 cursor-pointer"
                  >
                    <ChevronRight
                      className="w-4 h-4 text-primary-600 dark:text-primary-400 ml-px"
                      strokeWidth={2.5}
                    />
                  </button>

                  {/* ── Dot indicators ─────────────────────────────── */}
                  <div
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5"
                    role="tablist"
                    aria-label="Slide indicators"
                  >
                    {SLIDES.map((slide, i) => (
                      <button
                        key={i}
                        type="button"
                        role="tab"
                        aria-label={`Go to slide ${i + 1}: ${slide.label}`}
                        aria-selected={i === current}
                        onClick={() => goTo(i)}
                        className={`rounded-full transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer ${
                          i === current
                            ? 'w-5 h-1.5 bg-white shadow-sm'
                            : 'w-1.5 h-1.5 bg-white/55 hover:bg-white/80'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
