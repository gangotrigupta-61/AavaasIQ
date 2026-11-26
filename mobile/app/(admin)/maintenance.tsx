import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchAdminMaintenance,
  createAdminMaintenanceRecord,
  MobileMaintenanceRecord,
} from '@/lib/api/maintenance';
import { fetchAdminResidents } from '@/lib/api/admin';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency } from '@/lib/utils';
import type { Resident } from '@/lib/types';

export default function AdminMaintenanceScreen() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<MobileMaintenanceRecord[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'paid'>('all');

  // Create Bill Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!profile?.societyId) return;
    const [mRes, rRes] = await Promise.all([
      fetchAdminMaintenance(profile.societyId),
      fetchAdminResidents(profile.societyId),
    ]);
    if (mRes.data) setRecords(mRes.data);
    if (rRes.data) {
      setResidents(rRes.data);
      if (rRes.data.length > 0 && !selectedResidentId) {
        setSelectedResidentId(rRes.data[0].id);
      }
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId, selectedResidentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleCreateBill = async () => {
    if (!selectedResidentId) {
      setFormError('Please select a resident.');
      return;
    }
    if (!billTitle.trim()) {
      setFormError('Please enter a bill title / month.');
      return;
    }
    const amt = parseFloat(billAmount);
    if (isNaN(amt) || amt <= 0) {
      setFormError('Please enter a valid amount.');
      return;
    }
    if (!dueDate.trim()) {
      setFormError('Please enter a due date (e.g. YYYY-MM-DD).');
      return;
    }
    if (!profile?.societyId) return;

    setSubmitting(true);
    setFormError(null);

    const res = await createAdminMaintenanceRecord({
      societyId: profile.societyId,
      residentId: selectedResidentId,
      title: billTitle.trim(),
      amount: amt,
      dueDate: dueDate.trim(),
    });

    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setModalVisible(false);
    setBillTitle('');
    setBillAmount('');
    setDueDate('');
    loadData();
    Alert.alert('Bill Generated', 'The maintenance bill has been created successfully.');
  };

  const totalBilled = records.reduce((acc, curr) => acc + curr.amount, 0);
  const totalPaid = records
    .filter((r) => r.status === 'paid')
    .reduce((acc, curr) => acc + curr.amount, 0);
  const collectionRate = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;

  const filtered = records.filter((r) => {
    if (filterTab === 'pending') return r.status === 'pending' || r.status === 'overdue';
    if (filterTab === 'paid') return r.status === 'paid';
    return true;
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Maintenance Billing</Text>
          <Text style={styles.headerSubtitle}>Collections, billing & resident dues</Text>
        </View>
        <Button
          title="New Bill"
          size="sm"
          onPress={() => {
            const now = new Date();
            const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 10);
            setDueDate(nextMonth.toISOString().split('T')[0]);
            setBillTitle(`${now.toLocaleString('en-US', { month: 'long' })} Maintenance`);
            setBillAmount('2500');
            setFormError(null);
            setModalVisible(true);
          }}
          icon={<Ionicons name="add" size={16} color={Colors.textOnPrimary} />}
        />
      </View>

      {/* Metrics Card */}
      <View style={styles.metricContainer}>
        <Card style={styles.metricCard}>
          <View style={styles.metricRow}>
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>TOTAL BILLED</Text>
              <Text style={styles.metricValue}>{formatCurrency(totalBilled)}</Text>
            </View>
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>COLLECTED</Text>
              <Text style={[styles.metricValue, { color: Colors.primary }]}>
                {formatCurrency(totalPaid)}
              </Text>
            </View>
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>RATE</Text>
              <Text style={[styles.metricValue, { color: Colors.info }]}>{collectionRate}%</Text>
            </View>
          </View>
        </Card>
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        <Pressable
          style={[styles.tabBtn, filterTab === 'all' && styles.tabBtnActive]}
          onPress={() => setFilterTab('all')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'all' && styles.tabBtnTextActive]}>
            All ({records.length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, filterTab === 'pending' && styles.tabBtnActive]}
          onPress={() => setFilterTab('pending')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'pending' && styles.tabBtnTextActive]}>
            Pending ({records.filter((r) => r.status === 'pending' || r.status === 'overdue').length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, filterTab === 'paid' && styles.tabBtnActive]}
          onPress={() => setFilterTab('paid')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'paid' && styles.tabBtnTextActive]}>
            Paid ({records.filter((r) => r.status === 'paid').length})
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No bills found"
          description="No maintenance records match this view."
          icon="receipt-outline"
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
            const isPaid = item.status === 'paid';

            return (
              <Card key={item.id} style={styles.recordCard}>
                <View style={styles.recordTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.residentName}>
                      {item.residentName} · <Text style={styles.flatText}>{item.flat}</Text>
                    </Text>
                    <Text style={styles.billTitle}>{item.title}</Text>
                    <Text style={styles.dueDateText}>Due: {item.dueDate || 'N/A'}</Text>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.amountText}>{formatCurrency(item.amount)}</Text>
                    <View style={{ marginTop: 6 }}>
                      <Badge
                        label={isPaid ? 'Paid' : 'Pending'}
                        variant={isPaid ? 'success' : 'warning'}
                        size="sm"
                      />
                    </View>
                  </View>
                </View>

                {isPaid && item.paymentReference && (
                  <View style={styles.paidRow}>
                    <Ionicons name="checkmark-done" size={13} color={Colors.primary} />
                    <Text style={styles.paidRefText}>Ref: {item.paymentReference.slice(0, 20)}</Text>
                  </View>
                )}
              </Card>
            );
          })}
        </ScrollView>
      )}

      {/* Create Bill Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Generate Maintenance Bill</Text>
              <Pressable onPress={() => setModalVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={Colors.textSecondary} />
              </Pressable>
            </View>

            {formError && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.errorBoxText}>{formError}</Text>
              </View>
            )}

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
              <Text style={styles.fieldLabel}>Select Resident</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {residents.map((r) => (
                  <Pressable
                    key={r.id}
                    style={[styles.chip, selectedResidentId === r.id && styles.chipActive]}
                    onPress={() => setSelectedResidentId(r.id)}
                  >
                    <Text style={[styles.chipText, selectedResidentId === r.id && styles.chipTextActive]}>
                      {r.name} ({r.flat})
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Input
                label="Bill Title / Month"
                value={billTitle}
                onChangeText={setBillTitle}
                placeholder="e.g. October 2026 Maintenance"
              />

              <Input
                label="Amount (INR ₹)"
                value={billAmount}
                onChangeText={setBillAmount}
                placeholder="2500"
                keyboardType="numeric"
              />

              <Input
                label="Due Date (YYYY-MM-DD)"
                value={dueDate}
                onChangeText={setDueDate}
                placeholder="2026-11-10"
              />
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setModalVisible(false)}
                disabled={submitting}
                style={{ flex: 1 }}
              />
              <Button
                title={submitting ? 'Creating...' : 'Create Bill'}
                onPress={handleCreateBill}
                disabled={submitting}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  metricContainer: { paddingHorizontal: 20, marginBottom: 12 },
  metricCard: { padding: 14 },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metricCol: { alignItems: 'center', flex: 1 },
  metricLabel: { fontSize: 10, fontWeight: '700', color: Colors.textMuted, letterSpacing: 0.5 },
  metricValue: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary, marginTop: 4 },
  tabsRow: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 12, gap: 8 },
  tabBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tabBtnText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  tabBtnTextActive: { color: Colors.textOnPrimary },
  container: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  recordCard: { marginBottom: 12, padding: 16 },
  recordTopRow: { flexDirection: 'row', justifyContent: 'space-between' },
  residentName: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  flatText: { color: Colors.primaryLight },
  billTitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  dueDateText: { fontSize: 11, color: Colors.textMuted, marginTop: 4 },
  amountText: { fontSize: 17, fontWeight: '800', color: Colors.textPrimary },
  paidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 8,
    marginTop: 10,
  },
  paidRefText: { fontSize: 11, color: Colors.textMuted },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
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
    marginBottom: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  errorBoxText: { fontSize: 12, color: Colors.error, flex: 1 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: 8 },
  chipRow: { flexDirection: 'row', marginBottom: 14 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500' },
  chipTextActive: { color: Colors.textOnPrimary, fontWeight: '700' },
  modalBtnRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
});
