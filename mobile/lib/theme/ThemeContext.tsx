/**
 * AavaasIQ Mobile — Theme Context
 *
 * Light/Dark theme provider with Light Mode as the primary default.
 *
 * Requirements satisfied:
 * - Default theme is Light Mode for first-time users (no saved preference).
 * - Existing user preferences ('light' or 'dark') are preserved from SecureStore.
 * - Toggle updates UI immediately and persists to SecureStore.
 * - Synchronizes active Colors object in constants/colors.ts.
 * - Exposes useTheme() and useColors() hooks.
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { useColorScheme, View, Image } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { LightTheme, DarkTheme, type ThemeColors } from '@/constants/theme';
import {
  LightColors,
  DarkColors,
  updateActiveColors,
  type AppColors,
} from '@/constants/colors';

const LOGO = require('@/assets/images/Logo.png');

export type ColorSchemePreference = 'light' | 'dark' | 'system';
export type ResolvedScheme = 'light' | 'dark';

const STORAGE_KEY = 'aavaasiq_color_scheme';

export interface ThemeContextValue {
  /** The resolved ThemeColors object (light or dark). */
  theme: ThemeColors;
  /** The resolved AppColors object (light or dark matching Colors). */
  colors: AppColors;
  /** The actual resolved scheme ('light' or 'dark'). */
  resolvedScheme: ResolvedScheme;
  /** The user's stored preference. Default is 'light'. */
  preference: ColorSchemePreference;
  /** Update and persist the user's preference. */
  setColorScheme: (pref: ColorSchemePreference) => void;
  /** Quick toggle between light and dark. */
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: LightTheme,
  colors: LightColors,
  resolvedScheme: 'light',
  preference: 'light',
  setColorScheme: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const rawScheme = useColorScheme();
  const systemScheme: ResolvedScheme = rawScheme === 'dark' ? 'dark' : 'light';

  // Default preference is 'light' for first-time users
  const [preference, setPreference] = useState<ColorSchemePreference>('light');
  const [loaded, setLoaded] = useState(false);

  // Load persisted preference on mount
  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((stored) => {
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setPreference(stored as ColorSchemePreference);
        } else {
          setPreference('light');
        }
      })
      .catch(() => {
        setPreference('light');
      })
      .finally(() => setLoaded(true));
  }, []);

  const setColorScheme = useCallback((pref: ColorSchemePreference) => {
    setPreference(pref);
    SecureStore.setItemAsync(STORAGE_KEY, pref).catch(() => {});
  }, []);

  const resolvedScheme: ResolvedScheme = useMemo(() => {
    if (preference === 'system') return systemScheme;
    return preference === 'dark' ? 'dark' : 'light';
  }, [preference, systemScheme]);

  // Keep colors.ts object updated in sync
  useEffect(() => {
    updateActiveColors(resolvedScheme);
  }, [resolvedScheme]);

  const theme = useMemo(
    () => (resolvedScheme === 'dark' ? DarkTheme : LightTheme),
    [resolvedScheme],
  );

  const colors = useMemo(
    () => (resolvedScheme === 'dark' ? DarkColors : LightColors),
    [resolvedScheme],
  );

  const toggleTheme = useCallback(() => {
    setColorScheme(resolvedScheme === 'dark' ? 'light' : 'dark');
  }, [resolvedScheme, setColorScheme]);

  // While preference is reading from SecureStore, show clean logo on white background
  // (Prevents any black flash before app renders)
  if (!loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
        <Image
          source={LOGO}
          style={{ width: 260, height: 70 }}
          resizeMode="contain"
          accessibilityLabel="AavaasIQ"
        />
      </View>
    );
  }

  return (
    <ThemeContext.Provider
      value={{ theme, colors, resolvedScheme, preference, setColorScheme, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function useColors(): AppColors {
  const { colors } = useTheme();
  return colors;
}
