/**
 * AavaasIQ Mobile — Landing View (Optimized)
 *
 * Mobile-optimized landing page — significantly shorter than the previous version.
 *
 * STRUCTURE (8 logical blocks):
 *   1. Navbar  — Logo + Sign In + Get Started (top bar)
 *   2. Hero    — Badge, H1, desc, CTA, trust line, image carousel
 *   3. Stakes  — "One platform. Every stakeholder." (4 role pills + compact detail)
 *   4. Features— Compact 2-col grid of 6 core capabilities (reduced from 8)
 *   5. Services— Home Services category pills + active card
 *   6. AI      — Compact 2-paragraph + 3 key intelligence points (reduced from 6)
 *   7. CTA     — Final "Get Started Free" full-width CTA
 *   8. BottomNav — Fixed mobile bottom nav (replaces desktop footer)
 *
 * REMOVED:
 *   - Full desktop-style footer (logo, 3-col link groups, copyright bar)
 *   - Large "About AavaasIQ" section (content covered by Hero + Features)
 *   - Per-role detailed feature panels inside Stakeholder section
 *   - 3 "about" cards (Gate Security, Community, Maintenance — duplicated by Features)
 *   - AI section: trimmed from 6 items to 3 most important
 *
 * THEME:
 *   All colors use ThemeColors from ThemeContext. No hard-coded dark values.
 *   Light mode: matches web AavaasIQ light-mode design.
 *   Dark mode:  preserves existing AavaasIQ dark aesthetic.
 *
 * NAVIGATION (Task 3):
 *   Bottom nav bar: Home | Features | Services | Sign In | Get Started
 *   Tapping a section-scroll item auto-scrolls the page.
 *   "Get Started" always leads to /signup.
 *   "Sign In" leads to /login.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Image,
  Dimensions,
  Platform,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme/ThemeContext';

const { width: W } = Dimensions.get('window');

// ─── Images ───────────────────────────────────────────────────────────────────
const IMAGES = {
  Logo:           require('@/assets/images/Logo.png'),
  Family:         require('@/assets/images/Family.png'),
  Security:       require('@/assets/images/Security.png'),
  Electrical:     require('@/assets/images/Electrical.png'),
  LandingHero:    require('@/assets/images/LandingHero.png'),
  Plumber:        require('@/assets/images/Plumber.png'),
  FamilyGathering:require('@/assets/images/FamilyGathering.png'),
};

// ─── Hero Carousel ────────────────────────────────────────────────────────────
const SLIDES = [
  { image: IMAGES.Family,         label: 'Happy Family' },
  { image: IMAGES.Security,       label: 'Security & Safety' },
  { image: IMAGES.Electrical,     label: 'Electrical Services' },
  { image: IMAGES.LandingHero,    label: 'Trusted Professionals' },
  { image: IMAGES.Plumber,        label: 'Plumbing Services' },
  { image: IMAGES.FamilyGathering,label: 'Community Living' },
];

// ─── Stakeholders (compact — no expanded per-role feature grid) ───────────────
const ROLES = [
  { icon: 'home-outline'             as const, label: 'Resident',    desc: 'Raise requests, track visitors, pay dues' },
  { icon: 'business-outline'         as const, label: 'Management',  desc: 'Oversee operations, send notices, collect payments' },
  { icon: 'shield-checkmark-outline' as const, label: 'Security',    desc: 'Verify visitors, log entries, manage gates' },
  { icon: 'construct-outline'        as const, label: 'Service Pro',  desc: 'Accept bookings, update status, get paid' },
];

// ─── Core Features ────────────────────────────────────────────────────────────
const FEATURES = [
  { icon: 'people-outline'              as const, title: 'Visitor Management',   desc: 'Pre-approve guests. Real-time gate notifications.' },
  { icon: 'construct-outline'           as const, title: 'Maintenance',           desc: 'Raise tickets, track resolution, pay dues.' },
  { icon: 'chatbubble-ellipses-outline' as const, title: 'Complaints',            desc: 'Log issues, monitor status, close transparently.', accent: 'complaints' as const },
  { icon: 'cube-outline'                as const, title: 'Deliveries',             desc: 'Know when parcels arrive. Collect at your time.' },
  { icon: 'notifications-outline'       as const, title: 'Society Notices',       desc: 'Instant announcements from management to all.' },
  { icon: 'briefcase-outline'           as const, title: 'Home Services',         desc: 'Verified plumbers, electricians, cleaners on demand.' },
  { icon: 'alert-circle-outline'        as const, title: 'Security & Emergency', desc: 'Instant SOS alerts, emergency contacts & patrol logs.', accent: 'emergency' as const },
  { icon: 'calendar-outline'            as const, title: 'Events & RSVPs',        desc: 'Participate in community gatherings and celebrations.' },
];

// ─── Home Services ────────────────────────────────────────────────────────────
const SERVICE_CATEGORIES = ['Cleaning', 'Plumbing', 'Electrical', 'AC Service', 'Painting', 'Beauty'];
const SERVICE_CARDS: Record<string, { title: string; desc: string; price: string }> = {
  Cleaning:    { title: 'Verified Cleaning Professionals', desc: 'Deep cleaning, regular housekeeping, and post-renovation cleanup by background-verified partners.', price: '₹500 onwards' },
  Plumbing:    { title: 'Licensed Plumbing Experts',       desc: 'Tap repairs, pipe leaks, bathroom fittings, and drainage solutions — available on demand.',         price: '₹300 onwards' },
  Electrical:  { title: 'Certified Electricians',          desc: 'Wiring, switch-board repairs, fan installations, and electrical safety inspections.',               price: '₹250 onwards' },
  'AC Service':{ title: 'AC Service & Repair Technicians', desc: 'Gas refilling, filter cleaning, cooling issues, and annual maintenance contracts.',                 price: '₹600 onwards' },
  Painting:    { title: 'Professional Painting Services',  desc: 'Interior, exterior, and texture painting with prep, primer, and 2-coat finish.',                    price: '₹12/sq.ft.' },
  Beauty:      { title: 'At-Home Beauty & Wellness',       desc: 'Facial, waxing, threading, hair care, and spa services at your doorstep.',                         price: '₹400 onwards' },
};

// ─── AI — 3 key points (reduced from 6) ──────────────────────────────────────
const AI_POINTS = [
  { icon: 'sparkles-outline'         as const, title: 'Smart Complaint Routing',      desc: 'Auto-routes complaints to the right team — maintenance, security, or management.', accent: 'complaints' as const },
  { icon: 'shield-checkmark-outline' as const, title: 'Smart Visitor Verification', desc: 'Assists security staff with visitor patterns and pre-approval queues.' },
  { icon: 'bar-chart-outline'        as const, title: 'Society Performance Insights',  desc: 'Data-backed view of complaint resolution and maintenance collection.' },
];

// ─── Bottom Nav items ─────────────────────────────────────────────────────────
// "Features" and "Services" scroll to sections; others navigate.
type BottomNavAction = 'scroll-features' | 'scroll-services' | 'login' | 'signup' | 'scroll-top';
const BOTTOM_NAV = [
  { key: 'home'     as const, icon: 'home-outline'     as const, label: 'Home',     action: 'scroll-top'      as BottomNavAction },
  { key: 'features' as const, icon: 'grid-outline'     as const, label: 'Features', action: 'scroll-features'  as BottomNavAction },
  { key: 'services' as const, icon: 'briefcase-outline'as const, label: 'Services', action: 'scroll-services'  as BottomNavAction },
  { key: 'login'    as const, icon: 'log-in-outline'   as const, label: 'Sign In',  action: 'login'            as BottomNavAction },
  { key: 'signup'   as const, icon: 'person-add-outline'as const,label: 'Get Started',action: 'signup'         as BottomNavAction },
];

// ─── Main Component ───────────────────────────────────────────────────────────
export function LandingView() {
  const router = useRouter();
  const { theme, resolvedScheme, setColorScheme } = useTheme();
  const insets = useSafeAreaInsets();
  const isDark = resolvedScheme === 'dark';

  const [currentSlide, setCurrentSlide] = useState(0);
  const [prevSlide, setPrevSlide]       = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const [activeRole, setActiveRole]   = useState(0);
  const [activeCat, setActiveCat]     = useState('Cleaning');
  const [activeNav, setActiveNav]     = useState<'home'|'features'|'services'|'login'|'signup'>('home');

  const timerRef       = useRef<ReturnType<typeof setInterval> | null>(null);
  const scrollRef      = useRef<ScrollView>(null);
  const featuresYRef   = useRef<number>(0);
  const servicesYRef   = useRef<number>(0);

  // Smooth crossfade to slide
  const transitionToSlide = useCallback((nextIndex: number) => {
    setCurrentSlide((curr) => {
      if (nextIndex === curr) return curr;
      setPrevSlide(curr);
      fadeAnim.setValue(0);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }).start();
      return nextIndex;
    });
  }, [fadeAnim]);

  // Auto-advance carousel
  const resetTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCurrentSlide((curr) => {
        const next = (curr + 1) % SLIDES.length;
        setPrevSlide(curr);
        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }).start();
        return next;
      });
    }, 4000);
  }, [fadeAnim]);

  useEffect(() => {
    resetTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [resetTimer]);

  const goNextSlide = () => {
    transitionToSlide((currentSlide + 1) % SLIDES.length);
    resetTimer();
  };

  const handleGoLogin  = () => router.push('/phone-verify');
  const handleGoSignup = () => router.push('/signup');

  // Bottom nav handler
  const handleNavAction = (action: BottomNavAction, key: typeof activeNav) => {
    setActiveNav(key as any);
    switch (action) {
      case 'scroll-top':
        scrollRef.current?.scrollTo({ y: 0, animated: true });
        break;
      case 'scroll-features':
        scrollRef.current?.scrollTo({ y: featuresYRef.current, animated: true });
        break;
      case 'scroll-services':
        scrollRef.current?.scrollTo({ y: servicesYRef.current, animated: true });
        break;
      case 'login':
        handleGoLogin();
        break;
      case 'signup':
        handleGoSignup();
        break;
    }
  };

  const t = theme; // shorthand

  // ── Dynamic styles from theme ──────────────────────────────────────────────
  const ds = dynamicStyles(t, insets);

  const activeServiceCard = SERVICE_CARDS[activeCat];

  return (
    <SafeAreaView style={[ds.safeArea]} edges={['top']}>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />

      {/* ── Navbar ─────────────────────────────────────────────────── */}
      <View style={ds.navbar}>
        <View style={ds.logoWrapper}>
          <Image source={IMAGES.Logo} style={ds.logoImg} resizeMode="cover" />
        </View>
        <View style={{ flex: 1 }} />
        {/* Theme toggle in navbar for immediate light/dark switching */}
        <Pressable
          style={ds.themeToggleBtn}
          onPress={() => setColorScheme(resolvedScheme === 'dark' ? 'light' : 'dark')}
          accessibilityLabel="Toggle light and dark theme"
          hitSlop={8}
        >
          <Ionicons
            name={resolvedScheme === 'dark' ? 'sunny-outline' : 'moon-outline'}
            size={18}
            color={t.text}
          />
        </Pressable>
      </View>

      {/* ── Scrollable content ─────────────────────────────────────── */}
      <ScrollView
        ref={scrollRef}
        style={ds.scroll}
        contentContainerStyle={[ds.scrollContent, { paddingBottom: 80 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ═══════════════════════ HERO ════════════════════════════ */}
        <View style={ds.heroSection}>
          {/* Badge */}
          <View style={ds.heroBadge}>
            <Text style={ds.heroBadgeText}>Introducing AavaasIQ</Text>
          </View>

          {/* H1 */}
          <Text style={ds.heroH1}>
            Smarter Societies.{'\n'}
            <Text style={ds.heroH1Green}>Better Living.</Text>
          </Text>

          {/* Desc */}
          <Text style={ds.heroDesc}>
            AavaasIQ connects residents, society management, security teams and trusted home-service professionals on one intelligent platform.
          </Text>

          {/* CTA */}
          <Pressable
            style={({ pressed }) => [ds.heroCtaBtn, pressed && ds.pressed]}
            onPress={handleGoSignup}
          >
            <Text style={ds.heroCtaText}>Get Started Free</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" style={{ marginLeft: 6 }} />
          </Pressable>

          {/* Trust line */}
          <View style={ds.trustRow}>
            <View style={ds.trustCheck}><Text style={ds.trustMark}>✓</Text></View>
            <Text style={ds.trustText}>Built for modern housing societies & gated communities</Text>
          </View>

          {/* Carousel (Task 3: Smooth Crossfade Animation) */}
          <View style={ds.carouselCard}>
            <View style={ds.trafficBar}>
              <View style={[ds.trafficDot, { backgroundColor: '#f87171' }]} />
              <View style={[ds.trafficDot, { backgroundColor: '#fbbf24' }]} />
              <View style={[ds.trafficDot, { backgroundColor: '#4ade80' }]} />
            </View>
            <View style={ds.carouselImageWrapper}>
              {/* Underlying previous image ensures no blank frame */}
              <Image
                source={SLIDES[prevSlide].image}
                style={[ds.carouselImage, StyleSheet.absoluteFill]}
                resizeMode="cover"
              />
              {/* Incoming current image crossfades in */}
              <Animated.Image
                source={SLIDES[currentSlide].image}
                style={[
                  ds.carouselImage,
                  StyleSheet.absoluteFill,
                  { opacity: fadeAnim },
                ]}
                resizeMode="cover"
              />
              <Pressable style={ds.carouselArrow} onPress={goNextSlide} hitSlop={8} accessibilityLabel="Next slide">
                <Ionicons name="chevron-forward" size={18} color="#16a34a" />
              </Pressable>
              <View style={ds.dotRow}>
                {SLIDES.map((_, i) => (
                  <Pressable
                    key={i}
                    onPress={() => { transitionToSlide(i); resetTimer(); }}
                    style={[ds.dot, i === currentSlide && ds.dotActive]}
                    accessibilityLabel={`Slide ${i + 1}`}
                  />
                ))}
              </View>
              <View style={ds.carouselLabel}>
                <Text style={ds.carouselLabelText}>{SLIDES[currentSlide].label}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ═══════════════════════ STAKEHOLDERS ═══════════════════ */}
        <View style={[ds.section, ds.sectionAlt, ds.stakeholdersSection]}>
          <Text style={ds.sectionEyebrow}>One Platform</Text>
          <Text style={ds.sectionH2}>Every Stakeholder.</Text>
          <Text style={ds.sectionSub}>
            AavaasIQ connects everyone in your community — tap a role to see what they get.
          </Text>

          {/* Role pills */}
          <View style={ds.rolePillRow}>
            {ROLES.map((role, i) => {
              const isActive = activeRole === i;
              return (
                <Pressable
                  key={role.label}
                  style={[ds.rolePill, isActive && ds.rolePillActive]}
                  onPress={() => setActiveRole(i)}
                >
                  <Ionicons
                    name={role.icon}
                    size={13}
                    color={isActive ? '#fff' : t.textSub}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[ds.rolePillText, isActive && ds.rolePillTextActive]}>
                    {role.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Active role card (compact — just icon + title + one-liner) */}
          <View style={ds.roleCard}>
            <View style={ds.roleCardIconBox}>
              <Ionicons name={ROLES[activeRole].icon} size={22} color={t.primaryLight} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={ds.roleCardTitle}>{ROLES[activeRole].label} Portal</Text>
              <Text style={ds.roleCardDesc}>{ROLES[activeRole].desc}</Text>
            </View>
          </View>
        </View>

        {/* ═══════════════════════ FEATURES ════════════════════════ */}
        <View
          style={ds.section}
          onLayout={(e) => { featuresYRef.current = e.nativeEvent.layout.y; }}
        >
          <Text style={ds.sectionEyebrow}>Platform Features</Text>
          <Text style={ds.sectionH2}>Everything Your Society Needs</Text>
          <Text style={ds.sectionSub}>A complete digital solution for modern residential communities.</Text>

          {/* 2-column grid */}
          <View style={ds.featuresGrid}>
            {FEATURES.map((f) => {
              const isComplaint = f.accent === 'complaints';
              const isEmergency = f.accent === 'emergency';

              const iconBoxBg = isEmergency
                ? (isDark ? 'rgba(220, 38, 38, 0.15)' : '#fef2f2')
                : isComplaint
                ? (isDark ? 'rgba(217, 119, 6, 0.15)' : '#fffbeb')
                : t.primaryBg;

              const iconBoxBorder = isEmergency
                ? (isDark ? 'rgba(220, 38, 38, 0.35)' : '#fecaca')
                : isComplaint
                ? (isDark ? 'rgba(217, 119, 6, 0.35)' : '#fde68a')
                : t.primaryBorder;

              const iconColor = isEmergency
                ? (isDark ? '#f87171' : '#dc2626')
                : isComplaint
                ? (isDark ? '#fbbf24' : '#d97706')
                : t.primary;

              const cardBorder = isEmergency
                ? (isDark ? 'rgba(220, 38, 38, 0.3)' : '#fecaca')
                : isComplaint
                ? (isDark ? 'rgba(217, 119, 6, 0.3)' : '#fde68a')
                : t.border;

              return (
                <View key={f.title} style={[ds.featureCard, { borderColor: cardBorder }]}>
                  <View
                    style={[
                      ds.featureCardIcon,
                      {
                        backgroundColor: iconBoxBg,
                        borderColor: iconBoxBorder,
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Ionicons name={f.icon} size={18} color={iconColor} />
                  </View>
                  <Text style={ds.featureCardTitle}>{f.title}</Text>
                  <Text style={ds.featureCardDesc}>{f.desc}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* ═══════════════════════ HOME SERVICES ══════════════════ */}
        <View
          style={[ds.section, ds.sectionAlt]}
          onLayout={(e) => { servicesYRef.current = e.nativeEvent.layout.y; }}
        >
          <Text style={ds.sectionEyebrowGreen}>Home Services</Text>
          <Text style={ds.sectionH2}>Home Services Marketplace</Text>
          <Text style={ds.sectionSub}>
            Trusted, verified professionals for every home need — book directly through AavaasIQ after sign-up.
          </Text>

          {/* Category pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={ds.pillsScroll}
            contentContainerStyle={ds.pillsRow}
          >
            {SERVICE_CATEGORIES.map((cat) => {
              const isActive = activeCat === cat;
              return (
                <Pressable
                  key={cat}
                  style={[ds.categoryPill, isActive && ds.categoryPillActive]}
                  onPress={() => setActiveCat(cat)}
                >
                  <Text style={[ds.categoryPillText, isActive && ds.categoryPillTextActive]}>
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Service card */}
          <View style={ds.serviceCard}>
            <View style={ds.serviceCardCatRow}>
              <Ionicons name="checkmark-circle" size={14} color={t.primaryLight} />
              <Text style={ds.serviceCardCat}>{activeCat} · Verified Professionals</Text>
            </View>
            <Text style={ds.serviceCardTitle}>{activeServiceCard.title}</Text>
            <Text style={ds.serviceCardDesc}>{activeServiceCard.desc}</Text>
            <Text style={ds.serviceCardPrice}>
              Starting from <Text style={ds.serviceCardPriceHL}>{activeServiceCard.price}</Text>
            </Text>
            <Pressable
              style={({ pressed }) => [ds.serviceCardBtn, pressed && ds.pressed]}
              onPress={handleGoSignup}
            >
              <Text style={ds.serviceCardBtnText}>Sign Up to Book</Text>
              <Ionicons name="arrow-forward" size={14} color="#fff" style={{ marginLeft: 5 }} />
            </Pressable>
          </View>
        </View>

        {/* ═══════════════════════ AI / INTELLIGENCE ══════════════ */}
        <View style={ds.section}>
          <View style={ds.aiEyebrowRow}>
            <Ionicons name="sparkles" size={13} color={t.primaryLight} />
            <Text style={ds.aiEyebrow}>AavaasIQ Intelligence</Text>
          </View>
          <Text style={ds.sectionH2}>
            Not just software.{' '}
            <Text style={ds.heroH1Green}>An intelligent companion.</Text>
          </Text>
          <Text style={ds.sectionSub}>
            AavaasIQ works quietly in the background — learning patterns, surfacing insights, helping every stakeholder make better decisions.
          </Text>

          {/* 3 AI points */}
          {AI_POINTS.map((p) => {
            const isComplaint = p.accent === 'complaints';
            const iconBg = isComplaint
              ? (isDark ? 'rgba(217, 119, 6, 0.15)' : '#fffbeb')
              : t.primaryBg;
            const iconBorder = isComplaint
              ? (isDark ? 'rgba(217, 119, 6, 0.35)' : '#fde68a')
              : t.primaryBorder;
            const iconColor = isComplaint
              ? (isDark ? '#fbbf24' : '#d97706')
              : t.primary;

            return (
              <View key={p.title} style={ds.aiRow}>
                <View
                  style={[
                    ds.aiIconBox,
                    {
                      backgroundColor: iconBg,
                      borderColor: iconBorder,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Ionicons name={p.icon} size={15} color={iconColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={ds.aiRowTitle}>{p.title}</Text>
                  <Text style={ds.aiRowDesc}>{p.desc}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* ═══════════════════════ FINAL CTA ═══════════════════════ */}
        <View style={ds.ctaSection}>
          <Text style={ds.ctaH2}>Ready to transform your society?</Text>
          <Text style={ds.ctaSub}>
            Join the growing network of residential communities using AavaasIQ.
          </Text>
          <Pressable
            style={({ pressed }) => [ds.ctaBtn, pressed && ds.pressed]}
            onPress={handleGoSignup}
          >
            <Text style={ds.ctaBtnText}>Get Started Free</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" style={{ marginLeft: 6 }} />
          </Pressable>
          <Pressable onPress={handleGoLogin} style={{ marginTop: 12 }}>
            <Text style={ds.ctaSecondary}>Already have an account? Sign in →</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* ══════════════ MOBILE BOTTOM NAVIGATION ════════════════════
          Fixed, safe-area aware. Replaces desktop footer.
          5 items: Home | Features | Services | Sign In | Get Started
      ═══════════════════════════════════════════════════════════════ */}
      <View style={ds.bottomNav}>
        {BOTTOM_NAV.map((item) => {
          const isActive = activeNav === item.key;
          const isSignup = item.key === 'signup';
          return (
            <Pressable
              key={item.key}
              style={({ pressed }) => [
                ds.bottomNavItem,
                isSignup && ds.bottomNavSignup,
                pressed && ds.pressed,
              ]}
              onPress={() => handleNavAction(item.action, item.key as any)}
              accessibilityLabel={item.label}
            >
              <Ionicons
                name={item.icon}
                size={isSignup ? 18 : 22}
                color={
                  isSignup
                    ? '#fff'
                    : isActive
                    ? t.primary
                    : t.textSub
                }
              />
              <Text
                style={[
                  ds.bottomNavLabel,
                  isSignup && ds.bottomNavSignupLabel,
                  isActive && !isSignup && ds.bottomNavLabelActive,
                ]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

// ─── Dynamic Styles Factory ───────────────────────────────────────────────────
// Generates a StyleSheet from the current theme. Called once per theme change.
function dynamicStyles(t: ReturnType<typeof useTheme>['theme'], insets: ReturnType<typeof useSafeAreaInsets>) {
  return StyleSheet.create({
    safeArea:    { flex: 1, backgroundColor: t.bg },
    scroll:      { flex: 1 },
    scrollContent: { paddingBottom: 80 + insets.bottom },

    // ── Navbar ───────────────────────────────────────────────────
    navbar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: t.navBg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.navBorder,
    },
    logoWrapper: { width: 110, height: 28, overflow: 'hidden', borderRadius: 2 },
    logoImg:     { width: 110, height: 29 },
    themeToggleBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.surfaceAlt,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navLoginBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: t.navBtnBorder,
      marginRight: 6,
    },
    navLoginText: { fontSize: 12, fontWeight: '600', color: t.navText },
    navSignupBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7, backgroundColor: t.primary },
    navSignupText:{ fontSize: 12, fontWeight: '700', color: '#fff' },

    // ── Common section layout ─────────────────────────────────────
    section:      { paddingHorizontal: 20, paddingVertical: 28 },
    sectionAlt:   { backgroundColor: t.surfaceAlt },

    sectionEyebrow: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.5,
      textTransform: 'uppercase',
      color: t.textSub,
      marginBottom: 6,
    },
    sectionEyebrowGreen: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.5,
      textTransform: 'uppercase',
      color: t.primary,
      marginBottom: 6,
    },
    sectionH2: {
      fontSize: 24,
      fontWeight: '800',
      color: t.text,
      lineHeight: 30,
      letterSpacing: -0.4,
      marginBottom: 8,
    },
    sectionSub: {
      fontSize: 13,
      color: t.textSub,
      lineHeight: 20,
      marginBottom: 20,
    },

    // ── Hero ──────────────────────────────────────────────────────
    heroSection: {
      paddingHorizontal: 20,
      paddingTop: 24,
      paddingBottom: 24,
      backgroundColor: t.heroBg,
    },
    heroBadge: {
      alignSelf: 'flex-start',
      backgroundColor: t.primaryBg,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 20,
      marginBottom: 14,
    },
    heroBadgeText: { fontSize: 11, fontWeight: '700', color: t.primary },
    heroH1: {
      fontSize: 32,
      fontWeight: '800',
      color: t.text,
      lineHeight: 38,
      letterSpacing: -0.6,
      marginBottom: 12,
    },
    heroH1Green: { color: t.primary },
    heroDesc: { fontSize: 13, color: t.textSub, lineHeight: 20, marginBottom: 18 },
    heroCtaBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.primary,
      borderRadius: 10,
      paddingVertical: 13,
      paddingHorizontal: 20,
      marginBottom: 14,
      alignSelf: 'stretch',
      justifyContent: 'center',
      shadowColor: t.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 4,
    },
    heroCtaText: { fontSize: 14, fontWeight: '700', color: '#fff' },
    trustRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
    trustCheck: {
      width: 16, height: 16, borderRadius: 8,
      backgroundColor: t.primaryBg, borderWidth: 1, borderColor: t.primaryBorder,
      alignItems: 'center', justifyContent: 'center',
    },
    trustMark:  { fontSize: 10, fontWeight: '800', color: t.primary },
    trustText:  { fontSize: 12, color: t.textSub, flex: 1 },

    // Carousel
    carouselCard: {
      borderRadius: 14,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
    },
    trafficBar: { flexDirection: 'row', gap: 5, padding: 8 },
    trafficDot: { width: 9, height: 9, borderRadius: 5 },
    carouselImageWrapper: { position: 'relative', height: 200 },
    carouselImage: { width: '100%', height: '100%' },
    carouselArrow: {
      position: 'absolute', right: 10, top: '50%',
      width: 32, height: 32, borderRadius: 16,
      backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center',
    },
    dotRow: { position: 'absolute', bottom: 8, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
    dot:       { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
    dotActive: { width: 16, backgroundColor: '#16a34a' },
    carouselLabel: {
      position: 'absolute', bottom: 8, right: 10,
      backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 6,
      paddingHorizontal: 8, paddingVertical: 3,
    },
    carouselLabelText: { fontSize: 10, color: '#fff', fontWeight: '600' },

    // ── Stakeholder section & pills ───────────────────────────────
    stakeholdersSection: { paddingTop: 38 },
    rolePillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
    rolePill: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20,
      borderWidth: 1, borderColor: t.border, backgroundColor: t.surface,
    },
    rolePillActive: { backgroundColor: t.primary, borderColor: t.primary },
    rolePillText:   { fontSize: 12, fontWeight: '600', color: t.textSub },
    rolePillTextActive: { color: '#fff' },
    roleCard: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      backgroundColor: t.surface, borderRadius: 12, padding: 14,
      borderWidth: 1, borderColor: t.border,
    },
    roleCardIconBox: {
      width: 40, height: 40, borderRadius: 10,
      backgroundColor: t.primaryBg, alignItems: 'center', justifyContent: 'center',
    },
    roleCardTitle: { fontSize: 14, fontWeight: '700', color: t.text, marginBottom: 3 },
    roleCardDesc:  { fontSize: 12, color: t.textSub, lineHeight: 17 },

    // ── Features grid ─────────────────────────────────────────────
    featuresGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    featureCard: {
      width: (W - 40 - 10) / 2, // 2 columns with 20px side padding + 10px gap
      backgroundColor: t.surface,
      borderRadius: 12, padding: 14,
      borderWidth: 1, borderColor: t.border,
    },
    featureCardIcon: {
      width: 34, height: 34, borderRadius: 9,
      backgroundColor: t.primaryBg, alignItems: 'center', justifyContent: 'center',
      marginBottom: 10,
    },
    featureCardTitle: { fontSize: 13, fontWeight: '700', color: t.text, marginBottom: 4 },
    featureCardDesc:  { fontSize: 11, color: t.textSub, lineHeight: 16 },

    // ── Services ──────────────────────────────────────────────────
    pillsScroll:  { marginBottom: 14 },
    pillsRow:     { flexDirection: 'row', gap: 8, paddingRight: 20 },
    categoryPill: {
      paddingHorizontal: 12, paddingVertical: 7,
      borderRadius: 20, borderWidth: 1, borderColor: t.border,
      backgroundColor: t.surface,
    },
    categoryPillActive: { backgroundColor: t.primary, borderColor: t.primary },
    categoryPillText:   { fontSize: 12, color: t.textSub, fontWeight: '500' },
    categoryPillTextActive: { color: '#fff', fontWeight: '700' },

    serviceCard: {
      backgroundColor: t.surface, borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.border,
    },
    serviceCardCatRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 },
    serviceCardCat:    { fontSize: 11, color: t.textSub, fontWeight: '500' },
    serviceCardTitle:  { fontSize: 16, fontWeight: '800', color: t.text, marginBottom: 6 },
    serviceCardDesc:   { fontSize: 13, color: t.textSub, lineHeight: 19, marginBottom: 10 },
    serviceCardPrice:  { fontSize: 13, color: t.textSub, marginBottom: 14 },
    serviceCardPriceHL:{ color: t.primary, fontWeight: '700' },
    serviceCardBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      backgroundColor: t.primary, borderRadius: 9,
      paddingVertical: 11, paddingHorizontal: 16,
    },
    serviceCardBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

    // ── AI ────────────────────────────────────────────────────────
    aiEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
    aiEyebrow:    { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', color: t.primary },
    aiRow: {
      flexDirection: 'row', alignItems: 'flex-start', gap: 12,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.borderLight,
    },
    aiIconBox: {
      width: 30, height: 30, borderRadius: 8,
      backgroundColor: t.primaryBg, alignItems: 'center', justifyContent: 'center', marginTop: 2,
    },
    aiRowTitle: { fontSize: 13, fontWeight: '700', color: t.text, marginBottom: 3 },
    aiRowDesc:  { fontSize: 12, color: t.textSub, lineHeight: 17 },

    // ── Final CTA ─────────────────────────────────────────────────
    ctaSection: {
      paddingHorizontal: 20, paddingVertical: 32,
      alignItems: 'center',
      backgroundColor: t.heroBg,
    },
    ctaH2: {
      fontSize: 22, fontWeight: '800', color: t.text,
      textAlign: 'center', letterSpacing: -0.4, marginBottom: 10,
    },
    ctaSub: { fontSize: 13, color: t.textSub, textAlign: 'center', lineHeight: 19, marginBottom: 20 },
    ctaBtn: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: t.primary, borderRadius: 10,
      paddingVertical: 14, paddingHorizontal: 28,
      shadowColor: t.primary, shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25, shadowRadius: 8, elevation: 4,
    },
    ctaBtnText:    { fontSize: 15, fontWeight: '700', color: '#fff' },
    ctaSecondary:  { fontSize: 13, color: t.primary, fontWeight: '600' },

    // ── Bottom Navigation ─────────────────────────────────────────
    bottomNav: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      paddingBottom: insets.bottom || 8,
      flexDirection: 'row',
      backgroundColor: t.navBg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.navBorder,
      paddingTop: 6,
      paddingHorizontal: 4,
    },
    bottomNavItem: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 4,
      gap: 2,
    },
    bottomNavSignup: {
      backgroundColor: t.primary,
      borderRadius: 10,
      marginHorizontal: 4,
      paddingVertical: 6,
    },
    bottomNavLabel: { fontSize: 9, color: t.textSub, fontWeight: '500', textAlign: 'center' },
    bottomNavLabelActive: { color: t.primary, fontWeight: '700' },
    bottomNavSignupLabel: { color: '#fff', fontWeight: '700', fontSize: 9 },

    // ── Shared ────────────────────────────────────────────────────
    pressed: { opacity: 0.72 },
  });
}
