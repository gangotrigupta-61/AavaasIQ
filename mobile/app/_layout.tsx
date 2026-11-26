/**
 * AavaasIQ Mobile — Root Layout
 *
 * This is the Expo Router root layout. It:
 *  1. Wraps the entire app in ThemeProvider & AuthProvider.
 *  2. Shows a minimal splash (AavaasIQ logo image ONLY on clean white) while loading.
 *  3. Dynamic background & status bar matching active theme (Light by default).
 *  4. Renders the Expo Router <Stack /> for nested layouts/screens.
 */

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Image, StyleSheet } from 'react-native';
import { AuthProvider, useAuth } from '@/lib/auth/AuthContext';
import { ThemeProvider, useTheme } from '@/lib/theme/ThemeContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NetworkBanner } from '@/components/ui/NetworkBanner';

const LOGO = require('@/assets/images/Logo.png');

// ─── Loading Gate (Task 1: Logo Image ONLY on clean light background) ───────────

function LoadingScreen() {
  return (
    <View style={styles.loadingContainer}>
      <Image
        source={LOGO}
        style={styles.splashLogo}
        resizeMode="contain"
        accessibilityLabel="AavaasIQ"
      />
    </View>
  );
}

// ─── Inner Layout (has access to AuthContext & ThemeContext) ───────────────────

function RootLayoutInner() {
  const { loading } = useAuth();
  const { colors, resolvedScheme } = useTheme();

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
      <NetworkBanner />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        {/* Public & Phone OTP Auth screens */}
        <Stack.Screen name="index" />
        <Stack.Screen name="phone-verify" />
        <Stack.Screen name="otp" />
        <Stack.Screen name="link-account" />
        <Stack.Screen name="signup" />

        {/* Role-based protected tab groups */}
        <Stack.Screen name="(resident)" />
        <Stack.Screen name="(provider)" />
        <Stack.Screen name="(security)" />
        <Stack.Screen name="(admin)" />
      </Stack>
    </View>
  );
}

// ─── Root Layout Export ───────────────────────────────────────────────────────

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <AuthProvider>
          <RootLayoutInner />
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogo: {
    width: 260,
    height: 70,
  },
});
