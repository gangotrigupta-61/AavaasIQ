/**
 * AavaasIQ Mobile — Login Screen
 *
 * Visually & architecturally aligned with the existing AavaasIQ web login screen.
 *
 * Features:
 *  - Step 1: Interactive Role Selection (Resident, Admin, Security, Provider)
 *  - Role Context & Portal Destination Preview Banner
 *  - Quick Demo One-Click Selectors (Rahul Sharma, Secretary Office, Main Gate Team, Ramesh Kumar)
 *  - Step 2: Credentials Form (Email/Mobile + Password with toggle)
 *  - Deterministic authentication via Supabase with ZERO render-time redirect loops
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { ROLE_HOME_ROUTE } from '@/constants/roles';
import { Colors } from '@/constants/colors';
import { BrandLogo } from '@/components/ui/BrandLogo';
import type { UserRole } from '@/lib/supabase/types';

interface RoleConfig {
  value: UserRole;
  title: string;
  subtitle: string;
  badge: string;
  icon: keyof typeof Ionicons.glyphMap;
  demoEmail: string;
  demoPassword: string;
  demoName: string;
  portalName: string;
  description: string;
}

const ROLES: RoleConfig[] = [
  {
    value: 'resident',
    title: 'Resident',
    subtitle: 'Flat Owner / Tenant',
    badge: 'Flat A-204',
    icon: 'home-outline',
    demoEmail: 'rahul.sharma@email.com',
    demoPassword: 'residentPass123',
    demoName: 'Rahul Sharma',
    portalName: 'Resident Portal',
    description: 'Track visitor arrivals, pay maintenance bills, raise complaints & RSVP to events.',
  },
  {
    value: 'admin',
    title: 'Society Admin',
    subtitle: 'Committee Member',
    badge: 'RWA Office',
    icon: 'shield-checkmark-outline',
    demoEmail: 'admin@greenvalley.in',
    demoPassword: 'adminPass123',
    demoName: 'Secretary Office',
    portalName: 'Admin Operations',
    description: 'Oversee resident directories, track society finances, publish notices & manage vendors.',
  },
  {
    value: 'security',
    title: 'Security Guard',
    subtitle: 'Gate & Patrol Desk',
    badge: 'Main Gate 1',
    icon: 'shield-outline',
    demoEmail: 'gate1@greenvalley.in',
    demoPassword: 'guardPass123',
    demoName: 'Main Gate Team',
    portalName: 'Security Console',
    description: 'Log guest vehicles, verify deliveries, scan visitor passes & trigger emergency alerts.',
  },
  {
    value: 'provider',
    title: 'Service Partner',
    subtitle: 'Verified Technician',
    badge: 'Plumbing & Repairs',
    icon: 'build-outline',
    demoEmail: 'ramesh.kumar@email.com',
    demoPassword: 'proPass123',
    demoName: 'Ramesh Kumar',
    portalName: 'Provider Desk',
    description: 'Accept resident service orders, manage scheduled visits & review weekly earnings.',
  },
];

export default function LoginScreen() {
  const { signIn, loading, session, profile } = useAuth();
  const { theme, colors, resolvedScheme, setColorScheme } = useTheme();
  const router = useRouter();

  const [selectedRole, setSelectedRole] = useState<UserRole>('resident');
  const [identifier, setIdentifier] = useState('rahul.sharma@email.com');
  const [password, setPassword] = useState('residentPass123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const activeRoleConfig = ROLES.find((r) => r.value === selectedRole) || ROLES[0];

  // ── Safe redirect if ALREADY authenticated ──────────────────────────────────
  // Performed ONLY in useEffect after state is known — NEVER during component render.
  useEffect(() => {
    if (!loading && session && profile) {
      const target = ROLE_HOME_ROUTE[profile.role];
      if (target) {
        router.replace(target as Parameters<typeof router.replace>[0]);
      }
    }
  }, [loading, session, profile, router]);

  function handleSelectRole(role: UserRole) {
    setSelectedRole(role);
    setError(null);
    const config = ROLES.find((r) => r.value === role);
    if (config) {
      setIdentifier(config.demoEmail);
      setPassword(config.demoPassword);
    }
  }

  function handleQuickDemoFill(role: UserRole) {
    handleSelectRole(role);
  }

  async function handleLogin() {
    const trimmedId = identifier.trim().toLowerCase();
    if (!trimmedId || !password.trim()) {
      setError('Please enter both email/mobile and password.');
      return;
    }

    if (trimmedId.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedId)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError(null);
    setSigningIn(true);

    const { error: signInError, role: resolvedRole } = await signIn(trimmedId, password);

    setSigningIn(false);

    if (signInError) {
      setError(signInError);
      return;
    }

    // Direct, deterministic navigation upon success
    if (resolvedRole && ROLE_HOME_ROUTE[resolvedRole]) {
      router.replace(ROLE_HOME_ROUTE[resolvedRole] as Parameters<typeof router.replace>[0]);
    } else {
      router.replace('/');
    }
  }

  const isDark = resolvedScheme === 'dark';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: isDark ? theme.bg : '#ffffff' }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={isDark ? theme.bg : '#ffffff'} />

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Top Header Row ────────────────────────────────────────────── */}
          <View style={styles.topBar}>
            <Pressable
              style={({ pressed }) => [styles.backBtn, pressed && styles.btnPressed]}
              onPress={() => router.replace('/')}
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={16} color={isDark ? colors.textSecondary : '#475569'} />
              <Text style={[styles.backBtnText, { color: isDark ? colors.textSecondary : '#475569' }]}>Back to Home</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <BrandLogo size="sm" />
              <Pressable
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isDark ? colors.surfaceElevated : '#f1f5f9',
                  borderWidth: 1,
                  borderColor: isDark ? colors.border : '#cbd5e1',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => setColorScheme(resolvedScheme === 'dark' ? 'light' : 'dark')}
                hitSlop={6}
                accessibilityLabel="Toggle light and dark theme"
              >
                <Ionicons
                  name={isDark ? 'sunny-outline' : 'moon-outline'}
                  size={16}
                  color={isDark ? colors.textPrimary : '#0f172a'}
                />
              </Pressable>
            </View>
          </View>

          {/* ── Title & Intro ─────────────────────────────────────────────── */}
          <View style={styles.headerBlock}>
            <Text style={[styles.pageTitle, { color: isDark ? colors.textPrimary : '#0f172a' }]}>
              Sign In to Your Workspace
            </Text>
            <Text style={[styles.pageSubtitle, { color: isDark ? colors.textSecondary : '#475569' }]}>
              Select your role below to access your customized dashboard.
            </Text>
          </View>

          {/* ── Step 1: Choose Your Role (2x2 Grid) ───────────────────────── */}
          <View style={styles.stepBlock}>
            <Text style={[styles.stepLabel, { color: isDark ? '#9ca3af' : '#475569' }]}>
              STEP 1: CHOOSE YOUR ROLE
            </Text>

            <View style={styles.rolesGrid}>
              {ROLES.map((role) => {
                const isSelected = selectedRole === role.value;
                return (
                  <Pressable
                    key={role.value}
                    style={({ pressed }) => [
                      styles.roleCard,
                      {
                        backgroundColor: isSelected
                          ? (isDark ? '#052313' : '#f0fdf4')
                          : (isDark ? theme.surface : '#ffffff'),
                        borderColor: isSelected
                          ? colors.primary
                          : (isDark ? theme.borderLight : '#e2e8f0'),
                        borderWidth: isSelected ? 1.5 : 1,
                      },
                      pressed && styles.cardPressed,
                    ]}
                    onPress={() => handleSelectRole(role.value)}
                  >
                    {/* Active Check Badge */}
                    {isSelected && (
                      <View style={[styles.activeCheckBadge, { backgroundColor: colors.primary }]}>
                        <Ionicons name="checkmark" size={10} color="#ffffff" />
                      </View>
                    )}

                    <View
                      style={[
                        styles.roleIconBox,
                        {
                          backgroundColor: isSelected
                            ? (isDark ? '#073a1e' : '#dcfce7')
                            : (isDark ? colors.surfaceElevated : '#f1f5f9'),
                        },
                      ]}
                    >
                      <Ionicons
                        name={role.icon}
                        size={18}
                        color={
                          isSelected
                            ? (isDark ? colors.primaryLight : colors.primary)
                            : (isDark ? colors.textSecondary : '#64748b')
                        }
                      />
                    </View>

                    <Text
                      style={[
                        styles.roleCardTitle,
                        {
                          color: isSelected
                            ? (isDark ? '#f9fafb' : '#0f172a')
                            : (isDark ? colors.textPrimary : '#0f172a'),
                        },
                      ]}
                    >
                      {role.title}
                    </Text>
                    <Text
                      style={[
                        styles.roleCardSubtitle,
                        {
                          color: isSelected
                            ? (isDark ? '#86efac' : '#15803d')
                            : (isDark ? colors.textMuted : '#64748b'),
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {role.subtitle}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* ── Role Context & Destination Preview Banner ─────────────────── */}
          <View
            style={[
              styles.previewBanner,
              {
                backgroundColor: isDark ? '#052e16' : '#f0fdf4',
                borderColor: isDark ? '#14532d' : '#bbf7d0',
              },
            ]}
          >
            <View
              style={[
                styles.previewIconBox,
                { backgroundColor: isDark ? '#073a1e' : '#dcfce7' },
              ]}
            >
              <Ionicons
                name={activeRoleConfig.icon}
                size={18}
                color={isDark ? colors.primaryLight : colors.primary}
              />
            </View>
            <View style={styles.previewContent}>
              <View style={styles.previewHeaderRow}>
                <View style={styles.previewTitleGroup}>
                  <Text
                    style={[
                      styles.previewTitle,
                      { color: isDark ? '#86efac' : '#15803d' },
                    ]}
                  >
                    Selected: {activeRoleConfig.title}
                  </Text>
                  <View
                    style={[
                      styles.previewBadge,
                      {
                        backgroundColor: isDark ? '#14532d' : '#dcfce7',
                        borderColor: isDark ? '#166534' : '#86efac',
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.previewBadgeText,
                        { color: isDark ? '#bbf7d0' : '#166534' },
                      ]}
                    >
                      {activeRoleConfig.badge}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.previewArrow,
                    { color: isDark ? colors.primaryLight : colors.primary },
                  ]}
                >
                  → {activeRoleConfig.portalName}
                </Text>
              </View>
              <Text
                style={[
                  styles.previewDesc,
                  { color: isDark ? '#bbf7d0' : '#166534' },
                ]}
              >
                {activeRoleConfig.description}
              </Text>
            </View>
          </View>

          {/* ── Quick Demo One-Click Selectors ────────────────────────────── */}
          <View
            style={[
              styles.quickDemoCard,
              {
                backgroundColor: isDark ? theme.surface : '#ffffff',
                borderColor: isDark ? theme.borderLight : '#e2e8f0',
              },
            ]}
          >
            <View style={styles.quickDemoHeader}>
              <View style={styles.quickDemoTitleRow}>
                <Ionicons
                  name="sparkles"
                  size={13}
                  color={isDark ? colors.primaryLight : colors.primary}
                />
                <Text
                  style={[
                    styles.quickDemoTitle,
                    { color: isDark ? colors.textPrimary : '#0f172a' },
                  ]}
                >
                  Quick Demo Fill:
                </Text>
              </View>
              <Text
                style={[
                  styles.quickDemoSubtitle,
                  { color: isDark ? colors.textMuted : '#64748b' },
                ]}
              >
                Click to autofill credentials
              </Text>
            </View>

            <View style={styles.quickDemoButtonsRow}>
              {ROLES.map((r) => {
                const isSelected = selectedRole === r.value;
                return (
                  <Pressable
                    key={r.value}
                    style={({ pressed }) => [
                      styles.demoPillBtn,
                      {
                        backgroundColor: isSelected
                          ? colors.primary
                          : (isDark ? colors.surfaceElevated : '#f8fafc'),
                        borderColor: isSelected
                          ? colors.primary
                          : (isDark ? colors.border : '#cbd5e1'),
                      },
                      pressed && styles.btnPressed,
                    ]}
                    onPress={() => handleQuickDemoFill(r.value)}
                  >
                    <Text
                      style={[
                        styles.demoPillText,
                        {
                          color: isSelected
                            ? '#ffffff'
                            : (isDark ? colors.textSecondary : '#334155'),
                          fontWeight: isSelected ? '700' : '500',
                        },
                      ]}
                    >
                      {r.demoName} ({r.title})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* ── Step 2: Sign In Credentials ───────────────────────────────── */}
          <View
            style={[
              styles.formCard,
              {
                backgroundColor: isDark ? theme.surface : '#ffffff',
                borderColor: isDark ? theme.borderLight : '#e2e8f0',
              },
            ]}
          >
            <View style={styles.formHeaderRow}>
              <Text style={[styles.stepLabel, { color: isDark ? '#9ca3af' : '#475569' }]}>
                STEP 2: SIGN IN CREDENTIALS
              </Text>
              <View
                style={[
                  styles.readyBadge,
                  {
                    backgroundColor: isDark ? '#052e16' : '#f0fdf4',
                    borderColor: isDark ? '#14532d' : '#bbf7d0',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.readyBadgeText,
                    { color: isDark ? colors.primaryLight : '#15803d' },
                  ]}
                >
                  Ready to test
                </Text>
              </View>
            </View>

            {/* Email / Mobile */}
            <View style={styles.fieldGroup}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: isDark ? colors.textSecondary : '#334155' },
                ]}
              >
                Mobile Number or Email
              </Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="mail-outline"
                  size={16}
                  color={isDark ? colors.textMuted : '#64748b'}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? '#1f2937' : '#f8fafc',
                      borderColor: isDark ? '#374151' : '#cbd5e1',
                      color: isDark ? '#f9fafb' : '#0f172a',
                    },
                  ]}
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="e.g. user@example.com"
                  placeholderTextColor={isDark ? '#6b7280' : '#94a3b8'}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  returnKeyType="next"
                  editable={!signingIn}
                />
              </View>
            </View>

            {/* Password */}
            <View style={styles.fieldGroup}>
              <View style={styles.passwordLabelRow}>
                <Text
                  style={[
                    styles.fieldLabel,
                    { color: isDark ? colors.textSecondary : '#334155' },
                  ]}
                >
                  Password
                </Text>
              </View>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="lock-closed-outline"
                  size={16}
                  color={isDark ? colors.textMuted : '#64748b'}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? '#1f2937' : '#f8fafc',
                      borderColor: isDark ? '#374151' : '#cbd5e1',
                      color: isDark ? '#f9fafb' : '#0f172a',
                      paddingRight: 40,
                    },
                  ]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  placeholderTextColor={isDark ? '#6b7280' : '#94a3b8'}
                  secureTextEntry={!showPassword}
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                  editable={!signingIn}
                />
                <Pressable
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={isDark ? colors.textMuted : '#64748b'}
                  />
                </Pressable>
              </View>
            </View>

            {/* Error Message */}
            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Submit Button */}
            <Pressable
              style={({ pressed }) => [
                styles.submitBtn,
                signingIn && styles.submitBtnDisabled,
                pressed && styles.btnPressed,
              ]}
              onPress={handleLogin}
              disabled={signingIn}
            >
              {signingIn ? (
                <View style={styles.btnLoadingRow}>
                  <ActivityIndicator size="small" color={Colors.textOnPrimary} />
                  <Text style={styles.submitBtnText}>Entering {activeRoleConfig.portalName}…</Text>
                </View>
              ) : (
                <View style={styles.btnContentRow}>
                  <Text style={styles.submitBtnText}>Sign In to {activeRoleConfig.portalName}</Text>
                  <Ionicons name="arrow-forward" size={16} color={Colors.textOnPrimary} />
                </View>
              )}
            </Pressable>
          </View>

          {/* ── Footer ────────────────────────────────────────────────────── */}
          <View style={styles.footer}>
            <Text style={[styles.footerPrompt, { color: isDark ? colors.textSecondary : '#475569' }]}>
              Don&apos;t have an account?{' '}
            </Text>
            <Pressable onPress={() => router.push('/signup')}>
              <Text style={[styles.footerLink, { color: isDark ? colors.primaryLight : '#15803d' }]}>
                Create a new society account
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },

  // Top Bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  backBtnText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },

  // Header Block
  headerBlock: {
    marginBottom: 20,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  pageSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },

  // Step Block & Roles Grid
  stepBlock: {
    marginBottom: 14,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  rolesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  roleCard: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 12,
    position: 'relative',
  },
  roleCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#052313',
    borderWidth: 1.5,
  },
  activeCheckBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  roleIconBoxSelected: {
    backgroundColor: '#073a1e',
  },
  roleCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  roleCardSubtitle: {
    fontSize: 11,
    color: Colors.textMuted,
  },

  // Role Context Preview Banner
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#052e16',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#14532d',
    padding: 12,
    gap: 10,
    marginBottom: 14,
  },
  previewIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#073a1e',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  previewContent: {
    flex: 1,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    flexWrap: 'wrap',
    gap: 4,
  },
  previewTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#86efac',
  },
  previewBadge: {
    backgroundColor: '#14532d',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  previewBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#bbf7d0',
  },
  previewArrow: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primaryLight,
  },
  previewDesc: {
    fontSize: 11,
    color: '#bbf7d0',
    lineHeight: 16,
  },

  // Quick Demo Selectors
  quickDemoCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 12,
    marginBottom: 16,
  },
  quickDemoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  quickDemoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  quickDemoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  quickDemoSubtitle: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  quickDemoButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  demoPillBtn: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  demoPillBtnSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  demoPillText: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  demoPillTextSelected: {
    color: Colors.textOnPrimary,
    fontWeight: '700',
  },

  // Credentials Form Card
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 16,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  readyBadge: {
    backgroundColor: '#052e16',
    borderWidth: 1,
    borderColor: '#14532d',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  readyBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.primaryLight,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  passwordLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: 12,
    zIndex: 1,
  },
  textInput: {
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 10,
    paddingLeft: 38,
    paddingRight: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.inputText,
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    padding: 4,
  },

  // Error
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.errorBg,
    borderWidth: 1,
    borderColor: Colors.error,
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 12,
    color: Colors.error,
    flex: 1,
    lineHeight: 16,
  },

  // Submit Button
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textOnPrimary,
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerPrompt: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  footerLink: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryLight,
  },

  btnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  cardPressed: {
    opacity: 0.9,
  },
});
