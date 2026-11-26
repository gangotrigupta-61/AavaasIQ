import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth/AuthContext';
import { fetchAdminDashboardStats, MobileAdminDashboardData } from '@/lib/api/admin';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { formatCurrency } from '@/lib/utils';

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const [data, setData] = useState<MobileAdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!profile?.societyId) return;
    const res = await fetchAdminDashboardStats(profile.societyId);
    if (res.data) {
      setData(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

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
        <View style={styles.header}>
          <View>
            <Text style={styles.societyName}>{profile?.societyName || 'Society Administration'}</Text>
            <Text style={styles.adminTitle}>Admin Management Portal</Text>
          </View>
          <Badge label="ADMIN" variant="info" size="sm" />
        </View>

        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <>
            {/* 4 Stats Grid */}
            <View style={styles.statsGrid}>
              <View style={styles.statCol}>
                <StatCard
                  title="Residents"
                  value={data?.totalResidents ?? 0}
                  subtitle={`${data?.activeResidents ?? 0} active profiles`}
                  icon={<Ionicons name="people" size={20} color={Colors.primary} />}
                  accentColor={Colors.primary}
                />
              </View>

              <View style={styles.statCol}>
                <StatCard
                  title="Complaints"
                  value={data?.openComplaints ?? 0}
                  subtitle={`${data?.highPriorityComplaints ?? 0} urgent/high`}
                  icon={<Ionicons name="alert-circle" size={20} color={Colors.warning} />}
                  accentColor={Colors.warning}
                />
              </View>
            </View>

            <View style={[styles.statsGrid, { marginTop: 10 }]}>
              <View style={styles.statCol}>
                <StatCard
                  title="Maintenance"
                  value={formatCurrency(data?.maintenancePaidAmount ?? 0)}
                  subtitle={`${data?.maintenanceCollectionRate ?? 0}% collected`}
                  icon={<Ionicons name="receipt" size={20} color={Colors.info} />}
                  accentColor={Colors.info}
                />
              </View>

              <View style={styles.statCol}>
                <StatCard
                  title="Visitors Today"
                  value={data?.todayVisitorsCount ?? 0}
                  subtitle={`${data?.insideVisitorsCount ?? 0} currently inside`}
                  icon={<Ionicons name="shield-checkmark" size={20} color="#7c3aed" />}
                  accentColor="#7c3aed"
                />
              </View>
            </View>

            {/* Quick Action Operations */}
            <Text style={styles.sectionTitle}>Administrative Actions</Text>
            <View style={styles.actionGrid}>
              <Pressable
                style={styles.actionTile}
                onPress={() => router.push('/(admin)/residents' as any)}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#052e16' }]}>
                  <Ionicons name="people-outline" size={20} color={Colors.primary} />
                </View>
                <Text style={styles.actionLabel}>Verify Residents</Text>
                <Text style={styles.actionDesc}>Agreements & approval</Text>
              </Pressable>

              <Pressable
                style={styles.actionTile}
                onPress={() => router.push('/(admin)/complaints' as any)}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#1c1005' }]}>
                  <Ionicons name="alert-circle-outline" size={20} color={Colors.warning} />
                </View>
                <Text style={styles.actionLabel}>Manage Tickets</Text>
                <Text style={styles.actionDesc}>Resolve complaints</Text>
              </Pressable>

              <Pressable
                style={styles.actionTile}
                onPress={() => router.push('/(admin)/maintenance' as any)}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#030e2c' }]}>
                  <Ionicons name="receipt-outline" size={20} color={Colors.info} />
                </View>
                <Text style={styles.actionLabel}>Maintenance</Text>
                <Text style={styles.actionDesc}>Billing & records</Text>
              </Pressable>

              <Pressable
                style={styles.actionTile}
                onPress={() => router.push('/(admin)/analytics' as any)}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#2e1065' }]}>
                  <Ionicons name="stats-chart-outline" size={20} color="#a855f7" />
                </View>
                <Text style={styles.actionLabel}>Analytics</Text>
                <Text style={styles.actionDesc}>Reports & trends</Text>
              </Pressable>
            </View>

            {/* Recent Complaints Feed */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Recent Complaints</Text>
              <Pressable onPress={() => router.push('/(admin)/complaints' as any)}>
                <Text style={styles.seeAllText}>See all</Text>
              </Pressable>
            </View>

            {data?.recentComplaints && data.recentComplaints.length > 0 ? (
              data.recentComplaints.map((c) => (
                <Card key={c.id} style={styles.complaintCard}>
                  <View style={styles.complaintHeader}>
                    <Text style={styles.complaintResident}>{c.residentName}</Text>
                    <Badge
                      label={c.status}
                      variant={
                        c.status === 'open'
                          ? 'warning'
                          : c.status === 'in_progress'
                          ? 'info'
                          : 'success'
                      }
                      size="sm"
                    />
                  </View>
                  <Text style={styles.complaintTitle}>{c.title}</Text>
                  <View style={styles.complaintFooter}>
                    <Text style={styles.complaintCategory}>{c.category.toUpperCase()}</Text>
                    <Text style={styles.complaintTime}>
                      {new Date(c.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </Text>
                  </View>
                </Card>
              ))
            ) : (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>No recent complaints in your society.</Text>
              </Card>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.bg },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    marginTop: 6,
  },
  societyName: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  adminTitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  centerContainer: { paddingVertical: 60, alignItems: 'center', justifyContent: 'center' },
  statsGrid: { flexDirection: 'row', gap: 10 },
  statCol: { flex: 1 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 22,
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 12,
  },
  seeAllText: { fontSize: 13, color: Colors.primary, fontWeight: '600' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionTile: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  actionLabel: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  actionDesc: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  complaintCard: { marginBottom: 10, padding: 14 },
  complaintHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  complaintResident: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  complaintTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8 },
  complaintFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 8,
  },
  complaintCategory: { fontSize: 10, fontWeight: '700', color: Colors.textMuted, letterSpacing: 0.5 },
  complaintTime: { fontSize: 11, color: Colors.textMuted },
  emptyCard: { padding: 20, alignItems: 'center' },
  emptyText: { color: Colors.textMuted, fontSize: 13 },
});
