import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  Pressable,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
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
import {
  fetchServiceProviders,
  createServiceBooking,
  fetchResidentServiceBookings,
} from '@/lib/api/services';
import { useResidentBookingsRealtime } from '@/lib/realtime/useServiceBookingsRealtime';
import { useServiceProvidersRealtime } from '@/lib/realtime/useServiceProvidersRealtime';
import type { ServiceProvider, ServiceBooking } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

const CATEGORIES = [
  'All',
  'Cleaning',
  'Plumbing',
  'Electrical',
  'AC Service',
  'Painting',
  'Beauty',
  'Appliances',
];

const bookingStatusConfig: Record<string, { label: string; variant: BadgeVariant }> = {
  pending:   { label: 'Pending',   variant: 'warning' },
  accepted:  { label: 'Accepted',  variant: 'info' },
  confirmed: { label: 'Accepted',  variant: 'info' },
  completed: { label: 'Completed', variant: 'success' },
  rejected:  { label: 'Rejected',  variant: 'error' },
  declined:  { label: 'Rejected',  variant: 'error' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
};

export default function ResidentServices() {
  const { profile } = useAuth();

  const [activeTab, setActiveTab] = useState<'browse' | 'bookings'>('browse');
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');

  // Booking Modal State
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<ServiceProvider | null>(null);
  const [serviceTitle, setServiceTitle] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadProviders = useCallback(async () => {
    const res = await fetchServiceProviders(profile?.societyId, selectedCategory);
    if (res.data) {
      setProviders(res.data);
    }
  }, [profile?.societyId, selectedCategory]);

  const loadBookings = useCallback(async () => {
    if (!profile) return;
    const res = await fetchResidentServiceBookings(profile.id);
    if (res.data) {
      setBookings(res.data);
    }
  }, [profile]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadProviders(), loadBookings()]);
    setLoading(false);
    setRefreshing(false);
  }, [loadProviders, loadBookings]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadAll();
  }, [loadAll]);

  // Realtime updates: booking status changes (Accepted / Rejected / Completed)
  useResidentBookingsRealtime({
    residentId: profile?.id,
    onUpdate: (updatedRow) => {
      setBookings((prev) =>
        prev.map((b) =>
          b.id === updatedRow.id
            ? { ...b, status: updatedRow.status as ServiceBooking['status'] }
            : b
        )
      );
      showToast(`Booking updated: Status is now ${updatedRow.status.toUpperCase()}`);
    },
    onInsert: () => {
      loadBookings();
    },
  });

  // Realtime updates: provider catalog changes
  useServiceProvidersRealtime({
    societyId: profile?.societyId,
    onChanged: () => {
      loadProviders();
    },
  });

  const handleOpenBooking = (provider: ServiceProvider) => {
    setSelectedProvider(provider);
    setServiceTitle(`${provider.category} Service`);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setScheduledDate(tomorrow.toISOString().split('T')[0]);
    setScheduledTime('10:00');
    setNotes('');
    setFormError(null);
    setBookingModalVisible(true);
  };

  const handleConfirmBooking = async () => {
    if (!selectedProvider || !profile) return;
    if (!serviceTitle.trim()) {
      setFormError('Please enter a service description.');
      return;
    }
    if (!scheduledDate || !scheduledTime) {
      setFormError('Please select scheduled date and time.');
      return;
    }

    const scheduledAt = `${scheduledDate}T${scheduledTime}:00`;
    setSubmitting(true);
    setFormError(null);

    const res = await createServiceBooking(
      {
        providerId: selectedProvider.id,
        serviceTitle: serviceTitle.trim(),
        scheduledAt,
        amount: selectedProvider.startingPrice || 300,
        description: notes.trim() || undefined,
      },
      profile
    );

    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setBookingModalVisible(false);
    showToast('Booking request sent! Waiting for provider acceptance.');
    if (res.data) {
      setBookings((prev) => [res.data!, ...prev]);
    }
    setActiveTab('bookings');
  };

  const filteredProviders = providers.filter((p) => {
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <View style={styles.container}>
      {/* ── Toast Banner ────────────────────────────────────────────── */}
      {toastMessage && (
        <View style={styles.toast}>
          <Ionicons name="information-circle" size={18} color="#22c55e" style={{ marginRight: 8 }} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* ── Tabs Header ─────────────────────────────────────────────── */}
      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabItem, activeTab === 'browse' && styles.tabItemActive]}
          onPress={() => setActiveTab('browse')}
        >
          <Ionicons
            name="construct-outline"
            size={18}
            color={activeTab === 'browse' ? Colors.primary : Colors.textMuted}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.tabText, activeTab === 'browse' && styles.tabTextActive]}>
            Book Services
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabItem, activeTab === 'bookings' && styles.tabItemActive]}
          onPress={() => setActiveTab('bookings')}
        >
          <Ionicons
            name="calendar-outline"
            size={18}
            color={activeTab === 'bookings' ? Colors.primary : Colors.textMuted}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.tabText, activeTab === 'bookings' && styles.tabTextActive]}>
            My Bookings ({bookings.length})
          </Text>
        </Pressable>
      </View>

      {/* ── Tab Content ─────────────────────────────────────────────── */}
      {activeTab === 'browse' ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        >
          {/* Search bar */}
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search providers by name or trade..."
              placeholderTextColor={Colors.inputPlaceholder}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {/* Category Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <Pressable
                  key={cat}
                  style={[styles.categoryChip, active && styles.categoryChipActive]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{cat}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Providers List */}
          {loading ? (
            <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
          ) : filteredProviders.length === 0 ? (
            <EmptyState
              icon={<Ionicons name="construct-outline" size={44} color={Colors.textMuted} />}
              title="No service providers found"
              description="There are currently no registered service providers in this category for your society."
            />
          ) : (
            filteredProviders.map((provider) => (
              <Card key={provider.id} style={styles.providerCard}>
                <View style={styles.providerHeader}>
                  <View style={styles.providerAvatar}>
                    <Text style={styles.providerAvatarText}>{provider.name[0]?.toUpperCase() || 'P'}</Text>
                  </View>
                  <View style={styles.providerDetails}>
                    <View style={styles.providerNameRow}>
                      <Text style={styles.providerName}>{provider.name}</Text>
                      <Badge
                        label={provider.available ? 'Available' : 'Busy'}
                        variant={provider.available ? 'success' : 'neutral'}
                      />
                    </View>
                    <Text style={styles.providerCategory}>{provider.category}</Text>
                    <View style={styles.ratingRow}>
                      <Ionicons name="star" size={14} color="#f59e0b" style={{ marginRight: 4 }} />
                      <Text style={styles.ratingText}>
                        {provider.rating.toFixed(1)} ({provider.reviewCount} reviews)
                      </Text>
                      {provider.experience ? (
                        <>
                          <Text style={styles.bullet}>·</Text>
                          <Text style={styles.ratingText}>{provider.experience}</Text>
                        </>
                      ) : null}
                    </View>
                  </View>
                </View>

                {provider.bio ? <Text style={styles.providerBio} numberOfLines={2}>{provider.bio}</Text> : null}

                <View style={styles.providerFooter}>
                  <View>
                    <Text style={styles.priceLabel}>Starting from</Text>
                    <Text style={styles.priceValue}>{formatCurrency(provider.startingPrice || 300)}</Text>
                  </View>
                  <Button
                    title="Book Now"
                    size="sm"
                    onPress={() => handleOpenBooking(provider)}
                    disabled={!provider.available}
                  />
                </View>
              </Card>
            ))
          )}
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        >
          {loading ? (
            <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
          ) : bookings.length === 0 ? (
            <EmptyState
              icon={<Ionicons name="calendar-outline" size={44} color={Colors.textMuted} />}
              title="No service bookings yet"
              description="Browse local society providers and book verified assistance anytime."
              actionLabel="Browse Providers"
              onAction={() => setActiveTab('browse')}
            />
          ) : (
            bookings.map((booking) => {
              const cfg = bookingStatusConfig[booking.status] || { label: booking.status, variant: 'neutral' };
              const sched = new Date(booking.scheduledAt);
              const schedFormatted = isNaN(sched.getTime())
                ? booking.scheduledAt
                : `${sched.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} at ${sched.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}`;

              return (
                <Card key={booking.id} style={styles.bookingCard}>
                  <View style={styles.bookingHeader}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.bookingTitle}>{booking.serviceTitle || booking.service}</Text>
                      <Text style={styles.bookingProvider}>
                        Provider: {booking.providerName || 'Assigned Provider'}
                      </Text>
                    </View>
                    <Badge label={cfg.label} variant={cfg.variant} size="md" />
                  </View>

                  <View style={styles.bookingMetaRow}>
                    <View style={styles.metaItem}>
                      <Ionicons name="time-outline" size={15} color={Colors.textMuted} style={{ marginRight: 6 }} />
                      <Text style={styles.metaText}>{schedFormatted}</Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Ionicons name="cash-outline" size={15} color={Colors.textMuted} style={{ marginRight: 6 }} />
                      <Text style={styles.metaText}>{formatCurrency(booking.amount)}</Text>
                    </View>
                  </View>

                  {booking.notes ? (
                    <Text style={styles.bookingNotes} numberOfLines={2}>
                      Note: {booking.notes}
                    </Text>
                  ) : null}
                </Card>
              );
            })
          )}
        </ScrollView>
      )}

      {/* ── Booking Modal ───────────────────────────────────────────── */}
      <Modal visible={bookingModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Book Service</Text>
              <Pressable onPress={() => setBookingModalVisible(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </Pressable>
            </View>

            {selectedProvider && (
              <View style={styles.modalProviderBanner}>
                <Text style={styles.modalProviderName}>{selectedProvider.name}</Text>
                <Text style={styles.modalProviderSub}>
                  {selectedProvider.category} · Starts at {formatCurrency(selectedProvider.startingPrice || 300)}
                </Text>
              </View>
            )}

            {formError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>Service Requirement</Text>
            <TextInput
              style={styles.modalInput}
              value={serviceTitle}
              onChangeText={setServiceTitle}
              placeholder="e.g. Tap Leak Repair, Deep Kitchen Cleaning"
              placeholderTextColor={Colors.inputPlaceholder}
            />

            <View style={styles.dateTimeRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.inputLabel}>Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={scheduledDate}
                  onChangeText={setScheduledDate}
                  placeholder="2026-10-24"
                  placeholderTextColor={Colors.inputPlaceholder}
                />
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.inputLabel}>Time (HH:MM)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={scheduledTime}
                  onChangeText={setScheduledTime}
                  placeholder="10:00"
                  placeholderTextColor={Colors.inputPlaceholder}
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Special Instructions / Notes</Text>
            <TextInput
              style={[styles.modalInput, { height: 70, textAlignVertical: 'top' }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Add apartment directions or specific issue details..."
              placeholderTextColor={Colors.inputPlaceholder}
              multiline
            />

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="secondary"
                onPress={() => setBookingModalVisible(false)}
                style={{ flex: 1, marginRight: 8 }}
              />
              <Button
                title="Confirm Booking"
                variant="primary"
                loading={submitting}
                onPress={handleConfirmBooking}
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
  scrollContent: { padding: 16, paddingBottom: 40 },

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

  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    backgroundColor: Colors.surface,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: Colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  tabTextActive: {
    color: Colors.primary,
  },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: 12,
  },
  searchInput: { flex: 1, color: Colors.inputText, fontSize: 14 },

  categoryScroll: { marginBottom: 16 },
  categoryChip: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginRight: 8,
  },
  categoryChipActive: {
    backgroundColor: '#052e16',
    borderColor: Colors.primary,
  },
  categoryText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
  categoryTextActive: { color: '#86efac', fontWeight: '700' },

  providerCard: { marginBottom: 14, padding: 16 },
  providerHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  providerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  providerAvatarText: { color: Colors.textOnPrimary, fontSize: 20, fontWeight: '700' },
  providerDetails: { flex: 1 },
  providerNameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  providerName: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  providerCategory: { fontSize: 13, color: Colors.textSecondary, marginTop: 1 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  ratingText: { fontSize: 12, color: Colors.textMuted },
  bullet: { marginHorizontal: 6, color: Colors.textMuted },
  providerBio: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18, marginBottom: 12 },
  providerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 12,
  },
  priceLabel: { fontSize: 11, color: Colors.textMuted },
  priceValue: { fontSize: 16, fontWeight: '800', color: Colors.primary },

  bookingCard: { marginBottom: 12, padding: 16 },
  bookingHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  bookingTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  bookingProvider: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  bookingMetaRow: { flexDirection: 'row', gap: 16, marginTop: 4, marginBottom: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center' },
  metaText: { fontSize: 12, color: Colors.textMuted },
  bookingNotes: { fontSize: 12, color: Colors.textSecondary, fontStyle: 'italic', marginTop: 4 },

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
  modalProviderBanner: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  modalProviderName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  modalProviderSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  inputLabel: { fontSize: 13, fontWeight: '500', color: Colors.textSecondary, marginBottom: 6 },
  modalInput: {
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
  dateTimeRow: { flexDirection: 'row', marginBottom: 4 },
  modalActions: { flexDirection: 'row', marginTop: 8 },
  errorBox: { backgroundColor: '#310b0b', borderColor: Colors.error, borderWidth: 1, borderRadius: 8, padding: 10, marginBottom: 12 },
  errorText: { color: '#f87171', fontSize: 12 },
});
