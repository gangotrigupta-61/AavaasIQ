import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchResidentComplaints,
  createResidentComplaint,
} from '@/lib/api/complaints';
import { useResidentComplaintsRealtime } from '@/lib/realtime/useComplaintsRealtime';
import { useNetworkRecovery } from '@/lib/realtime/useNetworkRecovery';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import type { Complaint, ComplaintPriority, ComplaintStatus } from '@/lib/types';

const CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Lift',
  'Garbage',
  'Noise',
  'Security',
  'Maintenance',
  'Other',
];

const PRIORITIES: { label: string; value: ComplaintPriority; color: string }[] = [
  { label: 'Low', value: 'low', color: Colors.textSecondary },
  { label: 'Medium', value: 'medium', color: Colors.info },
  { label: 'High', value: 'high', color: Colors.warning },
  { label: 'Urgent', value: 'urgent', color: Colors.error },
];

export default function ResidentComplaintsScreen() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'open' | 'resolved'>('all');

  // Create Complaint Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Plumbing');
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const flatDisplay = profile?.block
    ? `${profile.block}-${profile.flatNumber || ''}`
    : profile?.flatNumber
    ? `Flat ${profile.flatNumber}`
    : 'Assigned';

  const loadComplaints = useCallback(async () => {
    if (!profile?.id) return;
    const res = await fetchResidentComplaints(profile.id, profile.fullName, flatDisplay);
    if (res.data) {
      setComplaints(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.id, profile?.fullName, flatDisplay]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  // Realtime subscription: updates list live when admin updates status or comments
  useResidentComplaintsRealtime({
    residentId: profile?.id,
    onChange: loadComplaints,
  });

  useNetworkRecovery(loadComplaints);

  const onRefresh = () => {
    setRefreshing(true);
    loadComplaints();
  };

  const handleCreateComplaint = async () => {
    if (!title.trim()) {
      setFormError('Please enter a complaint title.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please enter a description of the issue.');
      return;
    }
    if (!profile?.id || !profile?.societyId) {
      setFormError('Society membership information missing.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const res = await createResidentComplaint(
      {
        residentId: profile.id,
        societyId: profile.societyId,
        title: title.trim(),
        category,
        priority,
        description: description.trim(),
      },
      profile.fullName,
      flatDisplay
    );

    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setModalVisible(false);
    setTitle('');
    setDescription('');
    setCategory('Plumbing');
    setPriority('medium');
    loadComplaints();
    Alert.alert('Complaint Raised', 'Your complaint has been registered. You will be updated on its progress.');
  };

  const filtered = complaints.filter((c) => {
    if (filterTab === 'open') return c.status === 'open' || c.status === 'in_progress';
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
        <View style={styles.headerTextGroup}>
          <Text style={styles.headerTitle}>Complaints</Text>
          <Text style={styles.headerSubtitle}>Raise & track maintenance requests</Text>
        </View>
        <Button
          title="New"
          size="sm"
          onPress={() => {
            setFormError(null);
            setModalVisible(true);
          }}
          icon={<Ionicons name="add" size={16} color={Colors.textOnPrimary} />}
        />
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
            Open ({complaints.filter((c) => ['open', 'in_progress'].includes(c.status)).length})
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, filterTab === 'resolved' && styles.tabBtnActive]}
          onPress={() => setFilterTab('resolved')}
        >
          <Text style={[styles.tabBtnText, filterTab === 'resolved' && styles.tabBtnTextActive]}>
            Resolved ({complaints.filter((c) => ['resolved', 'closed'].includes(c.status)).length})
          </Text>
        </Pressable>
      </View>

      {/* Complaints List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No complaints found"
          description={
            filterTab === 'open'
              ? 'No open maintenance complaints pending.'
              : filterTab === 'resolved'
              ? 'No resolved complaints to show.'
              : 'You have not raised any complaints yet.'
          }
          icon="alert-circle-outline"
          actionLabel="Raise a Complaint"
          onAction={() => {
            setFormError(null);
            setModalVisible(true);
          }}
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
          {filtered.map((item) => (
            <Card key={item.id} style={styles.complaintCard}>
              <View style={styles.cardHeader}>
                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryText}>{item.category.toUpperCase()}</Text>
                </View>
                <View style={styles.statusGroup}>
                  {getStatusBadge(item.status)}
                </View>
              </View>

              <Text style={styles.complaintTitle}>{item.title}</Text>
              <Text style={styles.complaintDesc}>{item.description}</Text>

              <View style={styles.cardFooter}>
                <View style={styles.footerInfoItem}>
                  <Ionicons name="time-outline" size={13} color={Colors.textMuted} />
                  <Text style={styles.footerText}>
                    {new Date(item.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </Text>
                </View>

                <View style={styles.footerInfoItem}>
                  <Ionicons name="flag-outline" size={13} color={Colors.textMuted} />
                  <Text style={styles.footerText}>Priority: {item.priority}</Text>
                </View>

                {item.resolvedAt && (
                  <View style={styles.footerInfoItem}>
                    <Ionicons name="checkmark-circle-outline" size={13} color={Colors.primary} />
                    <Text style={[styles.footerText, { color: Colors.primary }]}>Resolved</Text>
                  </View>
                )}
              </View>
            </Card>
          ))}
        </ScrollView>
      )}

      {/* New Complaint Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Raise Complaint</Text>
              <Pressable onPress={() => setModalVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={Colors.textSecondary} />
              </Pressable>
            </View>

            {formError && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.errorBoxText}>{formError}</Text>
              </View>
            )}

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              <Input
                label="Complaint Title"
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Water seepage in master bedroom"
              />

              <Text style={styles.fieldLabel}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat}
                    style={[styles.chip, category === cat && styles.chipActive]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={styles.fieldLabel}>Priority</Text>
              <View style={styles.priorityRow}>
                {PRIORITIES.map((p) => (
                  <Pressable
                    key={p.value}
                    style={[
                      styles.priorityBtn,
                      priority === p.value && { borderColor: p.color, backgroundColor: `${p.color}20` },
                    ]}
                    onPress={() => setPriority(p.value)}
                  >
                    <Text
                      style={[
                        styles.priorityBtnText,
                        priority === p.value && { color: p.color, fontWeight: '700' },
                      ]}
                    >
                      {p.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Input
                label="Description"
                value={description}
                onChangeText={setDescription}
                placeholder="Describe the issue in detail..."
                multiline
                numberOfLines={4}
                style={{ height: 90, textAlignVertical: 'top' }}
              />
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setModalVisible(false)}
                disabled={submitting}
                style={{ flex: 1 }}
              />
              <Button
                title={submitting ? 'Submitting...' : 'Submit Complaint'}
                onPress={handleCreateComplaint}
                disabled={submitting}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
  },
  headerTextGroup: { flex: 1 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  tabBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tabBtnText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  tabBtnTextActive: { color: Colors.textOnPrimary },
  container: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  complaintCard: { marginBottom: 14, padding: 16 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  categoryBadge: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryText: { fontSize: 10, fontWeight: '700', color: Colors.textSecondary, letterSpacing: 0.5 },
  statusGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  complaintTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginBottom: 6 },
  complaintDesc: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18, marginBottom: 12 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 10,
  },
  footerInfoItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { fontSize: 11, color: Colors.textMuted },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  errorBoxText: { fontSize: 12, color: Colors.error, flex: 1 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 8,
    marginTop: 4,
  },
  chipRow: { flexDirection: 'row', marginBottom: 14 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500' },
  chipTextActive: { color: Colors.textOnPrimary, fontWeight: '700' },
  priorityRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  priorityBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    backgroundColor: Colors.surfaceElevated,
  },
  priorityBtnText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500' },
  modalBtnRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
});
