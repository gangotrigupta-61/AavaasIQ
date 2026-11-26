import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '@/lib/theme/ThemeContext';

export type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  style?: ViewStyle;
}

export function Badge({ label, variant = 'neutral', size = 'sm', style }: BadgeProps) {
  const { resolvedScheme } = useTheme();
  const isDark = resolvedScheme === 'dark';

  const variantStyles = isDark
    ? {
        success: { bg: '#052e16', text: '#4ade80', border: '#14532d' },
        warning: { bg: '#2e1903', text: '#fbbf24', border: '#78350f' },
        error:   { bg: '#310b0b', text: '#f87171', border: '#7f1d1d' },
        info:    { bg: '#0b214a', text: '#60a5fa', border: '#1e3a8a' },
        neutral: { bg: '#1f2937', text: '#9ca3af', border: '#374151' },
      }[variant]
    : {
        success: { bg: '#f0fdf4', text: '#15803d', border: '#bbf7d0' },
        warning: { bg: '#fffbeb', text: '#b45309', border: '#fde68a' },
        error:   { bg: '#fef2f2', text: '#b91c1c', border: '#fecaca' },
        info:    { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' },
        neutral: { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
      }[variant];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: variantStyles.bg, borderColor: variantStyles.border },
        size === 'md' && styles.badgeMd,
        style,
      ]}
    >
      <Text style={[styles.text, { color: variantStyles.text }, size === 'md' && styles.textMd]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeMd: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
    textTransform: 'capitalize',
  },
  textMd: {
    fontSize: 12,
  },
});
