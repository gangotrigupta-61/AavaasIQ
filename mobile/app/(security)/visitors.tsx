import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchSecurityVisitors,
  updateVisitorStatus,
  createSecurityVisitor,
} from '@/lib/api/visitors';
import { useSecurityVisitorsRealtime } from '@/lib/realtime/useVisitorsRealtime';
import type { Visitor } from '@/lib/types';
import type { VisitorStatus } from '@/lib/supabase/types';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { getInitials } from '@/lib/utils';

type FilterStatus = 'all' | Visitor['status'];

const statusConfig: Record<
  Visitor['status'],
  { label: string; variant: 'info' | 'warning' | 'success' | 'neutral' | 'error'; next?: Visitor['status']; nextLabel?: string }
> = {
  expected: { label: 'Expected', variant: 'info', next: 'approved', nextLabel: 'Approve Entry' },
  approved: { label: 'Approved', variant: 'warning', next: 'inside', nextLabel: 'Mark Inside' },
  inside: { label: 'Inside', variant: 'success', next: 'exited', nextLabel: 'Mark Exited' },
  exited: { label: 'Exited', variant: 'neutral' },
  rejected: { label: 'Rejected', variant: 'error' },
};

export default function SecurityVisitorsScreen() {
  const { profile } = useAuth();
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  // Walk-in modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [formName, setFormName] = useState('');
  const [formFlat, setFormFlat] = useState('');
  const [formBlock, setFormBlock] = useState('');
  const [formResident, setFormResident] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPurpose, setFormPurpose] = useState<'guest' | 'delivery' | 'service' | 'cab' | 'other'>('guest');
  const [submitting, setSubmitting] = useState(false);

  const loadVisitors = useCallback(async () => {
    if (!profile?.societyId) {
      setLoading(false);
      return;
    }

    const res = await fetchSecurityVisitors(profile.societyId);
    if (res.data) {
      setVisitors(res.data);
    }
    setLoading(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadVisitors();
  }, [loadVisitors]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadVisitors();
    setRefreshing(false);
  }, [loadVisitors]);

  useSecurityVisitorsRealtime({
    societyId: profile?.societyId,
    onInsert: (row) => {
      Alert.alert('New Visitor', `New visitor pre-registered: ${row.visitor_name}`);
      loadVisitors();
    },
    onUpdate: () => {
      loadVisitors();
    },
  });

  const advanceStatus = async (visitorId: string, next: Visitor['status']) => {
    if (!profile?.societyId) return;
    setActionInProgress(visitorId);
    try {
      const res = await updateVisitorStatus(visitorId, profile.societyId, next as VisitorStatus);
      if (res.error) {
        Alert.alert('Error', res.error);
        return;
      }
      setVisitors((prev) =>
        prev.map((v) => (v.id === visitorId ? { ...v, status: next } : v))
      );
      Alert.alert('Updated', `Visitor status updated to ${next}.`);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update visitor');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleCreateWalkin = async () => {
    if (!formName.trim() || !formFlat.trim()) {
      Alert.alert('Missing Fields', 'Visitor name and flat number are required.');
      return;
    }

    if (!profile?.societyId) return;

    setSubmitting(true);
    try {
      const res = await createSecurityVisitor(
        {
          name: formName.trim(),
          flatNo: formFlat.trim(),
          block: formBlock.trim() || undefined,
          residentName: formResident.trim() || undefined,
          purpose: formPurpose,
          phone: formPhone.trim() || undefined,
        },
        profile.societyId
      );

      if (res.error) {
        Alert.alert('Error', res.error);
        return;
      }

      Alert.alert('Success', 'Walk-in visitor registered and marked Inside.');
      setModalVisible(false);
      setFormName('');
      setFormFlat('');
      setFormBlock('');
      setFormResident('');
      setFormPhone('');
      setFormPurpose('guest');
      loadVisitors();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to register visitor');
    } finally {
      setSubmitting(false);
    }
  };

  const counts: Record<Visitor['status'], number> = {
    expected: visitors.filter((v) => v.status === 'expected').length,
    approved: visitors.filter((v) => v.status === 'approved').length,
    inside: visitors.filter((v) => v.status === 'inside').length,
    exited: visitors.filter((v) => v.status === 'exited').length,
    rejected: visitors.filter((v) => v.status === 'rejected').length,
  };

  const filtered = visitors.filter((v) => {
    const q = search.toLowerCase();
    const matchesSearch =
      v.name.toLowerCase().includes(q) ||
      v.flatNo.toLowerCase().includes(q) ||
      v.residentName.toLowerCase().includes(q) ||
      (v.passCode && v.passCode.includes(q));
    const matchesStatus = filterStatus === 'all' || v.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Visitor Log</Text>
            <Text style={styles.subtitle}>
              Gate 1 · {profile?.societyName || 'AavaasIQ'}
            </Text>
          </View>
          <Button
            title="Add Walk-in"
            size="sm"
            onPress={() => setModalVisible(true)}
            icon={<Ionicons name="add" size={16} color={Colors.textOnPrimary} />}
          />
        </View>

        {/* 4 Stat Tiles */}
        <View style={styles.statTilesRow}>
          {[
            { key: 'expected', label: 'Expected', count: counts.expected, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.1)' },
            { key: 'approved', label: 'Approved', count: counts.approved, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' },
            { key: 'inside', label: 'Inside', count: counts.inside, color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' },
            { key: 'exited', label: 'Exited', count: counts.exited, color: '#94a3b8', bg: 'rgba(100, 116, 139, 0.1)' },
          ].map((s) => {
            const active = filterStatus === s.key;
            return (
              <Pressable
                key={s.key}
                style={[
                  styles.statTile,
                  { backgroundColor: s.bg },
                  active && { borderColor: s.color, borderWidth: 2 },
                ]}
                onPress={() => setFilterStatus(filterStatus === s.key ? 'all' : (s.key as FilterStatus))}
              >
                <Text style={[styles.statTileNum, { color: s.color }]}>{s.count}</Text>
                <Text style={styles.statTileLabel}>{s.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Search Input */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={Colors.textMuted} style={styles.searchIcon} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search visitor, flat, or passcode..."
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={Colors.textMuted} />
            </Pressable>
          )}
        </View>

        {/* Filter Chips */}
        <View style={styles.filterTabs}>
          {(['all', 'expected', 'approved', 'inside', 'exited'] as const).map((s) => {
            const active = filterStatus === s;
            const count = s === 'all' ? visitors.length : counts[s];
            return (
              <Pressable
                key={s}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilterStatus(s)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {s === 'all' ? `All (${count})` : `${s.charAt(0).toUpperCase() + s.slice(1)} (${count})`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Visitor Cards List */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading visitors...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No visitors found"
            description="No visitor records match the current filter or search."
            icon="people-outline"
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((v) => {
              const sc = statusConfig[v.status] || statusConfig.expected;
              const isActing = actionInProgress === v.id;

              return (
                <Card key={v.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarText}>{getInitials(v.name)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleRow}>
                        <Text style={styles.visitorName}>{v.name}</Text>
                        <Badge label={sc.label} variant={sc.variant} size="sm" />
                      </View>
                      <Text style={styles.flatText}>
                        Flat {v.flatNo} ({v.residentName}) · {v.purpose}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    {v.passCode && (
                      <View style={styles.passBox}>
                        <Ionicons name="key-outline" size={13} color={Colors.primary} />
                        <Text style={styles.passText}>{v.passCode}</Text>
                      </View>
                    )}
                    {v.phone && (
                      <View style={styles.metaItem}>
                        <Ionicons name="call-outline" size={13} color={Colors.textMuted} />
                        <Text style={styles.metaText}>{v.phone}</Text>
                      </View>
                    )}
                    {v.expectedAt && (
                      <View style={styles.metaItem}>
                        <Ionicons name="time-outline" size={13} color={Colors.textMuted} />
                        <Text style={styles.metaText}>
                          {new Date(v.expectedAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Advance Status Button */}
                  {sc.next && sc.nextLabel && (
                    <Button
                      title={isActing ? 'Updating...' : sc.nextLabel}
                      size="sm"
                      onPress={() => advanceStatus(v.id, sc.next!)}
                      disabled={isActing}
                      style={{ marginTop: 8 }}
                      icon={<Ionicons name="arrow-forward-circle-outline" size={16} color={Colors.textOnPrimary} />}
                    />
                  )}
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add Walk-in Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Register Walk-in Visitor</Text>
                <Pressable onPress={() => setModalVisible(false)} hitSlop={8}>
                  <Ionicons name="close" size={22} color={Colors.textSecondary} />
                </Pressable>
              </View>

              <Input
                label="Visitor Name *"
                value={formName}
                onChangeText={setFormName}
                placeholder="e.g. Ravi Kumar"
              />

              <Input
                label="Flat Number *"
                value={formFlat}
                onChangeText={setFormFlat}
                placeholder="e.g. 204 or A-204"
              />

              <Input
                label="Block / Wing"
                value={formBlock}
                onChangeText={setFormBlock}
                placeholder="e.g. A (optional)"
              />

              <Input
                label="Resident Name"
                value={formResident}
                onChangeText={setFormResident}
                placeholder="e.g. Rahul Sharma (optional)"
              />

              <Input
                label="Phone Number"
                value={formPhone}
                onChangeText={setFormPhone}
                placeholder="e.g. 9876543210 (optional)"
                keyboardType="phone-pad"
              />

              <Text style={styles.inputLabel}>Purpose</Text>
              <View style={styles.purposeRow}>
                {(['guest', 'delivery', 'service', 'cab', 'other'] as const).map((p) => {
                  const active = formPurpose === p;
                  return (
                    <Pressable
                      key={p}
                      style={[styles.purposeChip, active && styles.purposeChipActive]}
                      onPress={() => setFormPurpose(p)}
                    >
                      <Text style={[styles.purposeChipText, active && styles.purposeChipTextActive]}>
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.modalBtnRow}>
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={() => setModalVisible(false)}
                  style={{ flex: 1 }}
                  disabled={submitting}
                />
                <Button
                  title={submitting ? 'Registering...' : 'Mark Inside'}
                  onPress={handleCreateWalkin}
                  style={{ flex: 1 }}
                  disabled={submitting}
                />
              </View>
            </View>
          </ScrollView>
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
  statTilesRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  statTile: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statTileNum: {
    fontSize: 18,
    fontWeight: '800',
  },
  statTileLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  searchIcon: {
    position: 'absolute',
    left: 14,
    zIndex: 2,
  },
  searchInput: {
    flex: 1,
    paddingLeft: 40,
    marginBottom: 0,
  },
  filterTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.textOnPrimary,
  },
  loadingBox: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  list: {
    gap: 12,
  },
  card: {
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  visitorName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  flatText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  passBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(5, 150, 105, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  passText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  purposeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  purposeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceElevated,
  },
  purposeChipActive: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(5, 150, 105, 0.15)',
  },
  purposeChipText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  purposeChipTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
});
