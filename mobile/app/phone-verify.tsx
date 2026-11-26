/**
 * AavaasIQ Mobile — Phone Verification Screen (Phase 2)
 *
 * Features:
 *  - Country code selector with India (+91) as default + international support
 *  - Searchable country modal with clean backdrop dismissal
 *  - Mobile number input with E.164 normalisation
 *  - Supabase Phone OTP dispatch (`signInWithOtp`)
 *  - Rate-limit, invalid format, and network error handling
 *  - "Sign in with Google" placeholder (deferred — matches reference UI)
 *  - Respects Light/Dark theme from ThemeContext
 */

import React, { useState, useRef } from 'react';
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
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { BrandLogo } from '@/components/ui/BrandLogo';

// ─── Country Data ─────────────────────────────────────────────────────────────

interface Country {
  name: string;
  code: string; // ISO 3166-1 alpha-2
  dial: string; // e.g. "+91"
  flag: string;
}

const COUNTRIES: Country[] = [
  { name: 'India', code: 'IN', dial: '+91', flag: '🇮🇳' },
  { name: 'Afghanistan', code: 'AF', dial: '+93', flag: '🇦🇫' },
  { name: 'Argentina', code: 'AR', dial: '+54', flag: '🇦🇷' },
  { name: 'Australia', code: 'AU', dial: '+61', flag: '🇦🇺' },
  { name: 'Austria', code: 'AT', dial: '+43', flag: '🇦🇹' },
  { name: 'Bahrain', code: 'BH', dial: '+973', flag: '🇧🇭' },
  { name: 'Bangladesh', code: 'BD', dial: '+880', flag: '🇧🇩' },
  { name: 'Belgium', code: 'BE', dial: '+32', flag: '🇧🇪' },
  { name: 'Bhutan', code: 'BT', dial: '+975', flag: '🇧🇹' },
  { name: 'Brazil', code: 'BR', dial: '+55', flag: '🇧🇷' },
  { name: 'Canada', code: 'CA', dial: '+1', flag: '🇨🇦' },
  { name: 'China', code: 'CN', dial: '+86', flag: '🇨🇳' },
  { name: 'Denmark', code: 'DK', dial: '+45', flag: '🇩🇰' },
  { name: 'Egypt', code: 'EG', dial: '+20', flag: '🇪🇬' },
  { name: 'Finland', code: 'FI', dial: '+358', flag: '🇫🇮' },
  { name: 'France', code: 'FR', dial: '+33', flag: '🇫🇷' },
  { name: 'Germany', code: 'DE', dial: '+49', flag: '🇩🇪' },
  { name: 'Hong Kong', code: 'HK', dial: '+852', flag: '🇭🇰' },
  { name: 'Indonesia', code: 'ID', dial: '+62', flag: '🇮🇩' },
  { name: 'Ireland', code: 'IE', dial: '+353', flag: '🇮🇪' },
  { name: 'Israel', code: 'IL', dial: '+972', flag: '🇮🇱' },
  { name: 'Italy', code: 'IT', dial: '+39', flag: '🇮🇹' },
  { name: 'Japan', code: 'JP', dial: '+81', flag: '🇯🇵' },
  { name: 'Kenya', code: 'KE', dial: '+254', flag: '🇰🇪' },
  { name: 'Kuwait', code: 'KW', dial: '+965', flag: '🇰🇼' },
  { name: 'Malaysia', code: 'MY', dial: '+60', flag: '🇲🇾' },
  { name: 'Maldives', code: 'MV', dial: '+960', flag: '🇲🇻' },
  { name: 'Mauritius', code: 'MU', dial: '+230', flag: '🇲🇺' },
  { name: 'Mexico', code: 'MX', dial: '+52', flag: '🇲🇽' },
  { name: 'Myanmar', code: 'MM', dial: '+95', flag: '🇲🇲' },
  { name: 'Nepal', code: 'NP', dial: '+977', flag: '🇳🇵' },
  { name: 'Netherlands', code: 'NL', dial: '+31', flag: '🇳🇱' },
  { name: 'New Zealand', code: 'NZ', dial: '+64', flag: '🇳🇿' },
  { name: 'Nigeria', code: 'NG', dial: '+234', flag: '🇳🇬' },
  { name: 'Norway', code: 'NO', dial: '+47', flag: '🇳🇴' },
  { name: 'Oman', code: 'OM', dial: '+968', flag: '🇴🇲' },
  { name: 'Pakistan', code: 'PK', dial: '+92', flag: '🇵🇰' },
  { name: 'Philippines', code: 'PH', dial: '+63', flag: '🇵🇭' },
  { name: 'Poland', code: 'PL', dial: '+48', flag: '🇵🇱' },
  { name: 'Portugal', code: 'PT', dial: '+351', flag: '🇵🇹' },
  { name: 'Qatar', code: 'QA', dial: '+974', flag: '🇶🇦' },
  { name: 'Saudi Arabia', code: 'SA', dial: '+966', flag: '🇸🇦' },
  { name: 'Singapore', code: 'SG', dial: '+65', flag: '🇸🇬' },
  { name: 'South Africa', code: 'ZA', dial: '+27', flag: '🇿🇦' },
  { name: 'South Korea', code: 'KR', dial: '+82', flag: '🇰🇷' },
  { name: 'Spain', code: 'ES', dial: '+34', flag: '🇪🇸' },
  { name: 'Sri Lanka', code: 'LK', dial: '+94', flag: '🇱🇰' },
  { name: 'Sweden', code: 'SE', dial: '+46', flag: '🇸🇪' },
  { name: 'Switzerland', code: 'CH', dial: '+41', flag: '🇨🇭' },
  { name: 'Taiwan', code: 'TW', dial: '+886', flag: '🇹🇼' },
  { name: 'Thailand', code: 'TH', dial: '+66', flag: '🇹🇭' },
  { name: 'Turkey', code: 'TR', dial: '+90', flag: '🇹🇷' },
  { name: 'United Arab Emirates', code: 'AE', dial: '+971', flag: '🇦🇪' },
  { name: 'United Kingdom', code: 'GB', dial: '+44', flag: '🇬🇧' },
  { name: 'United States', code: 'US', dial: '+1', flag: '🇺🇸' },
  { name: 'Vietnam', code: 'VN', dial: '+84', flag: '🇻🇳' },
];

const DEFAULT_COUNTRY = COUNTRIES[0]; // India (+91)

const SORTED_COUNTRIES: Country[] = [
  DEFAULT_COUNTRY,
  ...COUNTRIES.slice(1).sort((a, b) => a.name.localeCompare(b.name)),
];

// ─── Phone Helpers ────────────────────────────────────────────────────────────

function extractLocalDigits(dial: string, raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const dialDigits = dial.replace(/\D/g, '');

  // If user pasted number starting with full country code (e.g. "919876543210" when dial="+91")
  if (raw.trim().startsWith('+') && digits.startsWith(dialDigits)) {
    return digits.slice(dialDigits.length);
  }
  // Strip single leading 0 on Indian numbers (e.g. 09876543210 -> 9876543210)
  if (dial === '+91' && digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function normalisePhone(dial: string, raw: string): string {
  const localDigits = extractLocalDigits(dial, raw);
  return `${dial}${localDigits}`;
}

function validatePhone(dial: string, raw: string): string | null {
  const localDigits = extractLocalDigits(dial, raw);
  if (!localDigits) return 'Please enter your mobile number.';
  if (dial === '+91' && localDigits.length !== 10) {
    return 'Indian mobile numbers must be 10 digits.';
  }
  const totalDigits = dial.replace(/\D/g, '').length + localDigits.length;
  if (localDigits.length < 6 || totalDigits < 7) {
    return 'Phone number is too short.';
  }
  if (totalDigits > 15) {
    return 'Phone number exceeds international E.164 limit (15 digits).';
  }
  return null;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function PhoneVerifyScreen() {
  const router = useRouter();
  const { signInWithOtp } = useAuth();
  const { theme, colors, resolvedScheme, toggleTheme } = useTheme();

  const [selectedCountry, setSelectedCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');

  const phoneRef = useRef<TextInput>(null);
  const isDark = resolvedScheme === 'dark';

  const filteredCountries = pickerSearch.trim()
    ? SORTED_COUNTRIES.filter(
        (c) =>
          c.name.toLowerCase().includes(pickerSearch.trim().toLowerCase()) ||
          c.dial.includes(pickerSearch.trim()) ||
          c.code.toLowerCase().includes(pickerSearch.trim().toLowerCase()),
      )
    : SORTED_COUNTRIES;

  const handleGetOtp = async () => {
    setError(null);
    const validationError = validatePhone(selectedCountry.dial, phoneNumber);
    if (validationError) {
      setError(validationError);
      return;
    }

    const e164 = normalisePhone(selectedCountry.dial, phoneNumber);
    setSending(true);

    const { error: otpError } = await signInWithOtp(e164);
    setSending(false);

    if (otpError) {
      const msg = otpError.message?.toLowerCase() ?? '';
      if (msg.includes('rate') || otpError.status === 429 || msg.includes('too many')) {
        setError('Too many OTP requests. Please wait a few minutes and try again.');
      } else if (msg.includes('invalid') && msg.includes('phone')) {
        setError('This phone number format is invalid. Please check and try again.');
      } else if (msg.includes('provider') || msg.includes('sms')) {
        setError('SMS delivery is temporarily unavailable. Please try again shortly.');
      } else {
        setError(otpError.message || 'Could not send OTP. Please check your connection.');
      }
      return;
    }

    router.push({ pathname: '/otp', params: { phone: e164 } });
  };

  const bgColor = isDark ? theme.heroBg : '#f0fdf4';
  const cardBg = isDark ? colors.surface : '#ffffff';
  const cardBorder = isDark ? colors.border : '#e2e8f0';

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
          {/* Theme toggle top-right */}
          <View style={styles.topRow}>
            <View style={{ flex: 1 }} />
            <Pressable
              style={({ pressed }) => [
                styles.themeBtn,
                { backgroundColor: cardBg, borderColor: cardBorder },
                pressed && styles.pressed,
              ]}
              onPress={toggleTheme}
              hitSlop={8}
              accessibilityLabel="Toggle light and dark theme"
            >
              <Ionicons
                name={isDark ? 'sunny-outline' : 'moon-outline'}
                size={17}
                color={colors.textPrimary}
              />
            </Pressable>
          </View>

          {/* Logo */}
          <View style={styles.logoRow}>
            <BrandLogo size="md" />
          </View>

          {/* Headline */}
          <Text style={[styles.welcome, { color: colors.textPrimary }]}>Welcome to AavaasIQ</Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            Log in or create a new account
          </Text>

          {/* Phone Input Card */}
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>Mobile Number</Text>

            <View style={styles.phoneRow}>
              {/* Country Code Picker */}
              <Pressable
                style={({ pressed }) => [
                  styles.dialBtn,
                  { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  setPickerSearch('');
                  setPickerVisible(true);
                }}
                accessibilityLabel={`Country code ${selectedCountry.dial}`}
              >
                <Text style={styles.flagText}>{selectedCountry.flag}</Text>
                <Text style={[styles.dialText, { color: colors.textPrimary }]}>
                  {selectedCountry.dial}
                </Text>
                <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
              </Pressable>

              {/* Number Input */}
              <TextInput
                ref={phoneRef}
                style={[
                  styles.phoneInput,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: error ? colors.error : colors.inputBorder,
                    color: colors.inputText,
                  },
                ]}
                value={phoneNumber}
                onChangeText={(t) => {
                  setPhoneNumber(t);
                  if (error) setError(null);
                }}
                placeholder={selectedCountry.dial === '+91' ? '10-digit mobile number' : 'Mobile number'}
                placeholderTextColor={colors.inputPlaceholder}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                autoComplete="tel"
                returnKeyType="done"
                onSubmitEditing={handleGetOtp}
                maxLength={18}
                autoFocus
                editable={!sending}
              />
            </View>

            {/* Error */}
            {error ? (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle" size={15} color={colors.error} />
                <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
              </View>
            ) : null}

            {/* Get OTP Button */}
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.primary },
                (sending || !phoneNumber.trim()) && styles.btnDisabled,
                pressed && !sending && styles.pressed,
              ]}
              onPress={handleGetOtp}
              disabled={sending || !phoneNumber.trim()}
              accessibilityLabel="Get OTP"
            >
              {sending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Get OTP</Text>
              )}
            </Pressable>

            {/* Divider */}
            <View style={styles.divider}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>OR</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            {/* Google Sign-In placeholder (matches reference design; deferred) */}
            <Pressable
              style={[
                styles.googleBtn,
                styles.googleBtnDisabled,
                { borderColor: colors.border },
              ]}
              disabled
              accessibilityLabel="Sign in with Google (coming soon)"
            >
              <Text style={styles.googleIcon}>G</Text>
              <Text style={[styles.googleBtnText, { color: colors.textPrimary }]}>
                Sign in with Google
              </Text>
            </Pressable>
            <Text style={[styles.comingSoon, { color: colors.textMuted }]}>
              Google Sign-In coming soon
            </Text>
          </View>

          {/* Footer */}
          <Text style={[styles.footer, { color: colors.textMuted }]}>
            Developed by Ricoz Innovation
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Country Picker Modal */}
      <Modal
        visible={pickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Backdrop dismiss — sibling, NOT parent, so sheet taps don't close modal */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPickerVisible(false)}
            accessibilityLabel="Close country picker"
          />

          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Country</Text>
              <Pressable onPress={() => setPickerVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* Search */}
            <View
              style={[
                styles.searchRow,
                { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
              ]}
            >
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: colors.inputText }]}
                value={pickerSearch}
                onChangeText={setPickerSearch}
                placeholder="Search country or dial code (e.g. +91)"
                placeholderTextColor={colors.inputPlaceholder}
                autoFocus
              />
            </View>

            <FlatList
              data={filteredCountries}
              keyExtractor={(item) => `${item.code}-${item.dial}`}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const isSelected = item.code === selectedCountry.code;
                return (
                  <Pressable
                    style={({ pressed }) => [
                      styles.countryRow,
                      isSelected && {
                        backgroundColor: isDark ? 'rgba(22,163,74,0.16)' : '#f0fdf4',
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      setSelectedCountry(item);
                      setError(null);
                      setPickerVisible(false);
                    }}
                  >
                    <Text style={styles.countryFlag}>{item.flag}</Text>
                    <Text style={[styles.countryName, { color: colors.textPrimary }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.countryDial, { color: colors.textSecondary }]}>
                      {item.dial}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark" size={16} color={colors.primary} />
                    )}
                  </Pressable>
                );
              }}
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 380 }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  themeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoRow: { marginBottom: 20, alignItems: 'center' },
  welcome: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  sub: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 26,
  },
  card: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    gap: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  phoneRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  dialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 48,
  },
  flagText: { fontSize: 18 },
  dialText: {
    fontSize: 15,
    fontWeight: '600',
  },
  phoneInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  errorText: { fontSize: 13, flex: 1 },
  primaryBtn: {
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  btnDisabled: { opacity: 0.55 },
  pressed: { opacity: 0.75 },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 12, fontWeight: '600' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 12,
    height: 50,
  },
  googleBtnDisabled: { opacity: 0.45 },
  googleIcon: {
    fontSize: 18,
    fontWeight: '800',
    color: '#4285F4',
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  comingSoon: {
    textAlign: 'center',
    fontSize: 11,
    marginTop: -4,
  },
  footer: {
    marginTop: 32,
    fontSize: 12,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 15 },
  countryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  countryFlag: { fontSize: 22 },
  countryName: { flex: 1, fontSize: 15 },
  countryDial: { fontSize: 14, fontWeight: '600' },
});
