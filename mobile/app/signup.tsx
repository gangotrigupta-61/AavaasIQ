/**
 * AavaasIQ Mobile — Signup Screen
 *
 * Visually & functionally adapted from the existing AavaasIQ web signup flow.
 *
 * Features:
 *  - Step 1: Role Selection (Resident, Society Admin, Security, Service Pro)
 *  - Step 2: Personal & Authentication Details
 *  - Step 3: Role / Society Assignment
 *  - Seamless account creation via Supabase Auth + profile initialization
 */

import React, { useState } from 'react';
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
import { supabase } from '@/lib/supabase/client';
import { useTheme } from '@/lib/theme/ThemeContext';
import { Colors } from '@/constants/colors';
import { BrandLogo } from '@/components/ui/BrandLogo';
import type { UserRole } from '@/lib/supabase/types';

interface RoleOption {
  value: UserRole;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const ROLES: RoleOption[] = [
  {
    value: 'resident',
    title: 'Resident',
    subtitle: 'I live in a residential society',
    icon: 'home-outline',
  },
  {
    value: 'admin',
    title: 'Society Admin',
    subtitle: 'I manage a residential society',
    icon: 'business-outline',
  },
  {
    value: 'security',
    title: 'Security',
    subtitle: 'I handle gate & visitor desk',
    icon: 'shield-outline',
  },
  {
    value: 'provider',
    title: 'Service Pro',
    subtitle: 'I provide home services & repairs',
    icon: 'build-outline',
  },
];

export default function SignupScreen() {
  const router = useRouter();
  const { theme, colors, resolvedScheme, setColorScheme } = useTheme();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedRole, setSelectedRole] = useState<UserRole>('resident');

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Role details
  const [societyName, setSocietyName] = useState('Green Valley Residency');
  const [block, setBlock] = useState('A');
  const [flatNumber, setFlatNumber] = useState('204');
  const [serviceCategory, setServiceCategory] = useState('Plumbing');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleNextFromStep1 = () => {
    setError(null);
    setStep(2);
  };

  const handleNextFromStep2 = () => {
    setError(null);
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedMobile = mobile.trim();

    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setStep(3);
  };

  const handleFinalSubmit = async () => {
    setError(null);
    setSubmitting(true);

    try {
      const trimmedEmail = email.trim().toLowerCase();

      // 1. Sign up user via Supabase Auth
      const { data, error: authErr } = await supabase.auth.signUp({
        email: trimmedEmail,
        password: password,
        options: {
          data: {
            full_name: fullName.trim(),
            role: selectedRole,
            phone: mobile.trim() || null,
          },
        },
      });

      if (authErr) {
        setError(authErr.message);
        setSubmitting(false);
        return;
      }

      const userId = data.user?.id;
      if (userId) {
        // 2. Upsert profile into public.profiles table
        await supabase.from('profiles').upsert({
          id: userId,
          full_name: fullName.trim(),
          phone: mobile.trim() || null,
          role: selectedRole,
          updated_at: new Date().toISOString(),
        });
      }

      setSubmitting(false);
      setIsSuccess(true);
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message || 'Signup failed. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      <StatusBar barStyle={resolvedScheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} />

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
          {/* ── Top Bar ────────────────────────────────────────────── */}
          <View style={styles.topBar}>
            <Pressable
              style={({ pressed }) => [styles.backBtn, pressed && styles.btnPressed]}
              onPress={() => (step > 1 ? setStep((prev) => (prev - 1) as 1 | 2 | 3) : router.replace('/'))}
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={16} color={colors.textSecondary} />
              <Text style={styles.backBtnText}>{step > 1 ? 'Previous Step' : 'Back to Home'}</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <BrandLogo size="sm" />
              <Pressable
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceElevated,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => setColorScheme(resolvedScheme === 'dark' ? 'light' : 'dark')}
                hitSlop={6}
                accessibilityLabel="Toggle light and dark theme"
              >
                <Ionicons
                  name={resolvedScheme === 'dark' ? 'sunny-outline' : 'moon-outline'}
                  size={16}
                  color={colors.textPrimary}
                />
              </Pressable>
            </View>
          </View>

          {isSuccess ? (
            /* ── Success Confirmation Screen ────────────────────────────── */
            <View style={styles.successCard}>
              <View style={styles.successIconBox}>
                <Ionicons name="checkmark-circle" size={48} color={Colors.primaryLight} />
              </View>
              <Text style={styles.successTitle}>Account Created!</Text>
              <Text style={styles.successSubtitle}>
                Your {selectedRole} account has been registered on AavaasIQ. You can now sign in to your workspace.
              </Text>

              <Pressable
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
                onPress={() => router.replace('/login')}
              >
                <Text style={styles.primaryBtnText}>Proceed to Sign In</Text>
                <Ionicons name="arrow-forward" size={16} color={Colors.textOnPrimary} style={{ marginLeft: 6 }} />
              </Pressable>
            </View>
          ) : (
            <>
              {/* ── Heading Block ────────────────────────────────────────── */}
              <View style={styles.headerBlock}>
                <Text style={styles.pageTitle}>Create Your Account</Text>
                <Text style={styles.pageSubtitle}>
                  Join your community on AavaasIQ in 3 simple steps.
                </Text>

                {/* Progress Indicators */}
                <View style={styles.progressRow}>
                  {[1, 2, 3].map((s) => (
                    <View key={s} style={styles.progressStepItem}>
                      <View
                        style={[
                          styles.progressCircle,
                          step >= s && styles.progressCircleActive,
                          step > s && styles.progressCircleDone,
                        ]}
                      >
                        {step > s ? (
                          <Ionicons name="checkmark" size={12} color={Colors.textOnPrimary} />
                        ) : (
                          <Text
                            style={[
                              styles.progressCircleText,
                              step >= s && styles.progressCircleTextActive,
                            ]}
                          >
                            {s}
                          </Text>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.progressLabel,
                          step >= s && styles.progressLabelActive,
                        ]}
                      >
                        {s === 1 ? 'Role' : s === 2 ? 'Details' : 'Community'}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* ── STEP 1: Role Selection ───────────────────────────────── */}
              {step === 1 && (
                <View style={styles.card}>
                  <Text style={styles.cardHeader}>Step 1: Choose Your Community Role</Text>

                  <View style={styles.roleList}>
                    {ROLES.map((r) => {
                      const isSelected = selectedRole === r.value;
                      return (
                        <Pressable
                          key={r.value}
                          style={({ pressed }) => [
                            styles.roleSelectCard,
                            isSelected && styles.roleSelectCardActive,
                            pressed && styles.btnPressed,
                          ]}
                          onPress={() => setSelectedRole(r.value)}
                        >
                          <View
                            style={[
                              styles.roleSelectIconBox,
                              isSelected && styles.roleSelectIconBoxActive,
                            ]}
                          >
                            <Ionicons
                              name={r.icon}
                              size={20}
                              color={isSelected ? Colors.primaryLight : Colors.textSecondary}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.roleSelectTitle}>{r.title}</Text>
                            <Text style={styles.roleSelectSubtitle}>{r.subtitle}</Text>
                          </View>
                          {isSelected && (
                            <Ionicons name="checkmark-circle" size={18} color={Colors.primaryLight} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>

                  <Pressable
                    style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
                    onPress={handleNextFromStep1}
                  >
                    <Text style={styles.primaryBtnText}>Continue to Details</Text>
                    <Ionicons name="arrow-forward" size={16} color={Colors.textOnPrimary} style={{ marginLeft: 6 }} />
                  </Pressable>
                </View>
              )}

              {/* ── STEP 2: Personal Details ─────────────────────────────── */}
              {step === 2 && (
                <View style={styles.card}>
                  <Text style={styles.cardHeader}>Step 2: Account Credentials</Text>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Full Name</Text>
                    <TextInput
                      style={styles.textInput}
                      value={fullName}
                      onChangeText={setFullName}
                      placeholder="e.g. Rahul Sharma"
                      placeholderTextColor={Colors.inputPlaceholder}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Mobile Number</Text>
                    <TextInput
                      style={styles.textInput}
                      value={mobile}
                      onChangeText={setMobile}
                      placeholder="e.g. 9876543210"
                      placeholderTextColor={Colors.inputPlaceholder}
                      keyboardType="phone-pad"
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Email Address</Text>
                    <TextInput
                      style={styles.textInput}
                      value={email}
                      onChangeText={setEmail}
                      placeholder="e.g. rahul@example.com"
                      placeholderTextColor={Colors.inputPlaceholder}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Password</Text>
                    <View style={styles.passwordWrapper}>
                      <TextInput
                        style={[styles.textInput, { paddingRight: 40 }]}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="At least 6 characters"
                        placeholderTextColor={Colors.inputPlaceholder}
                        secureTextEntry={!showPassword}
                      />
                      <Pressable
                        style={styles.eyeBtn}
                        onPress={() => setShowPassword((p) => !p)}
                        hitSlop={8}
                      >
                        <Ionicons
                          name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={18}
                          color={Colors.textMuted}
                        />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Confirm Password</Text>
                    <TextInput
                      style={styles.textInput}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Re-type password"
                      placeholderTextColor={Colors.inputPlaceholder}
                      secureTextEntry={!showPassword}
                    />
                  </View>

                  {error ? (
                    <View style={styles.errorBox}>
                      <Ionicons name="alert-circle" size={16} color={Colors.error} />
                      <Text style={styles.errorText}>{error}</Text>
                    </View>
                  ) : null}

                  <Pressable
                    style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
                    onPress={handleNextFromStep2}
                  >
                    <Text style={styles.primaryBtnText}>Next: Community Info</Text>
                    <Ionicons name="arrow-forward" size={16} color={Colors.textOnPrimary} style={{ marginLeft: 6 }} />
                  </Pressable>
                </View>
              )}

              {/* ── STEP 3: Community / Role Assignment ──────────────────── */}
              {step === 3 && (
                <View style={styles.card}>
                  <Text style={styles.cardHeader}>Step 3: Community &amp; Unit Details</Text>

                  {selectedRole === 'resident' || selectedRole === 'admin' || selectedRole === 'security' ? (
                    <>
                      <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>Society Name</Text>
                        <TextInput
                          style={styles.textInput}
                          value={societyName}
                          onChangeText={setSocietyName}
                          placeholder="e.g. Green Valley Residency"
                          placeholderTextColor={Colors.inputPlaceholder}
                        />
                      </View>

                      {selectedRole === 'resident' && (
                        <View style={styles.rowTwoCols}>
                          <View style={[styles.fieldGroup, { flex: 1 }]}>
                            <Text style={styles.fieldLabel}>Block / Wing</Text>
                            <TextInput
                              style={styles.textInput}
                              value={block}
                              onChangeText={setBlock}
                              placeholder="e.g. A"
                              placeholderTextColor={Colors.inputPlaceholder}
                            />
                          </View>
                          <View style={[styles.fieldGroup, { flex: 1 }]}>
                            <Text style={styles.fieldLabel}>Flat Number</Text>
                            <TextInput
                              style={styles.textInput}
                              value={flatNumber}
                              onChangeText={setFlatNumber}
                              placeholder="e.g. 204"
                              placeholderTextColor={Colors.inputPlaceholder}
                            />
                          </View>
                        </View>
                      )}
                    </>
                  ) : (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Service Category</Text>
                      <TextInput
                        style={styles.textInput}
                        value={serviceCategory}
                        onChangeText={setServiceCategory}
                        placeholder="e.g. Plumbing, Electrical, AC Repair"
                        placeholderTextColor={Colors.inputPlaceholder}
                      />
                    </View>
                  )}

                  {error ? (
                    <View style={styles.errorBox}>
                      <Ionicons name="alert-circle" size={16} color={Colors.error} />
                      <Text style={styles.errorText}>{error}</Text>
                    </View>
                  ) : null}

                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      submitting && styles.btnDisabled,
                      pressed && styles.btnPressed,
                    ]}
                    onPress={handleFinalSubmit}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <View style={styles.btnRow}>
                        <ActivityIndicator size="small" color={Colors.textOnPrimary} />
                        <Text style={styles.primaryBtnText}>Creating account…</Text>
                      </View>
                    ) : (
                      <Text style={styles.primaryBtnText}>Complete Registration</Text>
                    )}
                  </Pressable>
                </View>
              )}

              {/* ── Footer ──────────────────────────────────────────────── */}
              <View style={styles.footer}>
                <Text style={styles.footerPrompt}>Already have an account? </Text>
                <Pressable onPress={() => router.push('/login')}>
                  <Text style={styles.footerLink}>Sign in</Text>
                </Pressable>
              </View>
            </>
          )}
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
    marginBottom: 16,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  progressStepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  progressCircleActive: {
    backgroundColor: '#052e16',
    borderColor: Colors.primary,
  },
  progressCircleDone: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  progressCircleText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  progressCircleTextActive: {
    color: Colors.primaryLight,
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  progressLabelActive: {
    color: Colors.textPrimary,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 16,
    marginBottom: 16,
  },
  cardHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 14,
  },
  roleList: {
    gap: 10,
    marginBottom: 18,
  },
  roleSelectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
  },
  roleSelectCardActive: {
    backgroundColor: '#052313',
    borderColor: Colors.primary,
    borderWidth: 1.5,
  },
  roleSelectIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleSelectIconBoxActive: {
    backgroundColor: '#073a1e',
  },
  roleSelectTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  roleSelectSubtitle: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  rowTwoCols: {
    flexDirection: 'row',
    gap: 10,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.inputText,
  },
  passwordWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    padding: 4,
  },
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
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    marginTop: 6,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textOnPrimary,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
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
  successCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 24,
    alignItems: 'center',
    marginTop: 20,
  },
  successIconBox: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 24,
  },
  btnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
