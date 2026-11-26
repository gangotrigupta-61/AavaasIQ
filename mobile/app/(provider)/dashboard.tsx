import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchProviderDashboardData,
  resolveProviderId,
  updateServiceRequestStatus,
  type MobileProviderDashboardData,
} from '@/lib/api/services';
import { useProviderBookingsRealtime } from '@/lib/realtime/useServiceBookingsRealtime';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';

const scheduleStatusMap: Record<
  'completed' | 'in_progress' | 'upcoming',
  { label: string; variant: 'success' | 'warning' | 'info' }
> = {
  completed: { label: 'Completed', variant: 'success' },
  in_progress: { label: 'In Progress', variant: 'warning' },
  upcoming: { label: 'Upcoming', variant: 'info' },
};

export default function ProviderDashboardScreen() {
  const { profile, user } = useAuth();
  const [data, setData] = useState<MobileProviderDashboardData | null>(null);
  const [actualProviderId, setActualProviderId] = useState<string | null>(profile?.providerId ?? null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  // Initialize provider ID
  useEffect(() => {
    async function initProvider() {
      if (!actualProviderId && user?.id) {
        const pId = await resolveProviderId(profile?.providerId, user.id);
        setActualProviderId(pId);
      }
    }
    initProvider();
  }, [profile?.providerId, user?.id, actualProviderId]);

  const loadData = useCallback(async () => {
    if (!actualProviderId) {
      if (!user?.id) return;
      const pId = await resolveProviderId(profile?.providerId, user.id);
      if (!pId) {
        setLoading(false);
        return;
      }
      setActualProviderId(pId);
      const res = await fetchProviderDashboardData(pId);
      if (res.error) setError(res.error);
      else setData(res.data ?? null);
      setLoading(false);
      return;
    }

    setError(null);
    const res = await fetchProviderDashboardData(actualProviderId);
    if (res.error) setError(res.error);
    else setData(res.data ?? null);
    setLoading(false);
  }, [actualProviderId, profile?.providerId, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  // Realtime subscription for incoming booking requests and updates
  useProviderBookingsRealtime({
    providerId: actualProviderId,
    onInsert: () => {
      Alert.alert('New Request', 'A new service booking request has arrived!');
      loadData();
    },
    onUpdate: () => {
      loadData();
    },
  });

  const handleRespond = async (bookingId: string, action: 'accepted' | 'rejected') => {
    if (!actualProviderId) return;
    setActionInProgress(bookingId);
    try {
      const res = await updateServiceRequestStatus(bookingId, actualProviderId, action);
      if (res.error) {
        Alert.alert('Error', res.error);
      } else {
        Alert.alert(
          'Updated',
          action === 'accepted' ? 'Request accepted! Added to upcoming bookings.' : 'Request rejected.'
        );
        loadData();
      }
    } finally {
      setActionInProgress(null);
    }
  };

  const providerDisplayName = profile?.providerName || profile?.fullName || 'Partner';
  const categoryName = profile?.providerCategory || 'Home Services';
  const newRequests = data?.newRequests ?? [];
  const todaySchedule = data?.todaySchedule ?? [];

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
          <Text style={styles.welcomeTitle}>Welcome back, {providerDisplayName}! 👋</Text>
          <Text style={styles.welcomeSub}>{categoryName} · Partner Portal</Text>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading your operations...</Text>
          </View>
        ) : error ? (
          <EmptyState
            title="Unable to load dashboard"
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
                  title="New Requests"
                  value={data?.newRequestsCount ?? 0}
                  subtitle="Awaiting response"
                  icon={<Ionicons name="mail-unread-outline" size={20} color={Colors.primary} />}
                  variant="default"
                />
              </View>
              <View style={styles.statCol}>
                <StatCard
                  title="Today's Jobs"
                  value={data?.todayJobsCount ?? 0}
                  subtitle={
                    todaySchedule.length > 0
                      ? `${todaySchedule.filter((j) => j.status === 'completed').length} completed`
                      : 'No jobs today'
                  }
                  icon={<Ionicons name="calendar-outline" size={20} color={Colors.info} />}
                  variant="default"
                />
              </View>
              <View style={styles.statCol}>
                <StatCard
                  title="Month Completed"
                  value={data?.monthCompletedCount ?? 0}
                  subtitle="Completed jobs"
                  icon={<Ionicons name="checkmark-circle-outline" size={20} color={Colors.success} />}
                  variant="default"
                />
              </View>
              <View style={styles.statCol}>
                <StatCard
                  title="Month Earnings"
                  value={`₹${(data?.monthEarnings ?? 0).toLocaleString('en-IN')}`}
                  subtitle="Total earned"
                  icon={<Ionicons name="cash-outline" size={20} color={Colors.warning} />}
                  variant="default"
                />
              </View>
            </View>

            {/* New Requests Section */}
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Text style={styles.sectionTitle}>New Service Requests</Text>
                {newRequests.length > 0 && (
                  <View style={styles.reqCountBadge}>
                    <Text style={styles.reqCountText}>{newRequests.length}</Text>
                  </View>
                )}
              </View>
            </View>

            {newRequests.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="file-tray-outline" size={28} color={Colors.textMuted} />
                <Text style={styles.emptyCardText}>No new service requests right now.</Text>
              </Card>
            ) : (
              <View style={styles.requestsList}>
                {newRequests.map((req) => {
                  const scheduled = new Date(req.scheduledAt);
                  const isActing = actionInProgress === req.id;
                  return (
                    <Card key={req.id} style={styles.requestCard}>
                      <View style={styles.requestCardHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.requestService}>{req.service}</Text>
                          <Text style={styles.requestResident}>
                            {req.residentName} · Flat {req.flat}
                          </Text>
                        </View>
                        <Text style={styles.requestPrice}>₹{req.amount}</Text>
                      </View>

                      <View style={styles.requestMetaRow}>
                        <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
                        <Text style={styles.requestMetaText}>
                          {scheduled.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at{' '}
                          {scheduled.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>

                      {req.notes && (
                        <View style={styles.requestNotesBox}>
                          <Text style={styles.requestNotesText}>{req.notes}</Text>
                        </View>
                      )}

                      <View style={styles.actionBtnRow}>
                        <Button
                          title={isActing ? '...' : 'Accept'}
                          size="sm"
                          onPress={() => handleRespond(req.id, 'accepted')}
                          disabled={isActing}
                          style={{ flex: 1 }}
                        />
                        <Button
                          title="Reject"
                          variant="outline"
                          size="sm"
                          onPress={() => handleRespond(req.id, 'rejected')}
                          disabled={isActing}
                          style={{ flex: 1 }}
                        />
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}

            {/* Today's Schedule Section */}
            <View style={[styles.sectionHeader, { marginTop: 24 }]}>
              <Text style={styles.sectionTitle}>Today's Schedule</Text>
            </View>

            <Card style={styles.scheduleCard}>
              {todaySchedule.length === 0 ? (
                <View style={styles.scheduleEmpty}>
                  <Ionicons name="calendar-clear-outline" size={28} color={Colors.textMuted} />
                  <Text style={styles.emptyCardText}>No service visits scheduled for today.</Text>
                </View>
              ) : (
                todaySchedule.map((item, idx) => {
                  const conf = scheduleStatusMap[item.status] || { label: item.status, variant: 'info' };
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.scheduleItem,
                        idx < todaySchedule.length - 1 && styles.scheduleItemBorder,
                      ]}
                    >
                      <View style={styles.scheduleTimeCol}>
                        <Text style={styles.scheduleTime}>{item.time}</Text>
                      </View>
                      <View style={styles.scheduleDetails}>
                        <Text style={styles.scheduleService}>{item.service}</Text>
                        <Text style={styles.scheduleResident}>
                          {item.flat} · {item.resident}
                        </Text>
                      </View>
                      <Badge label={conf.label} variant={conf.variant} size="sm" />
                    </View>
                  );
                })
              )}
            </Card>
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
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  welcomeSub: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 4,
  },
  loadingBox: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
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
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  reqCountBadge: {
    backgroundColor: '#ef4444',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  reqCountText: {
    color: '#fff',
    fontSize: 11,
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
  requestsList: {
    gap: 12,
  },
  requestCard: {
    padding: 16,
  },
  requestCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  requestService: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  requestResident: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  requestPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  requestMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  requestMetaText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  requestNotesBox: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  requestNotesText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  scheduleCard: {
    padding: 0,
    overflow: 'hidden',
  },
  scheduleEmpty: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  scheduleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  scheduleItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  scheduleTimeCol: {
    width: 65,
  },
  scheduleTime: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  scheduleDetails: {
    flex: 1,
  },
  scheduleService: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  scheduleResident: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
});
