import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { updateUserProfile } from '@/lib/api/profile';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getInitials } from '@/lib/utils';

export default function ProviderProfileScreen() {
  const { profile, signOut, refreshProfile } = useAuth();
  const { theme, resolvedScheme, setColorScheme } = useTheme();
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [fullNameInput, setFullNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!profile) return null;
  const initials = getInitials(profile.providerName || profile.fullName || 'Partner');

  const handleOpenEdit = () => {
    setFullNameInput(profile.fullName || '');
    setPhoneInput(profile.phone || '');
    setSaveError(null);
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!fullNameInput.trim()) {
      setSaveError('Name cannot be empty.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const res = await updateUserProfile(profile.id, {
        fullName: fullNameInput.trim(),
        phone: phoneInput.trim(),
      });

      if (!res.success) {
        setSaveError(res.error || 'Failed to update profile');
        return;
      }

      await refreshProfile();
      setEditModalVisible(false);
      Alert.alert('Success', 'Profile updated successfully.');
    } catch (err: any) {
      setSaveError(err.message || 'Error updating profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out from AavaasIQ Partner Portal?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Provider Profile</Text>
            <Text style={styles.subtitle}>Partner credentials and account details</Text>
          </View>
          <Button
            title="Edit"
            variant="outline"
            size="sm"
            onPress={handleOpenEdit}
            icon={<Ionicons name="create-outline" size={14} color={Colors.textPrimary} />}
          />
        </View>

        {/* Profile Avatar Card */}
        <View style={styles.profileHero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.name}>{profile.providerName || profile.fullName}</Text>
          {profile.providerCategory && (
            <Text style={styles.category}>{profile.providerCategory} Services</Text>
          )}
          <View style={styles.roleBadgeWrapper}>
            <Badge label="SERVICE PROVIDER" variant="warning" size="md" />
          </View>
        </View>

        {/* Details Card */}
        <Card style={styles.card}>
          <View style={styles.detailRow}>
            <Ionicons name="business-outline" size={18} color={Colors.textMuted} style={styles.rowIcon} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowLabel}>Registered Society</Text>
              <Text style={styles.rowValue}>{profile.societyName || 'All Societies'}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="call-outline" size={18} color={Colors.textMuted} style={styles.rowIcon} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowLabel}>Contact Phone</Text>
              <Text style={styles.rowValue}>{profile.phone || 'Not provided'}</Text>
            </View>
          </View>

          <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
            <Ionicons name="mail-outline" size={18} color={Colors.textMuted} style={styles.rowIcon} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowLabel}>Email Address</Text>
              <Text style={styles.rowValue}>{profile.email || 'Not provided'}</Text>
            </View>
          </View>
        </Card>

        {/* Preferences / Appearance */}
        <Card style={{ marginBottom: 20 }}>
          <Pressable
            style={styles.detailRow}
            onPress={() => setColorScheme(resolvedScheme === 'dark' ? 'light' : 'dark')}
            accessibilityLabel="Toggle Light and Dark Mode"
          >
            <Ionicons
              name={resolvedScheme === 'dark' ? 'moon-outline' : 'sunny-outline'}
              size={18}
              color={theme.primary}
              style={styles.rowIcon}
            />
            <View style={styles.rowTextCol}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>Appearance</Text>
              <Text style={[styles.rowValue, { color: theme.primary, fontWeight: '600' }]}>
                {resolvedScheme === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </Text>
            </View>
          </Pressable>
        </Card>

        {/* Sign Out Button */}
        <Pressable
          style={({ pressed }) => [styles.signOutButton, pressed && { opacity: 0.8 }]}
          onPress={handleSignOut}
        >
          <Ionicons name="log-out-outline" size={18} color={Colors.error} />
          <Text style={styles.signOutText}>Sign Out from Partner Portal</Text>
        </Pressable>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Provider Profile</Text>
              <Pressable onPress={() => setEditModalVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={Colors.textSecondary} />
              </Pressable>
            </View>

            {saveError && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.errorBoxText}>{saveError}</Text>
              </View>
            )}

            <Input
              label="Full Name"
              value={fullNameInput}
              onChangeText={setFullNameInput}
              placeholder="e.g. John Doe"
            />

            <Input
              label="Phone Number"
              value={phoneInput}
              onChangeText={setPhoneInput}
              placeholder="e.g. +91 9876543210"
              keyboardType="phone-pad"
            />

            <View style={styles.modalBtnRow}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setEditModalVisible(false)}
                style={{ flex: 1 }}
                disabled={saving}
              />
              <Button
                title={saving ? 'Saving...' : 'Save Changes'}
                onPress={handleSaveProfile}
                style={{ flex: 1 }}
                disabled={saving}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 2,
  },
  profileHero: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#b45309',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    color: Colors.textOnPrimary,
    fontSize: 28,
    fontWeight: '700',
  },
  name: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  category: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginBottom: 10,
  },
  roleBadgeWrapper: {
    marginTop: 2,
  },
  card: {
    marginBottom: 24,
    padding: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  rowIcon: {
    marginRight: 12,
  },
  rowTextCol: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '500',
  },
  rowValue: {
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: '600',
    marginTop: 2,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.error,
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
  },
  signOutText: {
    color: Colors.error,
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  errorBoxText: {
    fontSize: 12,
    color: Colors.error,
    flex: 1,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
});
