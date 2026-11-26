/**
 * Society Admin — Profile
 * Shows admin profile information from AuthContext.
 */

import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { Colors } from '@/constants/colors';
import { getInitials } from '@/lib/utils';

export default function AdminProfile() {
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const { theme, resolvedScheme, setColorScheme } = useTheme();
  if (!profile) return null;
  const initials = getInitials(profile.fullName || 'A');

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{profile.fullName}</Text>
        {profile.email && <Text style={styles.email}>{profile.email}</Text>}
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>SOCIETY ADMIN</Text>
        </View>
      </View>

      <View style={styles.card}>
        {profile.societyName && (
          <View style={styles.row}>
            <Ionicons name="business-outline" size={18} color={Colors.textMuted} style={styles.rowIcon} />
            <Text style={styles.rowLabel}>Society</Text>
            <Text style={styles.rowValue}>{profile.societyName}</Text>
          </View>
        )}
        {profile.phone && (
          <View style={styles.row}>
            <Ionicons name="call-outline" size={18} color={Colors.textMuted} style={styles.rowIcon} />
            <Text style={styles.rowLabel}>Phone</Text>
            <Text style={styles.rowValue}>{profile.phone}</Text>
          </View>
        )}
        <View style={styles.row}>
          <Ionicons name="shield-checkmark-outline" size={18} color={Colors.textMuted} style={styles.rowIcon} />
          <Text style={styles.rowLabel}>Access Level</Text>
          <Text style={[styles.rowValue, { color: '#8b5cf6' }]}>Full Administrative</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Pressable
          style={styles.row}
          onPress={() => router.push('/(admin)/maintenance' as any)}
        >
          <Ionicons name="receipt-outline" size={18} color={Colors.info} style={styles.rowIcon} />
          <Text style={styles.rowLabel}>Maintenance Billing</Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          style={[styles.row, { borderBottomWidth: 0 }]}
          onPress={() => router.push('/(admin)/analytics' as any)}
        >
          <Ionicons name="stats-chart-outline" size={18} color="#a855f7" style={styles.rowIcon} />
          <Text style={styles.rowLabel}>Analytics & Trends</Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.card}>
        <Pressable
          style={[styles.row, { borderBottomWidth: 0 }]}
          onPress={() => setColorScheme(resolvedScheme === 'dark' ? 'light' : 'dark')}
          accessibilityLabel="Toggle Light and Dark Mode"
        >
          <Ionicons
            name={resolvedScheme === 'dark' ? 'moon-outline' : 'sunny-outline'}
            size={18}
            color={theme.primary}
            style={styles.rowIcon}
          />
          <Text style={[styles.rowLabel, { color: theme.text }]}>Appearance</Text>
          <Text style={[styles.rowValue, { color: theme.primary, fontWeight: '600' }]}>
            {resolvedScheme === 'dark' ? 'Dark Mode' : 'Light Mode'}
          </Text>
        </Pressable>
      </View>

      <Pressable style={styles.signOutButton} onPress={signOut}>
        <Ionicons name="log-out-outline" size={18} color={Colors.error} />
        <Text style={styles.signOutText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  content: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 32 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: { color: Colors.textOnPrimary, fontSize: 28, fontWeight: '700' },
  name: { color: Colors.textPrimary, fontSize: 22, fontWeight: '700', marginBottom: 4 },
  email: { color: Colors.textSecondary, fontSize: 14, marginBottom: 10 },
  roleBadge: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  roleBadgeText: { color: Colors.textOnPrimary, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  rowIcon: { marginRight: 12 },
  rowLabel: { color: Colors.textSecondary, fontSize: 14, flex: 1 },
  rowValue: { color: Colors.textPrimary, fontSize: 14, fontWeight: '500' },
  phaseNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 24,
  },
  phaseText: { color: Colors.textMuted, fontSize: 12 },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  signOutText: { color: Colors.error, fontSize: 14, fontWeight: '500' },
});
