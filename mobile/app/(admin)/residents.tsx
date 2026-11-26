import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/lib/auth/AuthContext';
import { fetchAdminResidents } from '@/lib/api/admin';
import {
  getResidentAgreementUrl,
  adminVerifyResidentMembership,
  adminRevokeResidentMembership,
  adminRejectResidentMembership,
} from '@/lib/api/verification';
import { useAdminMembershipsRealtime } from '@/lib/realtime/useMembershipRealtime';
import { useNetworkRecovery } from '@/lib/realtime/useNetworkRecovery';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { getInitials } from '@/lib/utils';
import type { Resident } from '@/lib/types';

export default function AdminResidentsScreen() {
  const { profile } = useAuth();
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'verified' | 'unverified'>('all');
  const [actionId, setActionId] = useState<string | null>(null);

  const loadResidents = useCallback(async () => {
    if (!profile?.societyId) return;
    const res = await fetchAdminResidents(profile.societyId);
    if (res.data) {
      setResidents(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadResidents();
  }, [loadResidents]);

  // Realtime subscription: updates automatically when any resident submits an agreement or is updated
  useAdminMembershipsRealtime({
    societyId: profile?.societyId,
    onChange: loadResidents,
  });

  useNetworkRecovery(loadResidents);

  const onRefresh = () => {
    setRefreshing(true);
    loadResidents();
  };

  const handleViewAgreement = async (resident: Resident) => {
    const docPath = resident.agreementPath || resident.id;
    try {
      const res = await getResidentAgreementUrl(docPath);
      if (!res.success || !res.url) {
        Alert.alert(
          'Document Not Found',
          res.error || 'No uploaded agreement PDF found for this resident in storage.'
        );
        return;
      }
      await WebBrowser.openBrowserAsync(res.url);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to view agreement.';
      Alert.alert('Error', message);
    }
  };

  const handleVerify = (resident: Resident) => {
    if (!resident.membershipId || !profile?.id) return;

    Alert.alert(
      'Verify Resident',
      `Approve official verification for ${resident.name} (${resident.flat})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Verify',
          onPress: async () => {
            setActionId(resident.id);
            const res = await adminVerifyResidentMembership(resident.membershipId!, profile.id);
            setActionId(null);
            if (res.error) {
              Alert.alert('Error', res.error);
              return;
            }
            Alert.alert('Resident Verified', `${resident.name} has been verified successfully.`);
            loadResidents();
          },
        },
      ]
    );
  };

  const handleRevoke = (resident: Resident) => {
    if (!resident.membershipId) return;

    Alert.alert(
      'Revoke Verification',
      `Are you sure you want to revoke verified document status for ${resident.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: async () => {
            setActionId(resident.id);
            const res = await adminRevokeResidentMembership(resident.membershipId!);
            setActionId(null);
            if (res.error) {
              Alert.alert('Error', res.error);
              return;
            }
            loadResidents();
          },
        },
      ]
    );
  };

  const handleReject = (resident: Resident) => {
    if (!resident.membershipId) return;

    Alert.alert(
      'Deactivate Resident',
      `Deactivate membership application for ${resident.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            setActionId(resident.id);
            const res = await adminRejectResidentMembership(resident.membershipId!);
            setActionId(null);
            if (res.error) {
              Alert.alert('Error', res.error);
              return;
            }
            loadResidents();
          },
        },
      ]
    );
  };

  const filtered = residents.filter((r) => {
    const q = search.toLowerCase().trim();
    const matchSearch =
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.flat.toLowerCase().includes(q) ||
      r.mobile.includes(q);

    if (!matchSearch) return false;

    if (filterTab === 'pending') return r.verificationStatus === 'pending';
    if (filterTab === 'verified') return r.verificationStatus === 'verified';
    if (filterTab === 'unverified') return r.verificationStatus === 'unverified';
    return true;
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Resident Directory</Text>
        <Text style={styles.headerSubtitle}>Member registry, verification & agreements</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, flat, mobile..."
          placeholderTextColor={Colors.inputPlaceholder}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={Colors.textMuted} />
          </Pressable>
        )}
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        <Pressable
          style={[styles.tabBtn, filterTab === 'all' && styles.tabBtnActive]}
          onPress={() => setFilterTab('all')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'all' && styles.tabBtnTextActive]}>
            All ({residents.length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, filterTab === 'pending' && styles.tabBtnActive]}
          onPress={() => setFilterTab('pending')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'pending' && styles.tabBtnTextActive]}>
            Pending ({residents.filter((r) => r.verificationStatus === 'pending').length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, filterTab === 'verified' && styles.tabBtnActive]}
          onPress={() => setFilterTab('verified')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'verified' && styles.tabBtnTextActive]}>
            Verified ({residents.filter((r) => r.verificationStatus === 'verified').length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, filterTab === 'unverified' && styles.tabBtnActive]}
          onPress={() => setFilterTab('unverified')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'unverified' && styles.tabBtnTextActive]}>
            Unverified
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No residents found"
          description={
            search
              ? 'No resident profiles match your search.'
              : filterTab === 'pending'
              ? 'No residents pending verification at this time.'
              : 'No residents registered in this society yet.'
          }
          icon="people-outline"
        />
      ) : (
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
        >
          {filtered.map((item) => {
            const isVerified = item.verificationStatus === 'verified';
            const isPending = item.verificationStatus === 'pending';
            const isActing = actionId === item.id;
            const initials = getInitials(item.name);

            return (
              <Card key={item.id} style={styles.residentCard}>
                <View style={styles.cardTopRow}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials}</Text>
                  </View>

                  <View style={styles.residentInfo}>
                    <View style={styles.nameRow}>
                      <Text style={styles.residentName}>{item.name}</Text>
                      {isVerified && (
                        <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
                      )}
                    </View>
                    <Text style={styles.flatText}>{item.flat}</Text>
                    <Text style={styles.mobileText}>{item.mobile}</Text>
                  </View>

                  <Badge
                    label={isVerified ? 'Verified' : isPending ? 'Pending' : 'Unverified'}
                    variant={isVerified ? 'success' : isPending ? 'warning' : 'neutral'}
                    size="sm"
                  />
                </View>

                {/* Verification Actions */}
                <View style={styles.actionRow}>
                  <Button
                    title="View PDF"
                    variant="outline"
                    size="sm"
                    onPress={() => handleViewAgreement(item)}
                    icon={<Ionicons name="document-text-outline" size={14} color={Colors.textPrimary} />}
                    style={{ flex: 1 }}
                  />

                  {isPending && (
                    <Button
                      title={isActing ? 'Verifying...' : 'Verify'}
                      size="sm"
                      onPress={() => handleVerify(item)}
                      disabled={isActing}
                      icon={<Ionicons name="shield-checkmark" size={14} color={Colors.textOnPrimary} />}
                      style={{ flex: 1 }}
                    />
                  )}

                  {isVerified && (
                    <Button
                      title="Revoke"
                      variant="outline"
                      size="sm"
                      onPress={() => handleRevoke(item)}
                      disabled={isActing}
                      style={{ flex: 0.8 }}
                    />
                  )}

                  {!isVerified && !isPending && (
                    <Button
                      title="Deactivate"
                      variant="outline"
                      size="sm"
                      onPress={() => handleReject(item)}
                      disabled={isActing}
                      style={{ flex: 1 }}
                    />
                  )}
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: { marginRight: 8 },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.inputText,
    paddingVertical: 0,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  tabBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tabBtnText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  tabBtnTextActive: { color: Colors.textOnPrimary },
  container: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  residentCard: { marginBottom: 12, padding: 16 },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '800', color: Colors.textOnPrimary },
  residentInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  residentName: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  flatText: { fontSize: 12, color: Colors.primaryLight, fontWeight: '600', marginTop: 2 },
  mobileText: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 12,
  },
});
