import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge, BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { fetchResidentVisitors, createResidentVisitor } from '@/lib/api/visitors';
import { useResidentVisitorsRealtime } from '@/lib/realtime/useVisitorsRealtime';
import type { Visitor } from '@/lib/types';
import type { VisitorStatus } from '@/lib/supabase/types';

const statusConfig: Record<VisitorStatus, { label: string; variant: BadgeVariant }> = {
  expected: { label: 'Expected', variant: 'info' },
  approved: { label: 'Approved', variant: 'warning' },
  inside:   { label: 'Inside',   variant: 'success' },
  exited:   { label: 'Exited',   variant: 'neutral' },
  rejected: { label: 'Rejected', variant: 'error' },
};

const PURPOSES: Visitor['purpose'][] = ['guest', 'delivery', 'service', 'cab', 'other'];

export default function ResidentVisitors() {
  const { profile } = useAuth();

  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | VisitorStatus>('all');
  const [search, setSearch] = useState('');

  // Pre-register modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState<Visitor['purpose']>('guest');
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadVisitors = useCallback(async () => {
    if (!profile) return;
    const flatDisplay = profile.block
      ? `${profile.block}-${profile.flatNumber || ''}`
      : profile.flatNumber || 'Flat';

    const res = await fetchResidentVisitors(profile.id, profile.fullName, flatDisplay);
    if (res.data) {
      setVisitors(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile]);

  useEffect(() => {
    loadVisitors();
  }, [loadVisitors]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadVisitors();
  }, [loadVisitors]);

  // Realtime subscription: updates visitor status when security acts
  useResidentVisitorsRealtime({
    residentId: profile?.id,
    onUpdate: (updatedRow) => {
      setVisitors((prev) =>
        prev.map((v) =>
          v.id === updatedRow.id
            ? {
                ...v,
                status: updatedRow.status as VisitorStatus,
                arrivedAt: updatedRow.arrived_at ?? undefined,
                exitedAt: updatedRow.exited_at ?? undefined,
              }
            : v
        )
      );
      showToast(`Visitor update: ${updatedRow.visitor_name} is now ${updatedRow.status.toUpperCase()}`);
    },
  });

  const handleOpenModal = () => {
    setName('');
    setPhone('');
    setPurpose('guest');
    setVisitDate(new Date().toISOString().split('T')[0]);
    setVisitTime('14:00');
    setErrorMsg(null);
    setModalVisible(true);
  };

  const handleCreateVisitor = async () => {
    if (!profile) return;
    if (!name.trim()) {
      setErrorMsg('Please enter the visitor’s full name.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const res = await createResidentVisitor(
      {
        name: name.trim(),
        purpose,
        phone: phone.trim() || undefined,
        date: visitDate || undefined,
        time: visitTime || undefined,
      },
      profile
    );

    setSubmitting(false);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    setModalVisible(false);
    showToast(`Visitor pre-registered! Pass Code: ${res.data?.passCode}`);
    if (res.data) {
      setVisitors((prev) => [res.data!, ...prev]);
    }
  };

  const filteredVisitors = visitors.filter((v) => {
    const matchesFilter = filter === 'all' || v.status === filter;
    const matchesSearch = !search.trim() || v.name.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <View style={styles.container}>
      {/* ── Toast ─────────────────────────────────────────────────── */}
      {toastMessage && (
        <View style={styles.toast}>
          <Ionicons name="information-circle" size={18} color="#22c55e" style={{ marginRight: 8 }} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* ── Top Bar with Action Button ──────────────────────────────── */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.screenTitle}>Visitors</Text>
          <Text style={styles.screenSub}>Pre-register guests and track arrivals</Text>
        </View>
        <Button
          title="Add Visitor"
          size="sm"
          icon={<Ionicons name="add" size={18} color={Colors.textOnPrimary} />}
          onPress={handleOpenModal}
        />
      </View>

      {/* ── Search & Filters ────────────────────────────────────────── */}
      <View style={styles.filterSection}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search visitor by name..."
            placeholderTextColor={Colors.inputPlaceholder}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          {(['all', 'expected', 'approved', 'inside', 'exited'] as const).map((st) => {
            const active = filter === st;
            return (
              <Pressable
                key={st}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilter(st)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {st === 'all' ? 'All Visitors' : st}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Visitor List ────────────────────────────────────────────── */}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : filteredVisitors.length === 0 ? (
          <EmptyState
            icon={<Ionicons name="people-outline" size={44} color={Colors.textMuted} />}
            title="No visitors found"
            description="Pre-register your upcoming visitors so security can grant fast gate entry."
            actionLabel="Pre-register Visitor"
            onAction={handleOpenModal}
          />
        ) : (
          filteredVisitors.map((v) => {
            const cfg = statusConfig[v.status] || { label: v.status, variant: 'neutral' };
            const timeDisplay = v.visitDate ? `${v.visitDate}` : 'Today';

            return (
              <Card key={v.id} style={styles.visitorCard}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.visitorName}>{v.name}</Text>
                    <View style={styles.purposeRow}>
                      <Badge label={v.purpose} variant="neutral" size="sm" />
                      {v.passCode ? (
                        <View style={styles.passCodeBadge}>
                          <Ionicons name="key-outline" size={12} color="#fbbf24" style={{ marginRight: 4 }} />
                          <Text style={styles.passCodeText}>Code: {v.passCode}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <Badge label={cfg.label} variant={cfg.variant} size="md" />
                </View>

                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons name="calendar-outline" size={14} color={Colors.textMuted} style={{ marginRight: 6 }} />
                    <Text style={styles.metaText}>{timeDisplay}</Text>
                  </View>
                  {v.phone ? (
                    <View style={styles.metaItem}>
                      <Ionicons name="call-outline" size={14} color={Colors.textMuted} style={{ marginRight: 6 }} />
                      <Text style={styles.metaText}>{v.phone}</Text>
                    </View>
                  ) : null}
                </View>

                {v.arrivedAt ? (
                  <Text style={styles.timestampText}>
                    Arrived: {new Date(v.arrivedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                  </Text>
                ) : null}
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* ── Pre-register Visitor Modal ───────────────────────────────── */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pre-register Visitor</Text>
              <Pressable onPress={() => setModalVisible(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </Pressable>
            </View>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>Visitor Full Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Rahul Sharma"
              placeholderTextColor={Colors.inputPlaceholder}
            />

            <Text style={styles.inputLabel}>Phone Number (Optional)</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 9876543210"
              placeholderTextColor={Colors.inputPlaceholder}
              keyboardType="phone-pad"
            />

            <Text style={styles.inputLabel}>Visit Purpose</Text>
            <View style={styles.purposeGrid}>
              {PURPOSES.map((p) => {
                const active = purpose === p;
                return (
                  <Pressable
                    key={p}
                    style={[styles.purposeButton, active && styles.purposeButtonActive]}
                    onPress={() => setPurpose(p)}
                  >
                    <Text style={[styles.purposeButtonText, active && styles.purposeButtonTextActive]}>
                      {p}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.dateTimeRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.inputLabel}>Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  value={visitDate}
                  onChangeText={setVisitDate}
                  placeholder="2026-10-24"
                  placeholderTextColor={Colors.inputPlaceholder}
                />
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.inputLabel}>Expected Time</Text>
                <TextInput
                  style={styles.input}
                  value={visitTime}
                  onChangeText={setVisitTime}
                  placeholder="14:00"
                  placeholderTextColor={Colors.inputPlaceholder}
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="secondary"
                onPress={() => setModalVisible(false)}
                style={{ flex: 1, marginRight: 8 }}
              />
              <Button
                title="Save Visitor"
                variant="primary"
                loading={submitting}
                onPress={handleCreateVisitor}
                style={{ flex: 1, marginLeft: 8 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  flex: { flex: 1 },
  listContent: { padding: 16, paddingBottom: 40 },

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

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  screenTitle: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  screenSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },

  filterSection: { paddingHorizontal: 16, marginBottom: 8 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: 10,
  },
  searchInput: { flex: 1, color: Colors.inputText, fontSize: 14 },
  filterScroll: { marginBottom: 4 },
  filterChip: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginRight: 8,
  },
  filterChipActive: { backgroundColor: '#052e16', borderColor: Colors.primary },
  filterChipText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600', textTransform: 'capitalize' },
  filterChipTextActive: { color: '#86efac' },

  visitorCard: { marginBottom: 12, padding: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  visitorName: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginBottom: 4 },
  purposeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  passCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2e1903',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#78350f',
  },
  passCodeText: { color: '#fbbf24', fontSize: 11, fontWeight: '700' },

  metaRow: { flexDirection: 'row', gap: 16, marginTop: 6 },
  metaItem: { flexDirection: 'row', alignItems: 'center' },
  metaText: { fontSize: 12, color: Colors.textMuted },
  timestampText: { fontSize: 11, color: Colors.primary, marginTop: 6, fontWeight: '500' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary },
  inputLabel: { fontSize: 13, fontWeight: '500', color: Colors.textSecondary, marginBottom: 6 },
  input: {
    backgroundColor: Colors.inputBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    color: Colors.inputText,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 12,
  },
  purposeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  purposeButton: {
    backgroundColor: Colors.inputBg,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  purposeButtonActive: { backgroundColor: '#052e16', borderColor: Colors.primary },
  purposeButtonText: { fontSize: 12, color: Colors.textSecondary, textTransform: 'capitalize' },
  purposeButtonTextActive: { color: '#86efac', fontWeight: '700' },

  dateTimeRow: { flexDirection: 'row', marginBottom: 8 },
  modalActions: { flexDirection: 'row', marginTop: 12 },
  errorBox: { backgroundColor: '#310b0b', borderColor: Colors.error, borderWidth: 1, borderRadius: 8, padding: 10, marginBottom: 12 },
  errorText: { color: '#f87171', fontSize: 12 },
});
