import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { getInitials } from '@/lib/utils';

export default function ResidentSettingsScreen() {
  const { profile, signOut } = useAuth();
  const { theme, resolvedScheme, setColorScheme } = useTheme();
  const initials = getInitials(profile?.fullName || 'Resident');

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out from AavaasIQ?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Settings</Text>
          <Text style={[styles.headerSubtitle, { color: theme.textSub }]}>App configuration, profile & security</Text>
        </View>

        {/* Profile Snapshot Card */}
        <Card style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.name, { color: theme.text }]}>{profile?.fullName || 'Resident'}</Text>
              <Text style={[styles.subtext, { color: theme.textSub }]}>{profile?.email || 'Authenticated Account'}</Text>
              <View style={styles.badgeRow}>
                <Badge label="Resident" variant="success" size="sm" />
                {profile?.flatNumber && (
                  <Badge
                    label={`${profile.block ? `Block ${profile.block}-` : 'Flat '}${profile.flatNumber}`}
                    variant="neutral"
                    size="sm"
                  />
                )}
              </View>
            </View>
          </View>
        </Card>

        {/* Preferences Section */}
        <Text style={[styles.sectionTitle, { color: theme.textSub }]}>App Preferences</Text>
        <Card style={styles.menuCard}>
          <Pressable
            style={styles.menuItem}
            onPress={() => setColorScheme(resolvedScheme === 'dark' ? 'light' : 'dark')}
            accessibilityLabel="Toggle Light or Dark Mode"
          >
            <Ionicons
              name={resolvedScheme === 'dark' ? 'moon-outline' : 'sunny-outline'}
              size={20}
              color={theme.primary}
              style={styles.menuIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: theme.text }]}>Theme</Text>
              <Text style={[styles.menuSubtitle, { color: theme.textSub }]}>
                {resolvedScheme === 'dark' ? 'Dark Mode (AavaasIQ Standard)' : 'Light Mode (Clean White)'}
              </Text>
            </View>
            <Badge
              label={resolvedScheme === 'dark' ? 'Dark Mode' : 'Light Mode'}
              variant={resolvedScheme === 'dark' ? 'neutral' : 'success'}
              size="sm"
            />
          </Pressable>

          <View style={styles.menuItem}>
            <Ionicons name="notifications-outline" size={20} color={Colors.primary} style={styles.menuIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>In-App Notifications</Text>
              <Text style={styles.menuSubtitle}>Gate approvals & maintenance announcements</Text>
            </View>
            <Badge label="Active" variant="success" size="sm" />
          </View>

          <View style={[styles.menuItem, { borderBottomWidth: 0 }]}>
            <Ionicons name="shield-outline" size={20} color={Colors.primary} style={styles.menuIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Session Security</Text>
              <Text style={styles.menuSubtitle}>Encrypted hardware storage (SecureStore)</Text>
            </View>
            <Badge label="Encrypted" variant="info" size="sm" />
          </View>
        </Card>

        {/* Society Info Section */}
        <Text style={styles.sectionTitle}>Society & Building</Text>
        <Card style={styles.menuCard}>
          <View style={styles.menuItem}>
            <Ionicons name="business-outline" size={20} color={Colors.textMuted} style={styles.menuIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Society Name</Text>
              <Text style={styles.menuValue}>{profile?.societyName || 'AavaasIQ Community'}</Text>
            </View>
          </View>

          <View style={[styles.menuItem, { borderBottomWidth: 0 }]}>
            <Ionicons name="document-text-outline" size={20} color={Colors.textMuted} style={styles.menuIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Membership Status</Text>
              <Text style={styles.menuValue}>{profile?.membershipStatus || 'Active'}</Text>
            </View>
          </View>
        </Card>

        {/* About App */}
        <Text style={styles.sectionTitle}>About</Text>
        <Card style={styles.menuCard}>
          <View style={styles.menuItem}>
            <Ionicons name="information-circle-outline" size={20} color={Colors.textMuted} style={styles.menuIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>AavaasIQ Mobile</Text>
              <Text style={styles.menuSubtitle}>Version 0.1.0 · Expo SDK 57</Text>
            </View>
          </View>
        </Card>

        {/* Sign Out Button */}
        <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={18} color={Colors.error} />
          <Text style={styles.signOutText}>Sign Out from Account</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.bg },
  container: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  header: { marginBottom: 20 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  profileCard: { marginBottom: 24, padding: 16 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: Colors.textOnPrimary },
  profileInfo: { flex: 1 },
  name: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },
  subtext: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 10,
    marginTop: 8,
  },
  menuCard: { marginBottom: 20, padding: 0, overflow: 'hidden' },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  menuIcon: { marginRight: 14 },
  menuTitle: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  menuSubtitle: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  menuValue: { fontSize: 13, color: Colors.textPrimary, fontWeight: '500', marginTop: 2 },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.error,
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
    marginTop: 10,
  },
  signOutText: { fontSize: 14, fontWeight: '600', color: Colors.error },
});
