import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchResidentMaintenance,
  simulateResidentMaintenancePayment,
  MobileMaintenanceRecord,
} from '@/lib/api/maintenance';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency } from '@/lib/utils';

export default function ResidentMaintenanceScreen() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<MobileMaintenanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);

  const flatDisplay = profile?.block
    ? `${profile.block}-${profile.flatNumber || ''}`
    : profile?.flatNumber
    ? `Flat ${profile.flatNumber}`
    : 'Assigned';

  const loadMaintenance = useCallback(async () => {
    if (!profile?.id) return;
    const res = await fetchResidentMaintenance(profile.id, profile.fullName, flatDisplay);
    if (res.data) {
      setRecords(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.id, profile?.fullName, flatDisplay]);

  useEffect(() => {
    loadMaintenance();
  }, [loadMaintenance]);

  const onRefresh = () => {
    setRefreshing(true);
    loadMaintenance();
  };

  const handlePayBill = (item: MobileMaintenanceRecord) => {
    Alert.alert(
      'Simulate UPI Payment',
      `Pay ${formatCurrency(item.amount)} for ${item.title} using simulated UPI gateway?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm & Pay',
          onPress: async () => {
            if (!profile?.id) return;
            setPayingId(item.id);
            const res = await simulateResidentMaintenancePayment(item.id, profile.id);
            setPayingId(null);

            if (res.error) {
              Alert.alert('Payment Error', res.error);
              return;
            }

            Alert.alert(
              'Payment Successful!',
              `Transaction reference: ${res.paymentReference}\nYour maintenance bill has been marked as Paid.`
            );
            loadMaintenance();
          },
        },
      ]
    );
  };

  const pendingBills = records.filter((r) => r.status === 'pending' || r.status === 'overdue');
  const totalDue = pendingBills.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Maintenance</Text>
          <Text style={styles.headerSubtitle}>Society dues and official payment receipts</Text>
        </View>
      </View>

      {/* Summary Card */}
      <View style={styles.summaryContainer}>
        <Card style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View>
              <Text style={styles.summaryLabel}>TOTAL OUTSTANDING DUES</Text>
              <Text style={styles.summaryAmount}>{formatCurrency(totalDue)}</Text>
            </View>
            <View
              style={[
                styles.summaryIconBox,
                totalDue > 0 ? { backgroundColor: 'rgba(217, 119, 6, 0.15)' } : { backgroundColor: 'rgba(22, 163, 74, 0.15)' },
              ]}
            >
              <Ionicons
                name={totalDue > 0 ? 'receipt-outline' : 'shield-checkmark-outline'}
                size={24}
                color={totalDue > 0 ? Colors.warning : Colors.primary}
              />
            </View>
          </View>

          <View style={styles.summaryFooter}>
            <Text style={styles.summaryFooterText}>
              {totalDue > 0
                ? `${pendingBills.length} outstanding bill(s) pending payment`
                : 'All maintenance dues are clear. Thank you!'}
            </Text>
          </View>
        </Card>
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : records.length === 0 ? (
        <EmptyState
          title="No maintenance records"
          description="There are currently no maintenance dues generated for your flat."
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
          <Text style={styles.sectionHeader}>Billing History</Text>
          {records.map((item) => {
            const isPaid = item.status === 'paid';
            const isOverdue = item.status === 'overdue';

            return (
              <Card key={item.id} style={styles.billCard}>
                <View style={styles.billTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.billTitle}>{item.title}</Text>
                    <Text style={styles.billDueDate}>Due date: {item.dueDate || 'N/A'}</Text>
                  </View>
                  <Text style={styles.billAmount}>{formatCurrency(item.amount)}</Text>
                </View>

                <View style={styles.billBottomRow}>
                  <Badge
                    label={isPaid ? 'Paid' : isOverdue ? 'Overdue' : 'Pending'}
                    variant={isPaid ? 'success' : isOverdue ? 'error' : 'warning'}
                    size="sm"
                  />

                  {isPaid ? (
                    <View style={styles.paidInfo}>
                      <Ionicons name="checkmark-done" size={14} color={Colors.primary} />
                      <Text style={styles.paidRefText}>
                        Ref: {item.paymentReference ? item.paymentReference.slice(0, 16) : 'Verified'}
                      </Text>
                    </View>
                  ) : (
                    <Button
                      title={payingId === item.id ? 'Processing...' : 'Pay Bill'}
                      size="sm"
                      onPress={() => handlePayBill(item)}
                      disabled={payingId !== null}
                      icon={<Ionicons name="card-outline" size={14} color={Colors.textOnPrimary} />}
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
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  summaryContainer: { paddingHorizontal: 20, marginBottom: 16 },
  summaryCard: { padding: 18 },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  summaryLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, letterSpacing: 0.8 },
  summaryAmount: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, marginTop: 4 },
  summaryIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryFooter: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 10,
  },
  summaryFooterText: { fontSize: 12, color: Colors.textSecondary },
  container: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  billCard: { marginBottom: 14, padding: 16 },
  billTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  billTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  billDueDate: { fontSize: 12, color: Colors.textMuted, marginTop: 4 },
  billAmount: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary },
  billBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 12,
  },
  paidInfo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  paidRefText: { fontSize: 12, color: Colors.textMuted },
});
