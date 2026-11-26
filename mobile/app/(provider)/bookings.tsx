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
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchProviderBookings,
  resolveProviderId,
  updateServiceBookingStatus,
} from '@/lib/api/services';
import { useProviderBookingsRealtime } from '@/lib/realtime/useServiceBookingsRealtime';
import type { ServiceBooking } from '@/lib/types';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

type BookingFilter = 'all' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';

const statusConfig: Record<string, { label: string; variant: 'info' | 'warning' | 'success' | 'neutral' }> = {
  confirmed: { label: 'Accepted', variant: 'info' },
  accepted: { label: 'Accepted', variant: 'info' },
  in_progress: { label: 'In Progress', variant: 'warning' },
  completed: { label: 'Completed', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'neutral' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
  declined: { label: 'Rejected', variant: 'neutral' },
};

export default function ProviderBookingsScreen() {
  const { profile, user } = useAuth();
  const [actualProviderId, setActualProviderId] = useState<string | null>(profile?.providerId ?? null);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  useEffect(() => {
    async function initProvider() {
      if (!actualProviderId && user?.id) {
        const pId = await resolveProviderId(profile?.providerId, user.id);
        setActualProviderId(pId);
      }
    }
    initProvider();
  }, [profile?.providerId, user?.id, actualProviderId]);

  const loadBookings = useCallback(async () => {
    let pId = actualProviderId;
    if (!pId && user?.id) {
      pId = await resolveProviderId(profile?.providerId, user.id);
      if (pId) setActualProviderId(pId);
    }

    if (!pId) {
      setLoading(false);
      return;
    }

    const res = await fetchProviderBookings(pId);
    if (res.data) {
      setBookings(res.data);
    }
    setLoading(false);
  }, [actualProviderId, profile?.providerId, user?.id]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadBookings();
    setRefreshing(false);
  }, [loadBookings]);

  useProviderBookingsRealtime({
    providerId: actualProviderId,
    onInsert: () => {
      loadBookings();
    },
    onUpdate: () => {
      loadBookings();
    },
  });

  const handleMarkComplete = async (bookingId: string) => {
    if (!actualProviderId) return;
    setActionInProgress(bookingId);
    try {
      const res = await updateServiceBookingStatus(bookingId, actualProviderId, 'completed');
      if (res.error) {
        Alert.alert('Error', res.error);
        return;
      }
      Alert.alert('Completed', 'Job marked as completed! Earnings updated.');
      loadBookings();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Operation failed');
    } finally {
      setActionInProgress(null);
    }
  };

  const counts = {
    confirmed: bookings.filter((b) => b.status === 'confirmed' || b.status === 'accepted').length,
    in_progress: bookings.filter((b) => b.status === 'in_progress').length,
    completed: bookings.filter((b) => b.status === 'completed').length,
    cancelled: bookings.filter((b) => ['cancelled', 'declined', 'rejected'].includes(b.status)).length,
  };

  const filtered = bookings.filter((b) => {
    if (filter === 'all') return true;
    if (filter === 'confirmed') return b.status === 'confirmed' || b.status === 'accepted';
    if (filter === 'cancelled') return ['cancelled', 'declined', 'rejected'].includes(b.status);
    return b.status === filter;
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
        <View style={styles.header}>
          <Text style={styles.title}>My Bookings</Text>
          <Text style={styles.subtitle}>All confirmed and completed service bookings</Text>
        </View>

        {/* 4 Stat Tiles Grid */}
        <View style={styles.statsGrid}>
          <View style={[styles.statTile, { backgroundColor: 'rgba(59, 130, 246, 0.1)', borderColor: 'rgba(59, 130, 246, 0.3)' }]}>
            <Text style={[styles.statTileNum, { color: '#3b82f6' }]}>{counts.confirmed}</Text>
            <Text style={styles.statTileLabel}>Upcoming</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.3)' }]}>
            <Text style={[styles.statTileNum, { color: '#f59e0b' }]}>{counts.in_progress}</Text>
            <Text style={styles.statTileLabel}>In Progress</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: 'rgba(16, 185, 129, 0.1)', borderColor: 'rgba(16, 185, 129, 0.3)' }]}>
            <Text style={[styles.statTileNum, { color: '#10b981' }]}>{counts.completed}</Text>
            <Text style={styles.statTileLabel}>Completed</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: 'rgba(100, 116, 139, 0.1)', borderColor: 'rgba(100, 116, 139, 0.3)' }]}>
            <Text style={[styles.statTileNum, { color: '#94a3b8' }]}>{counts.cancelled}</Text>
            <Text style={styles.statTileLabel}>Cancelled</Text>
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterTabs}>
          {(['all', 'confirmed', 'in_progress', 'completed', 'cancelled'] as const).map((s) => {
            const active = filter === s;
            const label =
              s === 'all'
                ? 'All'
                : s === 'confirmed'
                ? 'Upcoming'
                : s === 'in_progress'
                ? 'In Progress'
                : s.charAt(0).toUpperCase() + s.slice(1);
            return (
              <Pressable
                key={s}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilter(s)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Bookings List */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading bookings...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No bookings found"
            description="Your scheduled and completed jobs will appear here."
            icon="calendar-outline"
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((b) => {
              const sc = statusConfig[b.status] || { label: b.status, variant: 'neutral' };
              const scheduled = new Date(b.scheduledAt);
              const isToday = scheduled.toDateString() === new Date().toDateString();
              const canComplete = ['confirmed', 'accepted', 'in_progress'].includes(b.status);
              const isActing = actionInProgress === b.id;

              return (
                <Card key={b.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.iconSquare}>
                      <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleRow}>
                        <Text style={styles.serviceTitle}>{b.service}</Text>
                        <Badge label={sc.label} variant={sc.variant} size="sm" />
                      </View>
                      <View style={styles.residentRow}>
                        <Text style={styles.residentText}>
                          {b.residentName} · Flat {b.flat}
                        </Text>
                        {isToday && b.status !== 'completed' && b.status !== 'cancelled' && (
                          <View style={styles.todayChip}>
                            <Text style={styles.todayChipText}>Today</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <View style={styles.metaCol}>
                      <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
                      <Text style={styles.metaText}>
                        {scheduled.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} ·{' '}
                        {scheduled.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                    <Text style={styles.amountText}>₹{b.amount}</Text>
                  </View>

                  {b.notes && (
                    <View style={styles.notesBox}>
                      <Text style={styles.notesText}>{b.notes}</Text>
                    </View>
                  )}

                  {canComplete && (
                    <Button
                      title={isActing ? 'Completing...' : 'Mark Complete'}
                      size="sm"
                      onPress={() => handleMarkComplete(b.id)}
                      disabled={isActing}
                      icon={<Ionicons name="checkmark-done-circle-outline" size={16} color={Colors.textOnPrimary} />}
                    />
                  )}
                </Card>
              );
            })}
          </View>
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
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  statTile: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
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
    marginBottom: 12,
  },
  iconSquare: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(5, 150, 105, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  serviceTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  residentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  residentText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  todayChip: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  todayChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10b981',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    marginBottom: 8,
  },
  metaCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  amountText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primary,
  },
  notesBox: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  notesText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
});
