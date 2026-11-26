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
  fetchAdminComplaints,
  updateAdminComplaintStatus,
  updateAdminComplaintPriority,
} from '@/lib/api/complaints';
import { useAdminComplaintsRealtime } from '@/lib/realtime/useComplaintsRealtime';
import { useNetworkRecovery } from '@/lib/realtime/useNetworkRecovery';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import type { Complaint, ComplaintPriority, ComplaintStatus } from '@/lib/types';

export default function AdminComplaintsScreen() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'open' | 'in_progress' | 'resolved'>('all');
  const [actionId, setActionId] = useState<string | null>(null);

  const loadComplaints = useCallback(async () => {
    if (!profile?.societyId) return;
    const res = await fetchAdminComplaints(profile.societyId);
    if (res.data) {
      setComplaints(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  // Realtime subscription: updates automatically when resident creates a ticket
  useAdminComplaintsRealtime({
    societyId: profile?.societyId,
    onChange: loadComplaints,
  });

  useNetworkRecovery(loadComplaints);

  const onRefresh = () => {
    setRefreshing(true);
    loadComplaints();
  };

  const handleUpdateStatus = async (complaint: Complaint, nextStatus: ComplaintStatus) => {
    setActionId(complaint.id);
    const res = await updateAdminComplaintStatus(complaint.id, nextStatus);
    setActionId(null);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    loadComplaints();
  };

  const handlePriorityPrompt = (complaint: Complaint) => {
    Alert.alert(
      'Update Priority',
      `Select priority level for "${complaint.title}"`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Low',
          onPress: async () => {
            await updateAdminComplaintPriority(complaint.id, 'low');
            loadComplaints();
          },
        },
        {
          text: 'Medium',
          onPress: async () => {
            await updateAdminComplaintPriority(complaint.id, 'medium');
            loadComplaints();
          },
        },
        {
          text: 'High',
          onPress: async () => {
            await updateAdminComplaintPriority(complaint.id, 'high');
            loadComplaints();
          },
        },
        {
          text: 'Urgent',
          style: 'destructive',
          onPress: async () => {
            await updateAdminComplaintPriority(complaint.id, 'urgent');
            loadComplaints();
          },
        },
      ]
    );
  };

  const filtered = complaints.filter((c) => {
    const q = search.toLowerCase().trim();
    const matchSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.residentName.toLowerCase().includes(q) ||
      c.flat.toLowerCase().includes(q);

    if (!matchSearch) return false;

    if (filterTab === 'open') return c.status === 'open';
    if (filterTab === 'in_progress') return c.status === 'in_progress';
    if (filterTab === 'resolved') return c.status === 'resolved' || c.status === 'closed';
    return true;
  });

  const getStatusBadge = (status: ComplaintStatus) => {
    switch (status) {
      case 'open':
        return <Badge label="Open" variant="warning" size="sm" />;
      case 'in_progress':
        return <Badge label="In Progress" variant="info" size="sm" />;
      case 'resolved':
        return <Badge label="Resolved" variant="success" size="sm" />;
      case 'closed':
        return <Badge label="Closed" variant="neutral" size="sm" />;
      default:
        return <Badge label={status} variant="neutral" size="sm" />;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Complaint Management</Text>
        <Text style={styles.headerSubtitle}>Assign, investigate & resolve resident issues</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search complaints, resident, flat..."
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

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        <Pressable
          style={[styles.tabBtn, filterTab === 'all' && styles.tabBtnActive]}
          onPress={() => setFilterTab('all')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'all' && styles.tabBtnTextActive]}>
            All ({complaints.length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, filterTab === 'open' && styles.tabBtnActive]}
          onPress={() => setFilterTab('open')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'open' && styles.tabBtnTextActive]}>
            Open ({complaints.filter((c) => c.status === 'open').length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, filterTab === 'in_progress' && styles.tabBtnActive]}
          onPress={() => setFilterTab('in_progress')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'in_progress' && styles.tabBtnTextActive]}>
            In Progress ({complaints.filter((c) => c.status === 'in_progress').length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, filterTab === 'resolved' && styles.tabBtnActive]}
          onPress={() => setFilterTab('resolved')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'resolved' && styles.tabBtnTextActive]}>
            Resolved
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No complaints found"
          description={
            search
              ? 'No complaints match your query.'
              : filterTab === 'open'
              ? 'No open complaints pending.'
              : 'No complaints in this category.'
          }
          icon="alert-circle-outline"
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
            const isActing = actionId === item.id;

            return (
              <Card key={item.id} style={styles.complaintCard}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.residentName}>
                      {item.residentName} · <Text style={styles.flatText}>{item.flat}</Text>
                    </Text>
                    <Text style={styles.categoryText}>{item.category.toUpperCase()}</Text>
                  </View>

                  <View style={styles.badgeGroup}>
                    <Pressable onPress={() => handlePriorityPrompt(item)}>
                      <Badge
                        label={item.priority.toUpperCase()}
                        variant={
                          item.priority === 'urgent'
                            ? 'error'
                            : item.priority === 'high'
                            ? 'warning'
                            : 'neutral'
                        }
                        size="sm"
                      />
                    </Pressable>
                    {getStatusBadge(item.status)}
                  </View>
                </View>

                <Text style={styles.complaintTitle}>{item.title}</Text>
                <Text style={styles.complaintDesc}>{item.description}</Text>

                <View style={styles.actionRow}>
                  {item.status === 'open' && (
                    <Button
                      title={isActing ? 'Updating...' : 'Start Progress'}
                      size="sm"
                      onPress={() => handleUpdateStatus(item, 'in_progress')}
                      disabled={isActing}
                      icon={<Ionicons name="play" size={14} color={Colors.textOnPrimary} />}
                      style={{ flex: 1 }}
                    />
                  )}

                  {item.status === 'in_progress' && (
                    <Button
                      title={isActing ? 'Resolving...' : 'Mark Resolved'}
                      size="sm"
                      onPress={() => handleUpdateStatus(item, 'resolved')}
                      disabled={isActing}
                      icon={<Ionicons name="checkmark-done" size={14} color={Colors.textOnPrimary} />}
                      style={{ flex: 1 }}
                    />
                  )}

                  {item.status === 'resolved' && (
                    <Button
                      title="Reopen Ticket"
                      variant="outline"
                      size="sm"
                      onPress={() => handleUpdateStatus(item, 'open')}
                      disabled={isActing}
                      style={{ flex: 1 }}
                    />
                  )}

                  <Button
                    title="Priority"
                    variant="outline"
                    size="sm"
                    onPress={() => handlePriorityPrompt(item)}
                    icon={<Ionicons name="flag-outline" size={14} color={Colors.textPrimary} />}
                    style={{ flex: 0.8 }}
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: Colors.inputText, paddingVertical: 0 },
  tabsRow: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 12, gap: 8 },
  tabBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tabBtnText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  tabBtnTextActive: { color: Colors.textOnPrimary },
  container: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  complaintCard: { marginBottom: 14, padding: 16 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  residentName: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  flatText: { color: Colors.primaryLight },
  categoryText: { fontSize: 10, fontWeight: '700', color: Colors.textMuted, marginTop: 2 },
  badgeGroup: { flexDirection: 'row', gap: 6 },
  complaintTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginBottom: 6 },
  complaintDesc: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18, marginBottom: 14 },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 12,
  },
});
