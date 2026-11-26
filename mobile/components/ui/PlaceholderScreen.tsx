/**
 * AavaasIQ Mobile — Placeholder Screen
 *
 * Used for Phase 3 tab shells. Fully theme-aware.
 */

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';

export type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface PlaceholderScreenProps {
  title: string;
  description: string;
  icon: string;
  phase?: string;
}

export function PlaceholderScreen({
  title,
  description,
  icon,
  phase = 'Phase 4',
}: PlaceholderScreenProps) {
  const { profile, signOut } = useAuth();
  const { theme, colors } = useTheme();

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={styles.content}
    >
      {/* Top bar with role badge */}
      <View style={styles.topBar}>
        <View style={[styles.roleBadge, { backgroundColor: theme.primary }]}>
          <Text style={[styles.roleBadgeText, { color: theme.textOnPrimary }]}>
            {profile?.role?.toUpperCase() ?? 'LOADING'}
          </Text>
        </View>
        <Text style={[styles.societyName, { color: theme.textSub }]} numberOfLines={1}>
          {profile?.societyName ?? 'AavaasIQ'}
        </Text>
      </View>

      {/* Icon + Title */}
      <View style={[styles.iconContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {/* @ts-ignore — Ionicons accepts string names */}
        <Ionicons name={icon} size={52} color={theme.primary} />
      </View>
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.description, { color: theme.textSub }]}>{description}</Text>

      {/* Coming soon badge */}
      <View style={[styles.phaseBadge, { backgroundColor: theme.surfaceAlt }]}>
        <Ionicons name="time-outline" size={14} color={theme.textMuted} />
        <Text style={[styles.phaseBadgeText, { color: theme.textMuted }]}>Coming in {phase}</Text>
      </View>

      {/* User context card */}
      {profile && (
        <View style={[styles.userCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.userCardLabel, { color: theme.textMuted }]}>Signed in as</Text>
          <Text style={[styles.userCardName, { color: theme.text }]}>{profile.fullName}</Text>
          <Text style={[styles.userCardEmail, { color: theme.textSub }]}>{profile.email}</Text>
          {profile.flatNumber && (
            <Text style={[styles.userCardFlat, { color: theme.primary }]}>
              {profile.block ? `${profile.block}-${profile.flatNumber}` : `Flat ${profile.flatNumber}`}
            </Text>
          )}
        </View>
      )}

      {/* Sign out button */}
      <Pressable style={[styles.signOutButton, { borderColor: colors.error }]} onPress={signOut}>
        <Ionicons name="log-out-outline" size={18} color={colors.error} />
        <Text style={[styles.signOutText, { color: colors.error }]}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 48,
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  societyName: {
    fontSize: 13,
    flex: 1,
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
    marginBottom: 20,
  },
  phaseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 40,
  },
  phaseBadgeText: {
    fontSize: 12,
  },
  userCard: {
    width: '100%',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  userCardLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  userCardName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  userCardEmail: {
    fontSize: 13,
    marginBottom: 4,
  },
  userCardFlat: {
    fontSize: 12,
    fontWeight: '500',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderWidth: 1,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
