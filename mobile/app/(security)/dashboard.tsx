import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { fetchSecurityVisitors } from '@/lib/api/visitors';
import { fetchSecurityDeliveries } from '@/lib/api/deliveries';
import { useSecurityVisitorsRealtime } from '@/lib/realtime/useVisitorsRealtime';
import { useSecurityDeliveriesRealtime } from '@/lib/realtime/useDeliveriesRealtime';
import type { Visitor, Delivery } from '@/lib/types';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { getInitials } from '@/lib/utils';

const statusConfig: Record<Visitor['status'], { label: string; variant: 'info' | 'warning' | 'success' | 'neutral' | 'error' }> = {
  expected: { label: 'Expected', variant: 'info' },
  approved: { label: 'Approved', variant: 'warning' },
  inside: { label: 'Inside', variant: 'success' },
  exited: { label: 'Exited', variant: 'neutral' },
  rejected: { label: 'Rejected', variant: 'error' },
};

export default function SecurityDashboardScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!profile?.societyId) {
      setLoading(false);
      return;
    }

    setError(null);
    try {
      const [vRes, dRes] = await Promise.all([
        fetchSecurityVisitors(profile.societyId),
        fetchSecurityDeliveries(profile.societyId),
      ]);

      if (vRes.error) setError(vRes.error);
      else setVisitors(vRes.data || []);

      if (dRes.data) setDeliveries(dRes.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load security dashboard.');
    } finally {
      setLoading(false);
    }
  }, [profile?.societyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  // Realtime hooks
  useSecurityVisitorsRealtime({
    societyId: profile?.societyId,
    onInsert: (row) => {
      Alert.alert('New Visitor', `New visitor registered: ${row.visitor_name}`);
      loadData();
    },
    onUpdate: () => {
      loadData();
    },
  });

  useSecurityDeliveriesRealtime({
    societyId: profile?.societyId,
    onInsert: (row) => {
      Alert.alert('New Delivery', `New delivery logged: ${row.courier_name || 'Courier'}`);
      loadData();
    },
    onUpdate: () => {
      loadData();
    },
  });

  const expected = visitors.filter((v) => v.status === 'expected');
  const approved = visitors.filter((v) => v.status === 'approved');
  const inside = visitors.filter((v) => v.status === 'inside');
  const exited = visitors.filter((v) => v.status === 'exited');
  const awaitingDeliveries = deliveries.filter((d) => ['expected', 'received', 'arrived'].includes(d.status));

  const handleEmergencyAlert = () => {
    Alert.alert(
      'Emergency Contacts',
      'Police: 100\nFire: 101\nAmbulance: 102\nSociety Management: Contact Security Desk',
      [{ text: 'OK' }]
    );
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
          <Text style={styles.title}>Security Dashboard</Text>
          <Text style={styles.subtitle}>
            {profile?.societyName || 'AavaasIQ Community'} · Gate 1
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading gate operations...</Text>
          </View>
        ) : error ? (
          <EmptyState
            title="Failed to load gate data"
            description={error}
            icon="alert-circle-outline"
            actionLabel="Try Again"
            onAction={loadData}
          />
        ) : (
          <>
            {/* Stat Cards 2x2 Grid */}
            <View style={styles.statsGrid}>
              <View style={styles.statCol}>
                <StatCard
                  title="Expected"
                  value={expected.length}
                  subtitle="Awaiting arrival"
                  icon={<Ionicons name="time-outline" size={20} color={Colors.info} />}
                  variant="default"
                />
              </View>
              <View style={styles.statCol}>
                <StatCard
                  title="Approved"
                  value={approved.length}
                  subtitle="At gate"
                  icon={<Ionicons name="checkmark-circle-outline" size={20} color={Colors.warning} />}
                  variant="default"
                />
              </View>
              <View style={styles.statCol}>
                <StatCard
                  title="Inside"
                  value={inside.length}
                  subtitle="On premises"
                  icon={<Ionicons name="shield-checkmark-outline" size={20} color={Colors.success} />}
                  variant="default"
                />
              </View>
              <View style={styles.statCol}>
                <StatCard
                  title="Exited"
                  value={exited.length}
                  subtitle="Today"
                  icon={<Ionicons name="log-out-outline" size={20} color={Colors.textMuted} />}
                  variant="default"
                />
              </View>
            </View>

            {/* Quick Actions 2x2 */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Gate Actions</Text>
            </View>

            <View style={styles.actionsGrid}>
              <Pressable
                style={({ pressed }) => [styles.actionTilePrimary, pressed && { opacity: 0.85 }]}
                onPress={() => router.push('/(security)/visitors')}
              >
                <Ionicons name="person-add" size={22} color="#fff" />
                <Text style={styles.actionTilePrimaryText}>Verify Visitor</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.actionTile, pressed && { opacity: 0.85 }]}
                onPress={() => router.push('/(security)/visitors')}
              >
                <Ionicons name="people-outline" size={22} color={Colors.primary} />
                <Text style={styles.actionTileText}>Add Walk-in</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.actionTile, pressed && { opacity: 0.85 }]}
                onPress={() => router.push('/(security)/deliveries')}
              >
                <Ionicons name="cube-outline" size={22} color={Colors.info} />
                <Text style={styles.actionTileText}>
                  Deliveries ({awaitingDeliveries.length})
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.actionTileDanger, pressed && { opacity: 0.85 }]}
                onPress={handleEmergencyAlert}
              >
                <Ionicons name="warning-outline" size={22} color="#fff" />
                <Text style={styles.actionTileDangerText}>Emergency</Text>
              </Pressable>
            </View>

            {/* Today's Entries Section */}
            <View style={[styles.sectionHeader, { marginTop: 24 }]}>
              <Text style={styles.sectionTitle}>Today's Entries ({visitors.length})</Text>
            </View>

            {visitors.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="people-outline" size={28} color={Colors.textMuted} />
                <Text style={styles.emptyCardText}>No visitor records for today yet.</Text>
              </Card>
            ) : (
              <View style={styles.entriesList}>
                {visitors.slice(0, 8).map((v) => {
                  const sc = statusConfig[v.status] || { label: v.status, variant: 'neutral' };
                  return (
                    <Card key={v.id} style={styles.entryCard}>
                      <View style={styles.entryRow}>
                        <View style={styles.avatarCircle}>
                          <Text style={styles.avatarText}>{getInitials(v.name)}</Text>
                        </View>
                        <View style={styles.entryDetails}>
                          <View style={styles.nameBadgeRow}>
                            <Text style={styles.visitorName}>{v.name}</Text>
                            <Badge label={sc.label} variant={sc.variant} size="sm" />
                          </View>
                          <Text style={styles.flatText}>
                            Flat {v.flatNo} ({v.residentName}) · {v.purpose}
                          </Text>
                          {v.passCode && (
                            <Text style={styles.passCodeText}>Passcode: {v.passCode}</Text>
                          )}
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>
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
  header: {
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
    marginTop: 4,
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCol: {
    width: '48%',
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  actionTilePrimary: {
    width: '48%',
    backgroundColor: Colors.primary,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionTilePrimaryText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  actionTile: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionTileText: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  actionTileDanger: {
    width: '48%',
    backgroundColor: '#dc2626',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionTileDangerText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  emptyCardText: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  entriesList: {
    gap: 10,
  },
  entryCard: {
    padding: 14,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  entryDetails: {
    flex: 1,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  visitorName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  flatText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  passCodeText: {
    fontSize: 11,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: 2,
  },
});
