/**
 * AavaasIQ Mobile — AppHeader
 *
 * Shared responsive top bar for all role-based screens.
 *
 * Design decisions:
 * - Logo on left: the actual Logo.png asset inside an overflow clip
 * - Title in center: role + screen name
 * - Right: optional icon actions + integrated theme toggle
 * - Fully theme-aware: adapts to Light (default) and Dark modes
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Pressable,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme/ThemeContext';

const LOGO = require('@/assets/images/Logo.png');

export interface HeaderAction {
  /** Ionicons name or any React node */
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
}

interface AppHeaderProps {
  /** Page/screen title shown below logo row on mobile */
  title?: string;
  /** Optional subtitle (e.g. society name or role) */
  subtitle?: string;
  /** Right-side action buttons */
  actions?: HeaderAction[];
  /** Override container style */
  style?: ViewStyle;
  /** If true, show the AavaasIQ wordmark logo. Default true. */
  showLogo?: boolean;
  /** If true, adds top safe-area inset to the header. Default false. */
  applySafeArea?: boolean;
  /** If false, hides the integrated theme toggle button. Default false (shown). */
  hideThemeToggle?: boolean;
}

export function AppHeader({
  title,
  subtitle,
  actions = [],
  style,
  showLogo = true,
  applySafeArea = false,
  hideThemeToggle = false,
}: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  const { theme, resolvedScheme, setColorScheme } = useTheme();
  const topPad = applySafeArea ? insets.top + 8 : 8;

  const toggleTheme = () => {
    setColorScheme(resolvedScheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <View
      style={[
        s.container,
        {
          backgroundColor: theme.navBg,
          borderBottomColor: theme.navBorder,
          paddingTop: topPad,
        },
        style,
      ]}
    >
      {/* ── Main row: Logo + Actions ───────────────────────────────── */}
      <View style={s.mainRow}>
        {/* Logo */}
        {showLogo && (
          <View style={s.logoClip} accessibilityLabel="AavaasIQ">
            <Image
              source={LOGO}
              style={s.logoImg}
              resizeMode="cover"
            />
          </View>
        )}

        <View style={s.spacer} />

        {/* Right actions + Theme toggle */}
        <View style={s.actionsRow}>
          {actions.map((action, i) => (
            <Pressable
              key={i}
              onPress={action.onPress}
              style={({ pressed }) => [
                s.actionBtn,
                { backgroundColor: theme.surfaceAlt, borderColor: theme.border, borderWidth: 1 },
                pressed && s.pressed,
              ]}
              accessibilityLabel={action.accessibilityLabel}
              hitSlop={6}
            >
              {action.icon}
            </Pressable>
          ))}

          {!hideThemeToggle && (
            <Pressable
              onPress={toggleTheme}
              style={({ pressed }) => [
                s.actionBtn,
                { backgroundColor: theme.surfaceAlt, borderColor: theme.border, borderWidth: 1 },
                pressed && s.pressed,
              ]}
              accessibilityLabel={`Switch to ${resolvedScheme === 'dark' ? 'light' : 'dark'} mode`}
              hitSlop={6}
            >
              <Ionicons
                name={resolvedScheme === 'dark' ? 'sunny-outline' : 'moon-outline'}
                size={18}
                color={theme.text}
              />
            </Pressable>
          )}
        </View>
      </View>

      {/* ── Title row (below logo row) ─────────────────────────────── */}
      {(title || subtitle) && (
        <View style={s.titleRow}>
          {title && (
            <Text style={[s.title, { color: theme.text }]} numberOfLines={1}>
              {title}
            </Text>
          )}
          {subtitle && (
            <Text style={[s.subtitle, { color: theme.textSub }]} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
  },
  logoClip: {
    width: 110,
    height: 28,
    overflow: 'hidden',
    borderRadius: 2,
  },
  logoImg: {
    width: 110,
    height: 29,
  },
  spacer: { flex: 1 },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.75 },
  titleRow: {
    marginTop: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
});
