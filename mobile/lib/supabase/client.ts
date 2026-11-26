/**
 * AavaasIQ Mobile — Supabase Client
 *
 * Uses @supabase/supabase-js directly (NOT @supabase/ssr which is Next.js-specific).
 * Sessions are persisted to expo-secure-store on native (Android/iOS) instead of browser cookies.
 *
 * This client is a singleton — import `supabase` wherever you need Supabase access.
 */

import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

// ─── SecureStore Adapter for Supabase Auth ────────────────────────────────────
// Uses OS-level encrypted storage (Android Keystore / iOS Keychain) on native devices.
// Falls back gracefully on web / SSR bundling environments where native SecureStore is unavailable.

const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        return window.localStorage.getItem(key);
      }
      return null;
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch (err) {
      console.warn('[SecureStoreAdapter] getItem error:', err);
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.setItem(key, value);
      }
      return;
    }
    try {
      await SecureStore.setItemAsync(key, value);
    } catch (err) {
      console.warn('[SecureStoreAdapter] setItem error:', err);
    }
  },
  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.removeItem(key);
      }
      return;
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch (err) {
      console.warn('[SecureStoreAdapter] removeItem error:', err);
    }
  },
};

// ─── Supabase Client Instance ─────────────────────────────────────────────────

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    '[AavaasIQ Mobile] Missing Supabase environment variables.\n' +
    'Create mobile/.env with EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.\n' +
    'These should point to the same Supabase project used by the web app.',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Store session tokens in encrypted OS storage on native devices
    storage: ExpoSecureStoreAdapter,
    // Automatically refresh the access token before it expires
    autoRefreshToken: true,
    // Persist session across app restarts
    persistSession: true,
    // MUST be false in React Native — there is no URL bar to detect OAuth redirects
    detectSessionInUrl: false,
  },
});
