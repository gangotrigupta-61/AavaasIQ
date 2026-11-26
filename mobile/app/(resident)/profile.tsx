import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/lib/auth/AuthContext';
import { updateUserProfile } from '@/lib/api/profile';
import {
  uploadResidentAgreementFile,
  getResidentAgreementUrl,
  MAX_PDF_BYTES,
} from '@/lib/api/verification';
import { useResidentMembershipRealtime } from '@/lib/realtime/useMembershipRealtime';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useRouter } from 'expo-router';
import { getInitials } from '@/lib/utils';

export default function ResidentProfileScreen() {
  const router = useRouter();
  const { profile, signOut, refreshProfile } = useAuth();

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [fullNameInput, setFullNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Agreement upload & view states
  const [uploading, setUploading] = useState(false);
  const [viewingDocument, setViewingDocument] = useState(false);

  // Realtime subscription: updates immediately when admin verifies or modifies membership
  const handleMembershipChange = useCallback(() => {
    refreshProfile();
  }, [refreshProfile]);

  useResidentMembershipRealtime({
    userId: profile?.id,
    onUpdate: handleMembershipChange,
  });

  if (!profile) return null;

  const initials = getInitials(profile.fullName || 'Resident');
  const flatDisplay = profile.block
    ? `${profile.block}-${profile.flatNumber || ''}`
    : profile.flatNumber
    ? `Flat ${profile.flatNumber}`
    : 'Not assigned';

  const isVerified = profile.verificationStatus === 'verified';
  const isPending = profile.verificationStatus === 'pending';
  const hasAgreement = Boolean(profile.agreementPath || isPending || isVerified);

  const handleOpenEdit = () => {
    setFullNameInput(profile.fullName || '');
    setPhoneInput(profile.phone || '');
    setSaveError(null);
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!fullNameInput.trim()) {
      setSaveError('Full name cannot be empty.');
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
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error updating profile';
      setSaveError(message);
    } finally {
      setSaving(false);
    }
  };

  const handlePickAndUploadAgreement = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];

      // Validate file type
      const isPdf =
        asset.name.toLowerCase().endsWith('.pdf') ||
        asset.mimeType?.toLowerCase() === 'application/pdf';

      if (!isPdf) {
        Alert.alert('Invalid Document', 'Only PDF files are accepted as agreement documents.');
        return;
      }

      // Validate file size
      if (asset.size !== undefined && asset.size > MAX_PDF_BYTES) {
        Alert.alert('File Too Large', 'Agreement PDF must be smaller than 10 MB.');
        return;
      }

      if (asset.size !== undefined && asset.size === 0) {
        Alert.alert('Empty File', 'The selected file appears to be empty.');
        return;
      }

      setUploading(true);

      const res = await uploadResidentAgreementFile(profile.id, {
        uri: asset.uri,
        name: asset.name,
        size: asset.size,
        mimeType: asset.mimeType,
      });

      if (!res.success) {
        Alert.alert('Upload Failed', res.error || 'Could not upload agreement document.');
        return;
      }

      await refreshProfile();
      Alert.alert(
        'Agreement Submitted',
        'Your agreement has been uploaded securely to the society registry. Society administrators will review and verify your profile.'
      );
    } catch (err: unknown) {
      console.error('[handlePickAndUploadAgreement] error:', err);
      const message = err instanceof Error ? err.message : 'Failed to select document.';
      Alert.alert('Error', message);
    } finally {
      setUploading(false);
    }
  };

  const handleViewAgreement = async () => {
    setViewingDocument(true);
    try {
      const res = await getResidentAgreementUrl(profile.agreementPath || profile.id);
      if (!res.success || !res.url) {
        Alert.alert(
          'Document Not Found',
          res.error || 'Could not retrieve agreement document from storage.'
        );
        return;
      }

      await WebBrowser.openBrowserAsync(res.url);
    } catch (err: unknown) {
      console.error('[handleViewAgreement] error:', err);
      const message = err instanceof Error ? err.message : 'Unable to view agreement.';
      Alert.alert('Error', message);
    } finally {
      setViewingDocument(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out from AavaasIQ?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.screenTitle}>Resident Profile</Text>
            <Text style={styles.screenSubtitle}>Official credentials and gate pass</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title="Settings"
              variant="outline"
              size="sm"
              onPress={() => router.push('/(resident)/settings' as any)}
              icon={<Ionicons name="settings-outline" size={14} color={Colors.textPrimary} />}
            />
            <Button
              title="Edit"
              variant="outline"
              size="sm"
              onPress={handleOpenEdit}
              icon={<Ionicons name="create-outline" size={14} color={Colors.textPrimary} />}
            />
          </View>
        </View>

        {/* Digital Society Pass Card */}
        <View style={styles.passCard}>
          <View style={styles.passHeader}>
            <View style={styles.passBrand}>
              <View style={styles.passLogoSquare}>
                <Ionicons name="shield-checkmark" size={16} color={Colors.primary} />
              </View>
              <Text style={styles.passBrandTitle}>AavaasIQ Pass</Text>
            </View>
            <Badge
              label={isVerified ? 'Verified' : isPending ? 'Pending' : 'Unverified'}
              variant={isVerified ? 'success' : isPending ? 'warning' : 'neutral'}
              size="sm"
            />
          </View>

          <View style={styles.passBody}>
            <View style={styles.passAvatar}>
              <Text style={styles.passAvatarText}>{initials}</Text>
            </View>
            <View style={styles.passUserInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.passName}>{profile.fullName || 'Resident Member'}</Text>
                {isVerified && (
                  <Ionicons name="checkmark-circle" size={16} color={Colors.primary} style={styles.verifiedCheck} />
                )}
              </View>
              <Text style={styles.passFlat}>{flatDisplay}</Text>
              <Text style={styles.passSociety}>{profile.societyName || 'AavaasIQ Community'}</Text>
            </View>
          </View>

          <View style={styles.passGrid}>
            <View style={styles.passGridItem}>
              <Text style={styles.passGridLabel}>MEMBERSHIP</Text>
              <Text style={styles.passGridVal}>{profile.membershipStatus || 'Active'}</Text>
            </View>
            <View style={styles.passGridItem}>
              <Text style={styles.passGridLabel}>BLOCK / WING</Text>
              <Text style={styles.passGridVal}>{profile.block ? `Block ${profile.block}` : 'Assigned'}</Text>
            </View>
          </View>

          <View style={styles.passQrFooter}>
            <View style={styles.qrInfo}>
              <Text style={styles.qrTitle}>Security Gate Pass</Text>
              <Text style={styles.qrSub}>Scan at barrier for entry verification</Text>
            </View>
            <View style={styles.qrBox}>
              <Ionicons name="qr-code-outline" size={28} color="#000" />
            </View>
          </View>
        </View>

        {/* ─── Phase 7: Resident Agreement & Verification Card ───────────────── */}
        <Card style={styles.verificationCard}>
          <View style={styles.sectionTitleRow}>
            <Ionicons
              name={isVerified ? 'shield-checkmark' : 'document-text-outline'}
              size={18}
              color={isVerified ? Colors.primary : Colors.warning}
            />
            <Text style={styles.sectionTitle}>Tenancy & Resident Agreement</Text>
          </View>

          <View style={styles.verificationStatusBox}>
            <View style={styles.statusRow}>
              <Text style={styles.statusHeading}>Status:</Text>
              <Badge
                label={isVerified ? 'Verified' : isPending ? 'Pending Verification' : 'Not Uploaded'}
                variant={isVerified ? 'success' : isPending ? 'warning' : 'neutral'}
              />
            </View>

            <Text style={styles.verificationDescription}>
              {isVerified
                ? 'Your agreement has been verified by the society administration. Your residence status is officially certified.'
                : isPending
                ? 'Your agreement PDF has been uploaded and is pending review by society administrators. You will be notified automatically.'
                : 'Upload your rental agreement or ownership deed (PDF, max 10 MB) to complete your official resident verification.'}
            </Text>
          </View>

          <View style={styles.agreementActionRow}>
            {hasAgreement && (
              <Button
                title={viewingDocument ? 'Opening...' : 'View Agreement'}
                variant="outline"
                size="sm"
                onPress={handleViewAgreement}
                disabled={viewingDocument || uploading}
                icon={<Ionicons name="eye-outline" size={15} color={Colors.textPrimary} />}
                style={{ flex: 1 }}
              />
            )}

            <Button
              title={
                uploading
                  ? 'Uploading...'
                  : hasAgreement
                  ? 'Replace PDF'
                  : 'Upload Agreement PDF'
              }
              variant={isVerified ? 'outline' : 'primary'}
              size="sm"
              onPress={handlePickAndUploadAgreement}
              disabled={uploading}
              icon={
                uploading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons
                    name="cloud-upload-outline"
                    size={15}
                    color={isVerified ? Colors.textPrimary : Colors.textOnPrimary}
                  />
                )
              }
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {/* Resident Details & Contacts Card */}
        <Card style={styles.detailsCard}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="person-outline" size={18} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Resident Details & Contacts</Text>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="call-outline" size={16} color={Colors.textMuted} style={styles.detailIcon} />
            <View style={styles.detailTextCol}>
              <Text style={styles.detailLabel}>Mobile Number</Text>
              <Text style={styles.detailVal}>{profile.phone || 'Not provided'}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="mail-outline" size={16} color={Colors.textMuted} style={styles.detailIcon} />
            <View style={styles.detailTextCol}>
              <Text style={styles.detailLabel}>Email Address</Text>
              <Text style={styles.detailVal}>{profile.email || 'Not provided'}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="business-outline" size={16} color={Colors.textMuted} style={styles.detailIcon} />
            <View style={styles.detailTextCol}>
              <Text style={styles.detailLabel}>Registered Society</Text>
              <Text style={styles.detailVal}>{profile.societyName || 'Not available'}</Text>
            </View>
          </View>

          <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
            <Ionicons name="home-outline" size={16} color={Colors.textMuted} style={styles.detailIcon} />
            <View style={styles.detailTextCol}>
              <Text style={styles.detailLabel}>Assigned Flat</Text>
              <Text style={styles.detailVal}>{flatDisplay}</Text>
            </View>
          </View>
        </Card>

        {/* Sign Out Action */}
        <Pressable
          style={({ pressed }) => [styles.signOutBtn, pressed && { opacity: 0.8 }]}
          onPress={handleSignOut}
        >
          <Ionicons name="log-out-outline" size={18} color={Colors.error} />
          <Text style={styles.signOutText}>Sign Out from AavaasIQ</Text>
        </Pressable>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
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
  screenTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  screenSubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 2,
  },
  passCard: {
    backgroundColor: '#111722',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  passHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    paddingBottom: 14,
    marginBottom: 16,
  },
  passBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passLogoSquare: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: 'rgba(5, 150, 105, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  passBrandTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.5,
  },
  passBody: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 14,
  },
  passAvatar: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  passAvatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textOnPrimary,
  },
  passUserInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  passName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  verifiedCheck: {
    marginTop: 1,
  },
  passFlat: {
    fontSize: 13,
    fontWeight: '600',
    color: '#10b981',
    marginTop: 2,
  },
  passSociety: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  passGrid: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#1e293b',
    paddingVertical: 12,
    marginBottom: 14,
  },
  passGridItem: {
    flex: 1,
  },
  passGridLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.8,
  },
  passGridVal: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e2e8f0',
    marginTop: 2,
  },
  passQrFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0c111a',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  qrInfo: {
    flex: 1,
  },
  qrTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  qrSub: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  qrBox: {
    width: 40,
    height: 40,
    backgroundColor: '#fff',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verificationCard: {
    marginBottom: 20,
    padding: 16,
  },
  verificationStatusBox: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statusHeading: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  verificationDescription: {
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textMuted,
  },
  agreementActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  detailsCard: {
    marginBottom: 20,
    padding: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  detailIcon: {
    marginRight: 12,
  },
  detailTextCol: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '500',
  },
  detailVal: {
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '600',
    marginTop: 2,
  },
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
    marginBottom: 20,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.error,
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
