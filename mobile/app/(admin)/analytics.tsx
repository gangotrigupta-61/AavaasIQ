import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { fetchAdminAnalytics, MobileAdminAnalyticsData } from '@/lib/api/admin';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';

export default function AdminAnalyticsScreen() {
  const { profile } = useAuth();
  const [data, setData] = useState<MobileAdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAnalytics = useCallback(async () => {
    if (!profile?.societyId) return;
    const res = await fetchAdminAnalytics(profile.societyId);
    if (res.data) {
      setData(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAnalytics();
  };

  const maxCategoryCount = Math.max(
    1,
    ...(data?.categoryBreakdown || []).map((c) => c.count)
  );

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
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Society Analytics</Text>
          <Text style={styles.headerSubtitle}>Performance benchmarks & community trends</Text>
        </View>

        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <>
            {/* 4 Stat Cards */}
            <View style={styles.statsGrid}>
              <View style={styles.statCol}>
                <StatCard
                  title="Resolution Rate"
                  value={`${data?.resolutionRate ?? 100}%`}
                  subtitle={`${data?.resolvedComplaints ?? 0} tickets solved`}
                  icon={<Ionicons name="checkmark-done" size={20} color={Colors.primary} />}
                  accentColor={Colors.primary}
                />
              </View>

              <View style={styles.statCol}>
                <StatCard
                  title="Collection Rate"
                  value={`${data?.collectionRate ?? 0}%`}
                  subtitle="Dues recovered"
                  icon={<Ionicons name="trending-up" size={20} color={Colors.info} />}
                  accentColor={Colors.info}
                />
              </View>
            </View>

            <View style={[styles.statsGrid, { marginTop: 10 }]}>
              <View style={styles.statCol}>
                <StatCard
                  title="Total Residents"
                  value={data?.totalResidents ?? 0}
                  subtitle={`${data?.activeResidents ?? 0} active members`}
                  icon={<Ionicons name="people" size={20} color="#8b5cf6" />}
                  accentColor="#8b5cf6"
                />
              </View>

              <View style={styles.statCol}>
                <StatCard
                  title="Open Tickets"
                  value={data?.openComplaints ?? 0}
                  subtitle="Needs resolution"
                  icon={<Ionicons name="alert-circle" size={20} color={Colors.warning} />}
                  accentColor={Colors.warning}
                />
              </View>
            </View>

            {/* Complaint Categories Breakdown Bar Representation */}
            <Text style={styles.sectionTitle}>Complaint Categories Breakdown</Text>
            <Card style={styles.chartCard}>
              {data?.categoryBreakdown && data.categoryBreakdown.length > 0 ? (
                data.categoryBreakdown.map((item) => {
                  const pct = Math.round((item.count / maxCategoryCount) * 100);

                  return (
                    <View key={item.category} style={styles.barItem}>
                      <View style={styles.barLabelRow}>
                        <Text style={styles.barCategoryText}>{item.category}</Text>
                        <Text style={styles.barCountText}>{item.count} tickets</Text>
                      </View>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { width: `${pct}%` }]} />
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.emptyText}>No complaints recorded yet.</Text>
              )}
            </Card>

            {/* Society at a Glance Table */}
            <Text style={styles.sectionTitle}>Society at a Glance</Text>
            <Card style={styles.tableCard}>
              {(data?.societyAtGlance || []).map((row, idx) => (
                <View
                  key={row.label}
                  style={[
                    styles.tableRow,
                    idx === (data?.societyAtGlance.length || 0) - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <Text style={styles.tableLabel}>{row.label}</Text>
                  <Text style={styles.tableValue}>{row.value}</Text>
                </View>
              ))}
            </Card>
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
  header: { marginBottom: 20, marginTop: 6 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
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
  chartCard: { padding: 16, marginBottom: 16 },
  barItem: { marginBottom: 14 },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  barCategoryText: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  barCountText: { fontSize: 12, color: Colors.textMuted },
  barTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.surfaceElevated,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 4,
  },
  tableCard: { padding: 0, overflow: 'hidden', marginBottom: 20 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  tableLabel: { fontSize: 13, color: Colors.textSecondary, flex: 1 },
  tableValue: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { color: Colors.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 10 },
});
