/**
 * AavaasIQ Mobile — Existing Account Linking Verification Screen (Phase 2 Security)
 *
 * Shown when an OTP-verified mobile number matches an unverified `profiles.phone`
 * on an existing email/password account. Requires explicit re-authentication with
 * the existing account's email and password before linking the verified phone.
 */

import React, { useState } from 'react';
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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { ROLE_HOME_ROUTE } from '@/constants/roles';
import { BrandLogo } from '@/components/ui/BrandLogo';

export default function LinkAccountScreen() {
  const router = useRouter();
  const { pendingLink, user, confirmPhoneAccountLink, signOut } = useAuth();
  const { theme, colors, resolvedScheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const isDark = resolvedScheme === 'dark';
  const bgColor = isDark ? theme.heroBg : '#f0fdf4';
  const cardBg = isDark ? colors.surface : '#ffffff';
  const cardBorder = isDark ? colors.border : '#e2e8f0';

  const displayPhone = pendingLink?.phone || user?.phone || '';
  const maskedPhone = displayPhone
    ? `${displayPhone.slice(0, Math.max(0, displayPhone.length - 4)).replace(/\d/g, '•')}${displayPhone.slice(-4)}`
    : 'your verified number';

  const handleLinkAccount = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your account password.');
      return;
    }

    setError(null);
    setSubmitting(true);

    const res = await confirmPhoneAccountLink(trimmedEmail, password);
    setSubmitting(false);

    if (!res.success) {
      setError(res.error ?? 'Could not verify account.');
      if (res.fatalSessionError) {
        setSessionExpired(true);
      }
      return;
    }

    if (res.role && ROLE_HOME_ROUTE[res.role]) {
      router.replace(ROLE_HOME_ROUTE[res.role] as Parameters<typeof router.replace>[0]);
    } else {
      router.replace('/');
    }
  };

  const handleSwitchNumber = async () => {
    await signOut();
    router.replace('/phone-verify');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bgColor }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.logoRow}>
            <BrandLogo size="md" />
          </View>

          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Verify Existing Account
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            An existing AavaasIQ account{pendingLink?.maskedEmail ? ` (${pendingLink.maskedEmail})` : ''} is associated with {maskedPhone}.{'\n'}
            Sign in with your email and password to link your verified phone number.
          </Text>

          <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Account Email</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.inputBorder,
                    color: colors.inputText,
                  },
                ]}
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  if (error) setError(null);
                }}
                placeholder={pendingLink?.maskedEmail ?? 'you@example.com'}
                placeholderTextColor={colors.inputPlaceholder}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                editable={!submitting && !sessionExpired}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Password</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.inputBorder,
                      color: colors.inputText,
                      paddingRight: 44,
                    },
                  ]}
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.inputPlaceholder}
                  secureTextEntry={!showPassword}
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={handleLinkAccount}
                  editable={!submitting && !sessionExpired}
                />
                <Pressable
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                  accessibilityLabel="Toggle password visibility"
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={colors.textMuted}
                  />
                </Pressable>
              </View>
            </View>

            {error ? (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle" size={15} color={colors.error} />
                <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
              </View>
            ) : null}

            {sessionExpired ? (
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: colors.primary },
                  pressed && styles.pressed,
                ]}
                onPress={handleSwitchNumber}
              >
                <Text style={styles.primaryBtnText}>Verify Phone Again</Text>
              </Pressable>
            ) : (
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: colors.primary },
                  submitting && styles.btnDisabled,
                  pressed && !submitting && styles.pressed,
                ]}
                onPress={handleLinkAccount}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Verify & Link Account</Text>
                )}
              </Pressable>
            )}

            <Pressable
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
              onPress={handleSwitchNumber}
              disabled={submitting}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>
                Use a different mobile number
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.footer, { color: colors.textMuted }]}>
            Developed by Ricoz Innovation
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 32,
  },
  logoRow: { marginBottom: 20, alignItems: 'center' },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  sub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  card: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  fieldGroup: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  passwordWrap: { position: 'relative', justifyContent: 'center' },
  eyeBtn: { position: 'absolute', right: 12, padding: 4 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  errorText: { fontSize: 13, flex: 1 },
  primaryBtn: {
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  secondaryBtn: { alignItems: 'center', paddingVertical: 8 },
  secondaryBtnText: { fontSize: 13, fontWeight: '600' },
  btnDisabled: { opacity: 0.55 },
  pressed: { opacity: 0.75 },
  footer: { marginTop: 32, fontSize: 12 },
});

