import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchAdminServiceProviders,
  toggleAdminProviderAvailability,
} from '@/lib/api/admin';
import { useServiceProvidersRealtime } from '@/lib/realtime/useServiceProvidersRealtime';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency, getInitials } from '@/lib/utils';
import type { ServiceProvider } from '@/lib/types';

export default function AdminServicesScreen() {
  const { profile } = useAuth();
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    if (!profile?.societyId) return;
    const res = await fetchAdminServiceProviders(profile.societyId);
    if (res.data) {
      setProviders(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  useServiceProvidersRealtime({
    societyId: profile?.societyId,
    onChanged: loadProviders,
  });

  const onRefresh = () => {
    setRefreshing(true);
    loadProviders();
  };

  const handleToggle = async (provider: ServiceProvider) => {
    const nextStatus = !provider.available;
    setTogglingId(provider.id);

    // Optimistic UI update
    setProviders((prev) =>
      prev.map((p) => (p.id === provider.id ? { ...p, available: nextStatus } : p))
    );

    const res = await toggleAdminProviderAvailability(provider.id, nextStatus);
    setTogglingId(null);

    if (res.error) {
      // Revert optimistic update
      setProviders((prev) =>
        prev.map((p) => (p.id === provider.id ? { ...p, available: provider.available } : p))
      );
      Alert.alert('Update Failed', res.error);
    }
  };

  const categories = ['All', ...Array.from(new Set(providers.map((p) => p.category))).sort()];

  const filtered = providers.filter((p) => {
    const q = search.toLowerCase().trim();
    const matchSearch =
      !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
    return matchSearch && matchCat;
  });

  const availableCount = providers.filter((p) => p.available).length;
  const unavailableCount = providers.length - availableCount;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Service Providers</Text>
        <Text style={styles.headerSubtitle}>Manage contractor & technician availability</Text>
      </View>

      {/* Summary Cards */}
      <View style={styles.summaryRow}>
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>AVAILABLE NOW</Text>
          <Text style={[styles.summaryVal, { color: Colors.primary }]}>{availableCount}</Text>
        </Card>
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>UNAVAILABLE</Text>
          <Text style={[styles.summaryVal, { color: Colors.textMuted }]}>{unavailableCount}</Text>
        </Card>
      </View>

      {/* Search Input */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by provider name or category..."
          placeholderTextColor={Colors.inputPlaceholder}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={Colors.textMuted} />
          </Pressable>
        )}
      </View>

      {/* Category Filter Chips */}
      {categories.length > 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {categories.map((cat) => (
            <Pressable
              key={cat}
              style={[styles.chip, selectedCategory === cat && styles.chipActive]}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text style={[styles.chipText, selectedCategory === cat && styles.chipTextActive]}>
                {cat}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No providers found"
          description={
            search
              ? 'No service providers match your search.'
              : 'No service providers listed in this society.'
          }
          icon="construct-outline"
        />
      ) : (
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
        >
          {filtered.map((item) => {
            const isToggling = togglingId === item.id;
            const initials = getInitials(item.name);

            return (
              <Card key={item.id} style={styles.providerCard}>
                <View style={styles.cardTopRow}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials}</Text>
                  </View>

                  <View style={styles.providerInfo}>
                    <View style={styles.nameRow}>
                      <Text style={styles.providerName}>{item.name}</Text>
                      {item.verified && (
                        <Ionicons name="shield-checkmark" size={15} color={Colors.primary} />
                      )}
                    </View>
                    <Text style={styles.categorySub}>{item.category}</Text>
                    <View style={styles.ratingRow}>
                      <Ionicons name="star" size={13} color="#eab308" />
                      <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
                      <Text style={styles.reviewText}>({item.reviewCount} reviews)</Text>
                    </View>
                  </View>

                  <Badge
                    label={item.available ? 'Available' : 'Offline'}
                    variant={item.available ? 'success' : 'neutral'}
                    size="sm"
                  />
                </View>

                <View style={styles.cardFooter}>
                  <View>
                    <Text style={styles.priceLabel}>Starting from</Text>
                    <Text style={styles.priceVal}>{formatCurrency(item.startingPrice)}</Text>
                  </View>

                  <Button
                    title={
                      isToggling
                        ? 'Updating...'
                        : item.available
                        ? 'Set Unavailable'
                        : 'Set Available'
                    }
                    variant={item.available ? 'outline' : 'primary'}
                    size="sm"
                    onPress={() => handleToggle(item)}
                    disabled={isToggling}
                    icon={
                      <Ionicons
                        name={item.available ? 'pause-outline' : 'play-outline'}
                        size={14}
                        color={item.available ? Colors.textPrimary : Colors.textOnPrimary}
                      />
                    }
                  />
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  summaryRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, marginBottom: 12 },
  summaryCard: { flex: 1, padding: 14, alignItems: 'center' },
  summaryLabel: { fontSize: 10, fontWeight: '700', color: Colors.textMuted, letterSpacing: 0.5 },
  summaryVal: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: Colors.inputText, paddingVertical: 0 },
  chipRow: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500' },
  chipTextActive: { color: Colors.textOnPrimary, fontWeight: '700' },
  container: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  providerCard: { marginBottom: 12, padding: 16 },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#b45309',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '800', color: '#fff' },
  providerInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  providerName: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  categorySub: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  ratingText: { fontSize: 12, fontWeight: '700', color: Colors.textPrimary },
  reviewText: { fontSize: 11, color: Colors.textMuted },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 12,
  },
  priceLabel: { fontSize: 10, color: Colors.textMuted },
  priceVal: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary, marginTop: 2 },
});
