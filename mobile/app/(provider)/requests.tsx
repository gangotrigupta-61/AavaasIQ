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
  fetchProviderRequests,
  resolveProviderId,
  updateServiceRequestStatus,
} from '@/lib/api/services';
import { useProviderBookingsRealtime } from '@/lib/realtime/useServiceBookingsRealtime';
import type { ServiceBooking } from '@/lib/types';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

type RequestFilter = 'all' | 'pending' | 'accepted' | 'rejected';

const statusConfig: Record<string, { label: string; variant: 'warning' | 'success' | 'neutral' | 'error' }> = {
  pending: { label: 'Pending', variant: 'warning' },
  accepted: { label: 'Accepted', variant: 'success' },
  confirmed: { label: 'Accepted', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'error' },
  declined: { label: 'Rejected', variant: 'error' },
};

export default function ProviderRequestsScreen() {
  const { profile, user } = useAuth();
  const [actualProviderId, setActualProviderId] = useState<string | null>(profile?.providerId ?? null);
  const [requests, setRequests] = useState<ServiceBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<RequestFilter>('all');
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

  const loadRequests = useCallback(async () => {
    let pId = actualProviderId;
    if (!pId && user?.id) {
      pId = await resolveProviderId(profile?.providerId, user.id);
      if (pId) setActualProviderId(pId);
    }

    if (!pId) {
      setLoading(false);
      return;
    }

    const res = await fetchProviderRequests(pId);
    if (res.data) {
      setRequests(res.data);
    }
    setLoading(false);
  }, [actualProviderId, profile?.providerId, user?.id]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadRequests();
    setRefreshing(false);
  }, [loadRequests]);

  useProviderBookingsRealtime({
    providerId: actualProviderId,
    onInsert: () => {
      Alert.alert('New Request', 'A new service request has been received!');
      loadRequests();
    },
    onUpdate: () => {
      loadRequests();
    },
  });

  const respond = async (id: string, action: 'accepted' | 'rejected') => {
    if (!actualProviderId) return;
    setActionInProgress(id);
    try {
      const res = await updateServiceRequestStatus(id, actualProviderId, action);
      if (res.error) {
        Alert.alert('Error', res.error);
        return;
      }
      Alert.alert(
        'Success',
        action === 'accepted'
          ? 'Request accepted! Resident has been notified.'
          : 'Request rejected. Resident will be informed.'
      );
      loadRequests();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Operation failed');
    } finally {
      setActionInProgress(null);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const acceptedCount = requests.filter((r) => r.status === 'accepted' || r.status === 'confirmed').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected' || r.status === 'declined').length;

  const filtered = requests.filter((r) => {
    if (filter === 'all') return true;
    if (filter === 'accepted') return r.status === 'accepted' || r.status === 'confirmed';
    if (filter === 'rejected') return r.status === 'rejected' || r.status === 'declined';
    return r.status === filter;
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
          <Text style={styles.title}>Service Requests</Text>
          <Text style={styles.subtitle}>Review and respond to incoming customer requests</Text>
        </View>

        {/* Stat Tiles */}
        <View style={styles.statTilesRow}>
          <View style={[styles.statTile, { backgroundColor: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.3)' }]}>
            <Text style={[styles.statTileNum, { color: '#f59e0b' }]}>{pendingCount}</Text>
            <Text style={styles.statTileLabel}>Pending</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: 'rgba(16, 185, 129, 0.1)', borderColor: 'rgba(16, 185, 129, 0.3)' }]}>
            <Text style={[styles.statTileNum, { color: '#10b981' }]}>{acceptedCount}</Text>
            <Text style={styles.statTileLabel}>Accepted</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: 'rgba(100, 116, 139, 0.1)', borderColor: 'rgba(100, 116, 139, 0.3)' }]}>
            <Text style={[styles.statTileNum, { color: '#94a3b8' }]}>{rejectedCount}</Text>
            <Text style={styles.statTileLabel}>Rejected</Text>
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterTabs}>
          {(['all', 'pending', 'accepted', 'rejected'] as const).map((s) => {
            const count =
              s === 'all' ? requests.length : s === 'pending' ? pendingCount : s === 'accepted' ? acceptedCount : rejectedCount;
            const active = filter === s;
            return (
              <Pressable
                key={s}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilter(s)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {s === 'all' ? `All (${count})` : `${s.charAt(0).toUpperCase() + s.slice(1)} (${count})`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Request List */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading requests...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No requests in this category"
            description="Incoming requests from residents will be listed here."
            icon="mail-open-outline"
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((req) => {
              const sc = statusConfig[req.status] || { label: req.status, variant: 'neutral' };
              const scheduled = new Date(req.scheduledAt);
              const isActing = actionInProgress === req.id;

              return (
                <Card key={req.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.serviceIconSquare}>
                      <Ionicons name="construct-outline" size={20} color={Colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.serviceTitleRow}>
                        <Text style={styles.serviceTitle}>{req.service}</Text>
                        <Badge label={sc.label} variant={sc.variant} size="sm" />
                      </View>
                      <Text style={styles.residentInfo}>
                        {req.residentName} · Flat {req.flat}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
                      <Text style={styles.metaText}>
                        {scheduled.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at{' '}
                        {scheduled.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                    <Text style={styles.amountText}>₹{req.amount}</Text>
                  </View>

                  {req.notes && (
                    <View style={styles.notesBox}>
                      <Text style={styles.notesText}>{req.notes}</Text>
                    </View>
                  )}

                  {req.status === 'pending' && (
                    <View style={styles.btnRow}>
                      <Button
                        title={isActing ? '...' : 'Accept'}
                        size="sm"
                        onPress={() => respond(req.id, 'accepted')}
                        disabled={isActing}
                        style={{ flex: 1 }}
                        icon={<Ionicons name="checkmark-circle-outline" size={16} color={Colors.textOnPrimary} />}
                      />
                      <Button
                        title="Reject"
                        variant="outline"
                        size="sm"
                        onPress={() => respond(req.id, 'rejected')}
                        disabled={isActing}
                        style={{ flex: 1 }}
                        icon={<Ionicons name="close-circle-outline" size={16} color={Colors.error} />}
                      />
                    </View>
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
  statTilesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  statTile: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
  },
  statTileNum: {
    fontSize: 22,
    fontWeight: '800',
  },
  statTileLabel: {
    fontSize: 11,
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
    paddingHorizontal: 14,
    paddingVertical: 7,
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
  serviceIconSquare: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(5, 150, 105, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceTitleRow: {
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
  residentInfo: {
    fontSize: 13,
    color: Colors.textSecondary,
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
  metaItem: {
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
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
