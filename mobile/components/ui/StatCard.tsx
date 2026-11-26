import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@/lib/theme/ThemeContext';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  accentColor?: string;
  variant?: 'default' | 'success' | 'warning' | 'info';
  style?: StyleProp<ViewStyle>;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  accentColor,
  variant = 'default',
  style,
}: StatCardProps) {
  const { colors, theme, resolvedScheme } = useTheme();
  const isDark = resolvedScheme === 'dark';

  const resolvedColor =
    accentColor ||
    (variant === 'success'
      ? colors.success
      : variant === 'warning'
      ? colors.warning
      : variant === 'info'
      ? colors.info
      : colors.primary);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark ? theme.surface : '#ffffff',
          borderColor: isDark ? theme.borderLight : '#e2e8f0',
        },
        style,
      ]}
    >
      <View style={styles.header}>
        <Text
          style={[
            styles.title,
            { color: isDark ? colors.textSecondary : '#475569' },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {icon && <View style={styles.iconContainer}>{icon}</View>}
      </View>
      <Text
        style={[styles.value, { color: resolvedColor }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      {subtitle && (
        <Text
          style={[
            styles.subtitle,
            { color: isDark ? colors.textMuted : '#64748b' },
          ]}
          numberOfLines={1}
        >
          {subtitle}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 12,
    flex: 1,
    minWidth: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  iconContainer: {
    marginLeft: 4,
  },
  value: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 11,
    marginTop: 3,
    fontWeight: '500',
  },
});

