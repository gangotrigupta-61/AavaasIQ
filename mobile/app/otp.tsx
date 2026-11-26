/**
 * AavaasIQ Mobile — OTP Verification Screen (Phase 2)
 *
 * Features:
 *  - 6-digit OTP input with auto-advance, paste & OS SMS autofill support
 *  - 60-second resend cooldown with live countdown
 *  - Distinguishes expired OTP, invalid OTP, rate limit, and network errors
 *  - Uses resolved role from verifyOtp directly (avoids stale React closure)
 *  - Handles account-linking fallback (`reVerify`) cleanly
 *  - Respects Light/Dark theme from ThemeContext
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, type OtpVerifyAction } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { ROLE_HOME_ROUTE } from '@/constants/roles';
import { BrandLogo } from '@/components/ui/BrandLogo';
import type { UserRole } from '@/lib/supabase/types';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60; // seconds

export default function OtpScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { signInWithOtp, verifyOtp } = useAuth();
  const { theme, colors, resolvedScheme } = useTheme();

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const inputRefs = useRef<Array<TextInput | null>>(Array(OTP_LENGTH).fill(null));
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isDark = resolvedScheme === 'dark';

  const startCooldown = useCallback(() => {
    setCooldown(RESEND_COOLDOWN);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          if (cooldownRef.current) clearInterval(cooldownRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    startCooldown();
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, [startCooldown]);

  const navigateForAction = useCallback(
    (action: OtpVerifyAction, role: UserRole | null) => {
      switch (action) {
        case 'dashboard': {
          if (role && ROLE_HOME_ROUTE[role]) {
            router.replace(ROLE_HOME_ROUTE[role] as Parameters<typeof router.replace>[0]);
          } else {
            router.replace('/');
          }
          break;
        }
        case 'new_user':
        case 'incomplete':
          // Verified phone user goes to LandingView ("Create Account" -> signup)
          router.replace('/');
          break;

        case 'requires_link':
          // Legacy unverified profile matches this phone -> require email + password confirmation
          router.replace('/link-account');
          break;

        case 'reVerify':
          // Respect the 60s Supabase cooldown — never blind-fire an automatic resend
          setInfoMessage(
            cooldown > 0
              ? `Additional verification is required. Please wait ${cooldown}s for the cooldown timer to finish, then tap Resend OTP.`
              : 'Additional verification is required. Please tap Resend OTP below to receive a fresh code.',
          );
          setOtp(Array(OTP_LENGTH).fill(''));
          inputRefs.current[0]?.focus();
          break;

        case 'duplicate_phone':
          setError(
            'Multiple accounts are associated with this number. Please contact support.',
          );
          break;

        case 'error':
        default:
          setError('Verification failed. Please try again.');
          break;
      }
    },
    [cooldown, router],
  );

  const handleVerify = useCallback(
    async (otpString?: string) => {
      const token = otpString ?? otp.join('');
      if (token.length !== OTP_LENGTH) {
        setError('Please enter all 6 digits.');
        return;
      }
      if (!phone) {
        setError('Phone number missing. Please go back and try again.');
        return;
      }

      setVerifying(true);
      setError(null);
      setInfoMessage(null);

      const { action, role, error: verifyError } = await verifyOtp(phone, token);
      setVerifying(false);

      if (verifyError) {
        const lower = verifyError.toLowerCase();
        if (lower.includes('expired') && !lower.includes('invalid')) {
          setError('This OTP has expired. Please request a new code.');
        } else if (lower.includes('expired') || lower.includes('invalid') || lower.includes('token')) {
          setError('Invalid or expired OTP. Please check the code or request a new one.');
        } else if (lower.includes('rate') || verifyError.includes('429') || lower.includes('too many')) {
          setError('Too many verification attempts. Please wait a few minutes and try again.');
        } else {
          setError(verifyError);
        }
        setOtp(Array(OTP_LENGTH).fill(''));
        inputRefs.current[0]?.focus();
        return;
      }

      navigateForAction(action, role);
    },
    [otp, phone, verifyOtp, navigateForAction],
  );

  // Supports single-digit typing, multi-digit paste, and iOS/Android SMS OTP autofill
  const handleCellChange = useCallback(
    (text: string, index: number) => {
      setError(null);
      const digits = text.replace(/\D/g, '');

      if (!digits) {
        const cleared = [...otp];
        cleared[index] = '';
        setOtp(cleared);
        return;
      }

      // Multi-digit paste / SMS autofill
      if (digits.length > 1) {
        const pasted = digits.slice(0, OTP_LENGTH).split('');
        const nextOtp = Array(OTP_LENGTH).fill('');
        if (pasted.length === OTP_LENGTH || index === 0) {
          pasted.forEach((d, idx) => {
            nextOtp[idx] = d;
          });
        } else {
          otp.forEach((d, idx) => {
            nextOtp[idx] = d;
          });
          pasted.forEach((d, offset) => {
            if (index + offset < OTP_LENGTH) nextOtp[index + offset] = d;
          });
        }
        setOtp(nextOtp);
        const full = nextOtp.join('');
        if (full.length === OTP_LENGTH) {
          handleVerify(full);
        } else {
          inputRefs.current[Math.min(index + pasted.length, OTP_LENGTH - 1)]?.focus();
        }
        return;
      }

      const nextOtp = [...otp];
      nextOtp[index] = digits;
      setOtp(nextOtp);

      if (index < OTP_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }

      if (index === OTP_LENGTH - 1) {
        const full = nextOtp.join('');
        if (full.length === OTP_LENGTH) {
          handleVerify(full);
        }
      }
    },
    [otp, handleVerify],
  );

  const handleKeyPress = useCallback(
    (key: string, index: number) => {
      if (key === 'Backspace' && !otp[index] && index > 0) {
        const prev = [...otp];
        prev[index - 1] = '';
        setOtp(prev);
        inputRefs.current[index - 1]?.focus();
      }
    },
    [otp],
  );

  const handleResend = useCallback(async () => {
    if (cooldown > 0 || resending || !phone) return;
    setResending(true);
    setError(null);
    setInfoMessage(null);
    setOtp(Array(OTP_LENGTH).fill(''));

    const { error: otpErr } = await signInWithOtp(phone);
    setResending(false);

    if (otpErr) {
      const lower = otpErr.message?.toLowerCase() ?? '';
      if (lower.includes('rate') || otpErr.status === 429 || lower.includes('too many') || lower.includes('after')) {
        setError(otpErr.message || 'Please wait for the resend cooldown before requesting another OTP.');
      } else {
        setError(otpErr.message || 'Could not resend OTP. Please check your connection.');
      }
      return;
    }

    startCooldown();
    inputRefs.current[0]?.focus();
  }, [cooldown, resending, phone, signInWithOtp, startCooldown]);

  const bgColor = isDark ? theme.heroBg : '#f0fdf4';
  const cardBg = isDark ? colors.surface : '#ffffff';
  const cardBorder = isDark ? colors.border : '#e2e8f0';

  const maskedPhone = phone
    ? phone.slice(0, Math.max(0, phone.length - 4)).replace(/\d/g, '•') + phone.slice(-4)
    : '';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bgColor }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back */}
          <Pressable
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityLabel="Change mobile number"
          >
            <Ionicons name="arrow-back" size={20} color={colors.textSecondary} />
          </Pressable>

          {/* Logo */}
          <View style={styles.logoRow}>
            <BrandLogo size="md" />
          </View>

          {/* Heading */}
          <Text style={[styles.title, { color: colors.textPrimary }]}>Enter OTP</Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            We sent a 6-digit code to{'\n'}
            <Text style={[styles.phone, { color: colors.textPrimary }]}>{maskedPhone}</Text>
          </Text>

          {/* Re-verify / info banner */}
          {infoMessage ? (
            <View
              style={[
                styles.infoBox,
                { backgroundColor: isDark ? colors.infoBg : '#eff6ff', borderColor: colors.info },
              ]}
            >
              <Ionicons name="information-circle" size={16} color={colors.info} />
              <Text style={[styles.infoText, { color: isDark ? '#93c5fd' : colors.info }]}>
                {infoMessage}
              </Text>
            </View>
          ) : null}

          <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            {/* OTP Cells */}
            <View style={styles.otpRow}>
              {otp.map((digit, i) => (
                <TextInput
                  key={i}
                  ref={(ref) => {
                    inputRefs.current[i] = ref;
                  }}
                  style={[
                    styles.otpCell,
                    {
                      backgroundColor: digit
                        ? isDark
                          ? 'rgba(22,163,74,0.16)'
                          : '#f0fdf4'
                        : colors.inputBg,
                      borderColor: error
                        ? colors.error
                        : digit
                        ? colors.primary
                        : colors.inputBorder,
                      color: colors.inputText,
                    },
                  ]}
                  value={digit}
                  onChangeText={(t) => handleCellChange(t, i)}
                  onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, i)}
                  keyboardType="number-pad"
                  maxLength={i === 0 ? OTP_LENGTH : 1}
                  textContentType={i === 0 ? 'oneTimeCode' : 'none'}
                  autoComplete={i === 0 ? 'sms-otp' : 'off'}
                  selectTextOnFocus
                  autoFocus={i === 0}
                  editable={!verifying}
                  accessibilityLabel={`OTP digit ${i + 1}`}
                />
              ))}
            </View>

            {/* Error */}
            {error ? (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle" size={15} color={colors.error} />
                <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
              </View>
            ) : null}

            {/* Verify Button */}
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.primary },
                (verifying || otp.join('').length !== OTP_LENGTH) && styles.btnDisabled,
                pressed && !verifying && styles.pressed,
              ]}
              onPress={() => handleVerify()}
              disabled={verifying || otp.join('').length !== OTP_LENGTH}
            >
              {verifying ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Verify OTP</Text>
              )}
            </Pressable>

            {/* Resend */}
            <View style={styles.resendRow}>
              <Text style={[styles.resendLabel, { color: colors.textSecondary }]}>
                Didn&apos;t receive the code?{' '}
              </Text>
              <Pressable
                onPress={handleResend}
                disabled={cooldown > 0 || resending}
                hitSlop={8}
              >
                {resending ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : cooldown > 0 ? (
                  <Text style={[styles.resendDisabled, { color: colors.textMuted }]}>
                    Resend in {cooldown}s
                  </Text>
                ) : (
                  <Text style={[styles.resendActive, { color: colors.primary }]}>Resend OTP</Text>
                )}
              </Pressable>
            </View>
          </View>

          <Text style={[styles.footer, { color: colors.textMuted }]}>
            Developed by Ricoz Innovation
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },
  backBtn: {
    alignSelf: 'flex-start',
    padding: 8,
    marginLeft: -8,
    marginBottom: 8,
  },
  logoRow: { marginBottom: 18, alignItems: 'center' },
  title: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
  },
  sub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  phone: { fontWeight: '700' },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    width: '100%',
  },
  infoText: { flex: 1, fontSize: 13, lineHeight: 18 },
  card: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    gap: 16,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 6,
  },
  otpCell: {
    flex: 1,
    maxWidth: 46,
    height: 54,
    borderRadius: 10,
    borderWidth: 2,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  errorText: { fontSize: 13, flex: 1 },
  primaryBtn: {
    width: '100%',
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  btnDisabled: { opacity: 0.55 },
  pressed: { opacity: 0.75 },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendLabel: { fontSize: 14 },
  resendActive: { fontSize: 14, fontWeight: '700' },
  resendDisabled: { fontSize: 14 },
  footer: {
    marginTop: 32,
    fontSize: 12,
  },
});
