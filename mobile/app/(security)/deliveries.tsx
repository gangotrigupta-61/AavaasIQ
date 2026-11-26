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
  fetchSecurityDeliveries,
  createSecurityDelivery,
  updateDeliveryStatus,
} from '@/lib/api/deliveries';
import { useSecurityDeliveriesRealtime } from '@/lib/realtime/useDeliveriesRealtime';
import type { Delivery } from '@/lib/types';
import type { DeliveryStatus } from '@/lib/supabase/types';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';

const statusConfig: Record<string, { label: string; variant: 'info' | 'success' | 'neutral' | 'warning' }> = {
  expected: { label: 'Awaiting Pickup', variant: 'info' },
  received: { label: 'Awaiting Pickup', variant: 'info' },
  arrived: { label: 'Awaiting Pickup', variant: 'info' },
  in_transit: { label: 'In Transit', variant: 'warning' },
  collected: { label: 'Collected', variant: 'success' },
  returned: { label: 'Returned', variant: 'neutral' },
};

export default function SecurityDeliveriesScreen() {
  const { profile } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  // Log delivery modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [providerInput, setProviderInput] = useState('');
  const [flatInput, setFlatInput] = useState('');
  const [blockInput, setBlockInput] = useState('');
  const [residentInput, setResidentInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDeliveries = useCallback(async () => {
    if (!profile?.societyId) {
      setLoading(false);
      return;
    }

    const res = await fetchSecurityDeliveries(profile.societyId);
    if (res.data) {
      setDeliveries(res.data);
    }
    setLoading(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadDeliveries();
    setRefreshing(false);
  }, [loadDeliveries]);

  useSecurityDeliveriesRealtime({
    societyId: profile?.societyId,
    onInsert: (row) => {
      Alert.alert('New Delivery', `Delivery logged from ${row.courier_name || 'Courier'}`);
      loadDeliveries();
    },
    onUpdate: () => {
      loadDeliveries();
    },
  });

  const handleMarkCollected = async (deliveryId: string) => {
    if (!profile?.societyId) return;
    setActionInProgress(deliveryId);
    try {
      const res = await updateDeliveryStatus(deliveryId, profile.societyId, 'collected');
      if (res.error) {
        Alert.alert('Error', res.error);
        return;
      }
      Alert.alert('Success', 'Delivery marked as collected.');
      loadDeliveries();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Operation failed');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleCreateDelivery = async () => {
    if (!providerInput.trim() || !flatInput.trim()) {
      Alert.alert('Missing Fields', 'Delivery provider and flat number are required.');
      return;
    }

    if (!profile?.societyId) return;

    setSubmitting(true);
    try {
      const res = await createSecurityDelivery(
        {
          provider: providerInput.trim(),
          flatNo: flatInput.trim(),
          block: blockInput.trim() || undefined,
          residentName: residentInput.trim() || undefined,
          description: descInput.trim() || undefined,
        },
        profile.societyId
      );

      if (res.error) {
        Alert.alert('Error', res.error);
        return;
      }

      Alert.alert('Success', 'Delivery logged successfully.');
      setModalVisible(false);
      setProviderInput('');
      setFlatInput('');
      setBlockInput('');
      setResidentInput('');
      setDescInput('');
      loadDeliveries();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to log delivery');
    } finally {
      setSubmitting(false);
    }
  };

  const awaitingCount = deliveries.filter((d) =>
    ['expected', 'received', 'arrived'].includes(d.status)
  ).length;
  const collectedCount = deliveries.filter((d) => d.status === 'collected').length;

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
            <Text style={styles.title}>Delivery Management</Text>
            <Text style={styles.subtitle}>Log and track incoming parcels at gate</Text>
          </View>
          <Button
            title="Log Delivery"
            size="sm"
            onPress={() => setModalVisible(true)}
            icon={<Ionicons name="add" size={16} color={Colors.textOnPrimary} />}
          />
        </View>

        {/* 3 Stat Tiles */}
        <View style={styles.statsRow}>
          <View style={[styles.statTile, { backgroundColor: 'rgba(59, 130, 246, 0.1)', borderColor: 'rgba(59, 130, 246, 0.3)' }]}>
            <Ionicons name="time-outline" size={18} color="#3b82f6" />
            <Text style={[styles.statTileNum, { color: '#3b82f6' }]}>{awaitingCount}</Text>
            <Text style={styles.statTileLabel}>Awaiting Pickup</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: 'rgba(16, 185, 129, 0.1)', borderColor: 'rgba(16, 185, 129, 0.3)' }]}>
            <Ionicons name="checkmark-circle-outline" size={18} color="#10b981" />
            <Text style={[styles.statTileNum, { color: '#10b981' }]}>{collectedCount}</Text>
            <Text style={styles.statTileLabel}>Collected</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: 'rgba(100, 116, 139, 0.1)', borderColor: 'rgba(100, 116, 139, 0.3)' }]}>
            <Ionicons name="cube-outline" size={18} color="#94a3b8" />
            <Text style={[styles.statTileNum, { color: '#94a3b8' }]}>{deliveries.length}</Text>
            <Text style={styles.statTileLabel}>Total Today</Text>
          </View>
        </View>

        {/* Deliveries List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Gate Deliveries ({deliveries.length})</Text>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading deliveries...</Text>
          </View>
        ) : deliveries.length === 0 ? (
          <EmptyState
            title="No deliveries logged today"
            description="Use 'Log Delivery' to record parcels received at gate."
            icon="cube-outline"
          />
        ) : (
          <View style={styles.list}>
            {deliveries.map((d) => {
              const sc = statusConfig[d.status] || { label: d.status, variant: 'neutral' };
              const isAwaiting = ['expected', 'received', 'arrived'].includes(d.status);
              const isActing = actionInProgress === d.id;

              return (
                <Card key={d.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.courierSquare}>
                      <Ionicons name="cube-outline" size={20} color={Colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.providerRow}>
                        <Text style={styles.providerName}>{d.provider}</Text>
                        <Badge label={sc.label} variant={sc.variant} size="sm" />
                      </View>
                      <Text style={styles.flatText}>
                        Flat {d.flatNo} · {d.residentName}
                      </Text>
                      {d.description && (
                        <Text style={styles.descText}>{d.description}</Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <Text style={styles.trackingText}>{d.trackingId}</Text>
                    {d.arrivedAt && (
                      <Text style={styles.arrivedText}>
                        {new Date(d.arrivedAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    )}
                  </View>

                  {isAwaiting && (
                    <Button
                      title={isActing ? 'Updating...' : 'Mark Collected'}
                      size="sm"
                      onPress={() => handleMarkCollected(d.id)}
                      disabled={isActing}
                      style={{ marginTop: 8 }}
                      icon={<Ionicons name="checkmark-circle-outline" size={16} color={Colors.textOnPrimary} />}
                    />
                  )}
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Log Delivery Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Log New Delivery</Text>
                <Pressable onPress={() => setModalVisible(false)} hitSlop={8}>
                  <Ionicons name="close" size={22} color={Colors.textSecondary} />
                </Pressable>
              </View>

              <Input
                label="Delivery Provider / Courier *"
                value={providerInput}
                onChangeText={setProviderInput}
                placeholder="e.g. Amazon, Flipkart, Swiggy, Zomato"
              />

              <Input
                label="Flat Number *"
                value={flatInput}
                onChangeText={setFlatInput}
                placeholder="e.g. 204 or A-204"
              />

              <Input
                label="Block / Wing"
                value={blockInput}
                onChangeText={setBlockInput}
                placeholder="e.g. A (optional)"
              />

              <Input
                label="Resident Name"
                value={residentInput}
                onChangeText={setResidentInput}
                placeholder="e.g. Rahul Sharma (optional)"
              />

              <Input
                label="Description"
                value={descInput}
                onChangeText={setDescInput}
                placeholder="e.g. 2 large boxes (optional)"
              />

              <View style={styles.modalBtnRow}>
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={() => setModalVisible(false)}
                  style={{ flex: 1 }}
                  disabled={submitting}
                />
                <Button
                  title={submitting ? 'Logging...' : 'Log Delivery'}
                  onPress={handleCreateDelivery}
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
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  statTile: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  statTileNum: {
    fontSize: 18,
    fontWeight: '800',
  },
  statTileLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    textAlign: 'center',
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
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
  courierSquare: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(5, 150, 105, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  providerName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  flatText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  descText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  trackingText: {
    fontSize: 11,
    color: Colors.primary,
    fontFamily: 'monospace',
    fontWeight: '600',
  },
  arrivedText: {
    fontSize: 11,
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
  modalBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
});
