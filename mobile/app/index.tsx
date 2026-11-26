/**
 * AavaasIQ Mobile — App Entry Screen (Phase 2 Security Hardened)
 *
 * Routing Gate:
 *  1. While session / initial profile check is loading → show loading state.
 *  2. If `onboardingStatus === 'link_required'` → redirect to `/link-account`.
 *  3. If unauthenticated (`!session`) → redirect to `/phone-verify`.
 *  4. If authenticated AND onboarding is complete → redirect to role dashboard.
 *  5. If authenticated (verified new user) AND no legacy link conflict → LandingView.
 */

import React from 'react';
import { Redirect } from 'expo-router';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { ROLE_HOME_ROUTE } from '@/constants/roles';
import { LandingView } from '@/components/landing/LandingView';

export default function IndexScreen() {
  const { session, profile, loading, onboardingStatus } = useAuth();
  const { colors } = useTheme();

  if (loading || (session && onboardingStatus === 'loading')) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Initializing AavaasIQ…
        </Text>
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/phone-verify" />;
  }

  if (onboardingStatus === 'link_required') {
    return <Redirect href="/link-account" />;
  }

  if (profile && onboardingStatus === 'complete') {
    const homeRoute = ROLE_HOME_ROUTE[profile.role];
    return <Redirect href={homeRoute as Parameters<typeof Redirect>[0]['href']} />;
  }

  return <LandingView />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
