import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge, BadgeVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { fetchSocietyNotices } from '@/lib/api/notices';
import type { Notice } from '@/lib/types';

const priorityConfig: Record<string, { label: string; variant: BadgeVariant }> = {
  urgent:    { label: 'Urgent',    variant: 'error' },
  important: { label: 'Important', variant: 'warning' },
  normal:    { label: 'General',   variant: 'info' },
};

export default function ResidentNotices() {
  const { profile } = useAuth();

  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadNotices = useCallback(async () => {
    const res = await fetchSocietyNotices(profile?.societyId);
    if (res.data) {
      setNotices(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadNotices();
  }, [loadNotices]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Society Notices</Text>
        <Text style={styles.sub}>Official circulars and community announcements</Text>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : notices.length === 0 ? (
          <EmptyState
            icon={<Ionicons name="notifications-outline" size={44} color={Colors.textMuted} />}
            title="No notices published"
            description="When society administration broadcasts a circular or update, it will appear here."
          />
        ) : (
          notices.map((n) => {
            const p = n.priority || 'normal';
            const cfg = priorityConfig[p] || { label: p, variant: 'neutral' };
            const isExpanded = expandedId === n.id;
            const dateStr = n.publishedAt
              ? new Date(n.publishedAt).toLocaleDateString('en-IN', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Recent';

            return (
              <Pressable key={n.id} onPress={() => setExpandedId(isExpanded ? null : n.id)}>
                <Card style={[styles.card, isExpanded && styles.cardExpanded]}>
                  <View style={styles.cardHeader}>
                    <View style={styles.badgeRow}>
                      <Badge label={cfg.label} variant={cfg.variant} />
                      <Text style={styles.categoryBadge}>{n.category}</Text>
                    </View>
                    <Text style={styles.dateText}>{dateStr}</Text>
                  </View>

                  <Text style={styles.noticeTitle}>{n.title}</Text>
                  <Text
                    style={styles.noticeContent}
                    numberOfLines={isExpanded ? undefined : 3}
                  >
                    {n.content}
                  </Text>

                  <View style={styles.cardFooter}>
                    <View style={styles.authorRow}>
                      <Ionicons name="person-circle-outline" size={16} color={Colors.textMuted} style={{ marginRight: 6 }} />
                      <Text style={styles.authorText}>{n.publishedBy || 'Management Committee'}</Text>
                    </View>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={Colors.textMuted}
                    />
                  </View>
                </Card>
              </Pressable>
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

  card: { marginBottom: 12, padding: 16 },
  cardExpanded: { borderColor: Colors.primary },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryBadge: { fontSize: 11, color: Colors.textMuted, textTransform: 'capitalize' },
  dateText: { fontSize: 12, color: Colors.textMuted },
  noticeTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8, lineHeight: 22 },
  noticeContent: { fontSize: 14, color: Colors.textSecondary, lineHeight: 21, marginBottom: 12 },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 10,
  },
  authorRow: { flexDirection: 'row', alignItems: 'center' },
  authorText: { fontSize: 12, color: Colors.textMuted, fontWeight: '500' },
});
