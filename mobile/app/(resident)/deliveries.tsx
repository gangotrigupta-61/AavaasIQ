import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge, BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { fetchResidentDeliveries, confirmDeliveryCollection } from '@/lib/api/deliveries';
import { useResidentDeliveriesRealtime } from '@/lib/realtime/useDeliveriesRealtime';
import type { Delivery } from '@/lib/types';

const deliveryStatusConfig: Record<string, { label: string; variant: BadgeVariant }> = {
  expected:   { label: 'Expected',            variant: 'info' },
  received:   { label: 'Awaiting Collection', variant: 'warning' },
  arrived:    { label: 'Awaiting Collection', variant: 'warning' },
  in_transit: { label: 'In Transit',          variant: 'warning' },
  collected:  { label: 'Collected',           variant: 'success' },
  returned:   { label: 'Returned',            variant: 'neutral' },
};

export default function ResidentDeliveries() {
  const { profile } = useAuth();

  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadDeliveries = useCallback(async () => {
    if (!profile) return;
    const flatDisplay = profile.block
      ? `${profile.block}-${profile.flatNumber || ''}`
      : profile.flatNumber || 'Flat';

    const res = await fetchResidentDeliveries(profile.id, profile.fullName, flatDisplay);
    if (res.data) {
      setDeliveries(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadDeliveries();
  }, [loadDeliveries]);

  // Realtime subscription: new package arrivals and collection status updates
  useResidentDeliveriesRealtime({
    residentId: profile?.id,
    onInsert: (row) => {
      showToast(`New package arrived from ${row.courier_name || 'courier'}`);
      loadDeliveries();
    },
    onUpdate: (row) => {
      setDeliveries((prev) =>
        prev.map((d) => (d.id === row.id ? { ...d, status: row.status as Delivery['status'] } : d))
      );
      showToast(`Delivery status updated: ${row.status.toUpperCase()}`);
    },
  });

  const handleMarkCollected = async (deliveryId: string) => {
    if (!profile) return;
    setActionInProgress(deliveryId);
    const res = await confirmDeliveryCollection(deliveryId, profile.id);
    setActionInProgress(null);

    if (res.error) {
      showToast(`Error: ${res.error}`);
      return;
    }

    showToast('Package marked as collected!');
    setDeliveries((prev) =>
      prev.map((d) => (d.id === deliveryId ? { ...d, status: 'collected' } : d))
    );
  };

  return (
    <View style={styles.container}>
      {/* ── Toast ─────────────────────────────────────────────────── */}
      {toastMessage && (
        <View style={styles.toast}>
          <Ionicons name="information-circle" size={18} color="#22c55e" style={{ marginRight: 8 }} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* ── Header ────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.title}>Deliveries</Text>
        <Text style={styles.sub}>Track incoming packages and courier parcels</Text>
      </View>

      {/* ── Deliveries List ───────────────────────────────────────── */}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : deliveries.length === 0 ? (
          <EmptyState
            icon={<Ionicons name="cube-outline" size={44} color={Colors.textMuted} />}
            title="No deliveries found"
            description="When security or courier logs a parcel for your flat, it will appear here in real time."
          />
        ) : (
          deliveries.map((item) => {
            const cfg = deliveryStatusConfig[item.status] || { label: item.status, variant: 'neutral' };
            const isAwaiting = item.status === 'received' || item.status === 'arrived' || item.status === 'expected';

            return (
              <Card key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.providerName}>{item.provider}</Text>
                    <Text style={styles.trackingId}>{item.trackingId}</Text>
                  </View>
                  <Badge label={cfg.label} variant={cfg.variant} size="md" />
                </View>

                {item.description ? (
                  <Text style={styles.description}>{item.description}</Text>
                ) : null}

                <View style={styles.cardFooter}>
                  <View style={styles.metaRow}>
                    <Ionicons name="time-outline" size={14} color={Colors.textMuted} style={{ marginRight: 6 }} />
                    <Text style={styles.metaText}>
                      {item.arrivedAt
                        ? `Logged: ${new Date(item.arrivedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`
                        : 'Today'}
                    </Text>
                  </View>

                  {isAwaiting && (
                    <Button
                      title="Mark Collected"
                      size="sm"
                      variant="primary"
                      loading={actionInProgress === item.id}
                      onPress={() => handleMarkCollected(item.id)}
                    />
                  )}
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  flex: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  title: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  sub: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  content: { padding: 16, paddingBottom: 40 },

  toast: {
    backgroundColor: '#052e16',
    borderColor: '#14532d',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  toastText: { color: '#86efac', fontSize: 13, fontWeight: '500', flex: 1 },

  card: { marginBottom: 12, padding: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  providerName: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  trackingId: { fontSize: 12, color: Colors.textMuted, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  description: { fontSize: 13, color: Colors.textSecondary, marginBottom: 12, lineHeight: 18 },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 12,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  metaText: { fontSize: 12, color: Colors.textMuted },
});
