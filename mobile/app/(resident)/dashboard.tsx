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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import { useTheme } from '@/lib/theme/ThemeContext';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { fetchResidentDashboardStats, ResidentDashboardData } from '@/lib/api/dashboard';
import { formatCurrency, getInitials } from '@/lib/utils';

export default function ResidentDashboard() {
  const { profile } = useAuth();
  const { theme, colors, resolvedScheme } = useTheme();
  const isDark = resolvedScheme === 'dark';
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<ResidentDashboardData | null>(null);

  const loadData = useCallback(async () => {
    if (!profile) return;
    const res = await fetchResidentDashboardStats(profile.id, profile.societyId);
    if (res.data) {
      setData(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  if (loading && !data) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: isDark ? theme.bg : '#ffffff' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const flatDisplay = profile?.block
    ? `${profile.block}-${profile.flatNumber || ''}`
    : profile?.flatNumber || 'Flat';

  const isVerified = profile?.verificationStatus === 'verified';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: isDark ? theme.bg : '#ffffff' }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* ── Welcome Header ─────────────────────────────────────────── */}
      <View
        style={[
          styles.welcomeCard,
          {
            backgroundColor: isDark ? theme.surface : '#ffffff',
            borderColor: isDark ? theme.borderLight : '#e2e8f0',
          },
        ]}
      >
        <View style={styles.welcomeRow}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>{getInitials(profile?.fullName || 'Resident')}</Text>
          </View>
          <View style={styles.welcomeInfo}>
            <View style={styles.nameRow}>
              <Text
                style={[
                  styles.userName,
                  { color: isDark ? colors.textPrimary : '#0f172a' },
                ]}
                numberOfLines={1}
              >
                {profile?.fullName || 'Resident'}
              </Text>
              <Badge
                label={isVerified ? 'Verified' : 'Pending'}
                variant={isVerified ? 'success' : 'warning'}
                size="sm"
              />
            </View>
            <Text
              style={[
                styles.userSub,
                { color: isDark ? colors.textSecondary : '#475569' },
              ]}
            >
              {flatDisplay} · {profile?.societyName || 'AavaasIQ Society'}
            </Text>
          </View>
        </View>
      </View>

      {/* ── Key Metrics ────────────────────────────────────────────── */}
      <View style={styles.statsRow}>
        <StatCard
          title="Complaints"
          value={data?.activeComplaintsCount ?? 0}
          subtitle="Active / Open"
          icon={<Ionicons name="alert-circle-outline" size={18} color={colors.warning} />}
          accentColor={colors.warning}
        />
        <StatCard
          title="Maintenance"
          value={data?.pendingMaintenance ? formatCurrency(data.pendingMaintenance.amount) : 'Paid'}
          subtitle={data?.pendingMaintenance ? `Due ${data.pendingMaintenance.dueDate}` : 'Up to date'}
          icon={
            <Ionicons
              name="receipt-outline"
              size={18}
              color={data?.pendingMaintenance ? colors.error : colors.primary}
            />
          }
          accentColor={data?.pendingMaintenance ? colors.error : colors.primary}
        />
        <StatCard
          title="Visitors"
          value={data?.todayVisitorCount ?? 0}
          subtitle={`${data?.expectedVisitorCount ?? 0} expected`}
          icon={<Ionicons name="people-outline" size={18} color={colors.info} />}
          accentColor={colors.info}
        />
      </View>

      {/* ── Quick Actions ──────────────────────────────────────────── */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Quick Actions</Text>
      </View>
      <View style={styles.quickActionsGrid}>
        <Pressable
          style={[
            styles.actionTile,
            {
              backgroundColor: isDark ? '#111827' : '#ffffff',
              borderColor: isDark ? '#14532d' : '#e2e8f0',
            },
          ]}
          onPress={() => router.push('/(resident)/visitors')}
        >
          <View style={[styles.actionIconBox, { backgroundColor: colors.primary }]}>
            <Ionicons name="person-add" size={20} color={Colors.textOnPrimary} />
          </View>
          <Text style={[styles.actionLabel, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Add Visitor</Text>
          <Text style={[styles.actionDesc, { color: isDark ? colors.textSecondary : '#475569' }]}>Pre-register gate pass</Text>
        </Pressable>

        <Pressable
          style={[
            styles.actionTile,
            {
              backgroundColor: isDark ? '#111827' : '#ffffff',
              borderColor: isDark ? theme.border : '#e2e8f0',
            },
          ]}
          onPress={() => router.push('/(resident)/services')}
        >
          <View style={[styles.actionIconBox, { backgroundColor: '#2563eb' }]}>
            <Ionicons name="construct" size={20} color={Colors.textOnPrimary} />
          </View>
          <Text style={[styles.actionLabel, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Book Service</Text>
          <Text style={[styles.actionDesc, { color: isDark ? colors.textSecondary : '#475569' }]}>Plumber, cleaner, etc.</Text>
        </Pressable>

        <Pressable
          style={[
            styles.actionTile,
            {
              backgroundColor: isDark ? '#111827' : '#ffffff',
              borderColor: isDark ? theme.border : '#e2e8f0',
            },
          ]}
          onPress={() => router.push('/(resident)/complaints')}
        >
          <View style={[styles.actionIconBox, { backgroundColor: '#dc2626' }]}>
            <Ionicons name="alert-circle" size={20} color={Colors.textOnPrimary} />
          </View>
          <Text style={[styles.actionLabel, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Complaints</Text>
          <Text style={[styles.actionDesc, { color: isDark ? colors.textSecondary : '#475569' }]}>Raise & track tickets</Text>
        </Pressable>

        <Pressable
          style={[
            styles.actionTile,
            {
              backgroundColor: isDark ? '#111827' : '#ffffff',
              borderColor: isDark ? theme.border : '#e2e8f0',
            },
          ]}
          onPress={() => router.push('/(resident)/maintenance')}
        >
          <View style={[styles.actionIconBox, { backgroundColor: '#d97706' }]}>
            <Ionicons name="receipt" size={20} color={Colors.textOnPrimary} />
          </View>
          <Text style={[styles.actionLabel, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Maintenance</Text>
          <Text style={[styles.actionDesc, { color: isDark ? colors.textSecondary : '#475569' }]}>Pay society dues</Text>
        </Pressable>

        <Pressable
          style={[
            styles.actionTile,
            {
              backgroundColor: isDark ? '#111827' : '#ffffff',
              borderColor: isDark ? theme.border : '#e2e8f0',
            },
          ]}
          onPress={() => router.push('/(resident)/events')}
        >
          <View style={[styles.actionIconBox, { backgroundColor: '#7c3aed' }]}>
            <Ionicons name="calendar" size={20} color={Colors.textOnPrimary} />
          </View>
          <Text style={[styles.actionLabel, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Events</Text>
          <Text style={[styles.actionDesc, { color: isDark ? colors.textSecondary : '#475569' }]}>RSVP to gatherings</Text>
        </Pressable>

        <Pressable
          style={[
            styles.actionTile,
            {
              backgroundColor: isDark ? '#111827' : '#ffffff',
              borderColor: isDark ? theme.border : '#e2e8f0',
            },
          ]}
          onPress={() => router.push('/(resident)/emergency')}
        >
          <View style={[styles.actionIconBox, { backgroundColor: '#0284c7' }]}>
            <Ionicons name="warning" size={20} color={Colors.textOnPrimary} />
          </View>
          <Text style={[styles.actionLabel, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Emergency</Text>
          <Text style={[styles.actionDesc, { color: isDark ? colors.textSecondary : '#475569' }]}>Security & hotlines</Text>
        </Pressable>
      </View>

      {/* ── Maintenance Alert (if pending) ─────────────────────────── */}
      {data?.pendingMaintenance && (
        <Pressable onPress={() => router.push('/(resident)/maintenance')}>
          <Card
            style={[
              styles.billCard,
              {
                backgroundColor: isDark ? '#1c1005' : '#fffbeb',
                borderColor: isDark ? '#78350f' : '#fde68a',
              },
            ]}
          >
            <View style={styles.billHeader}>
              <View style={[styles.billIcon, { backgroundColor: isDark ? '#2e1903' : '#fef3c7' }]}>
                <Ionicons name="warning" size={22} color={colors.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.billTitle, { color: isDark ? '#fef3c7' : '#92400e' }]}>
                  {data.pendingMaintenance.title || 'Society Maintenance Bill'}
                </Text>
                <Text style={[styles.billSubtitle, { color: isDark ? '#d97706' : '#b45309' }]}>
                  Due date: {data.pendingMaintenance.dueDate} · Tap to pay
                </Text>
              </View>
              <Text style={[styles.billAmount, { color: isDark ? '#fbbf24' : '#b45309' }]}>
                {formatCurrency(data.pendingMaintenance.amount)}
              </Text>
            </View>
          </Card>
        </Pressable>
      )}

      {/* ── Recent Society Notices ─────────────────────────────────── */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Latest Notices</Text>
        <Pressable onPress={() => router.push('/(resident)/notices')}>
          <Text style={[styles.seeAll, { color: colors.primary }]}>See all</Text>
        </Pressable>
      </View>
      {data?.recentNotices && data.recentNotices.length > 0 ? (
        data.recentNotices.map((n) => (
          <Card
            key={n.id}
            style={[
              styles.noticeCard,
              {
                backgroundColor: isDark ? theme.surface : '#ffffff',
                borderColor: isDark ? theme.borderLight : '#e2e8f0',
              },
            ]}
          >
            <View style={styles.noticeRow}>
              <View style={styles.noticeContent}>
                <View style={styles.noticeTagRow}>
                  <Badge
                    label={n.priority || 'normal'}
                    variant={n.priority === 'urgent' ? 'error' : n.priority === 'important' ? 'warning' : 'info'}
                  />
                  <Text style={[styles.noticeDate, { color: isDark ? colors.textMuted : '#64748b' }]}>
                    {new Date(n.publishedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                  </Text>
                </View>
                <Text
                  style={[styles.noticeTitle, { color: isDark ? colors.textPrimary : '#0f172a' }]}
                  numberOfLines={1}
                >
                  {n.title}
                </Text>
                <Text
                  style={[styles.noticeBody, { color: isDark ? colors.textSecondary : '#475569' }]}
                  numberOfLines={2}
                >
                  {n.content}
                </Text>
              </View>
            </View>
          </Card>
        ))
      ) : (
        <Card
          style={[
            styles.emptyCard,
            {
              backgroundColor: isDark ? theme.surface : '#ffffff',
              borderColor: isDark ? theme.borderLight : '#e2e8f0',
            },
          ]}
        >
          <Text style={[styles.emptyText, { color: isDark ? colors.textMuted : '#64748b' }]}>
            No recent announcements.
          </Text>
        </Card>
      )}

      {/* ── Recent Activity Feed ────────────────────────────────────── */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: isDark ? colors.textPrimary : '#0f172a' }]}>Recent Activity</Text>
      </View>
      {data?.recentActivity && data.recentActivity.length > 0 ? (
        <Card
          style={[
            styles.activityCard,
            {
              backgroundColor: isDark ? theme.surface : '#ffffff',
              borderColor: isDark ? theme.borderLight : '#e2e8f0',
            },
          ]}
        >
          {data.recentActivity.map((item, index) => {
            const isLast = index === (data.recentActivity.length - 1);
            const iconName =
              item.type === 'visitor' ? 'people-outline' :
              item.type === 'delivery' ? 'cube-outline' : 'alert-circle-outline';
            const iconColor =
              item.type === 'visitor' ? colors.info :
              item.type === 'delivery' ? colors.warning : colors.primary;

            return (
              <View
                key={item.id}
                style={[
                  styles.activityRow,
                  !isLast && {
                    borderBottomWidth: 1,
                    borderBottomColor: isDark ? colors.borderLight : '#f1f5f9',
                  },
                ]}
              >
                <View
                  style={[
                    styles.activityIconBox,
                    { backgroundColor: isDark ? colors.surfaceElevated : '#f8fafc' },
                  ]}
                >
                  <Ionicons name={iconName} size={18} color={iconColor} />
                </View>
                <View style={styles.activityInfo}>
                  <Text
                    style={[styles.activityTitle, { color: isDark ? colors.textPrimary : '#0f172a' }]}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[styles.activityDesc, { color: isDark ? colors.textSecondary : '#475569' }]}
                  >
                    {item.description}
                  </Text>
                </View>
                <Text style={[styles.activityTime, { color: isDark ? colors.textMuted : '#64748b' }]}>
                  {item.time}
                </Text>
              </View>
            );
          })}
        </Card>
      ) : (
        <Card
          style={[
            styles.emptyCard,
            {
              backgroundColor: isDark ? theme.surface : '#ffffff',
              borderColor: isDark ? theme.borderLight : '#e2e8f0',
            },
          ]}
        >
          <Text style={[styles.emptyText, { color: isDark ? colors.textMuted : '#64748b' }]}>
            No recent activity logged.
          </Text>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  loadingContainer: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' },

  welcomeCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: 16,
  },
  welcomeRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: { color: Colors.textOnPrimary, fontSize: 18, fontWeight: '700' },
  welcomeInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  userName: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, flex: 1, marginRight: 8 },
  userSub: { fontSize: 13, color: Colors.textSecondary },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  seeAll: { fontSize: 13, color: Colors.primary, fontWeight: '600' },

  quickActionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  actionTile: {
    width: '48%',
    minHeight: 112,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    justifyContent: 'center',
  },
  actionIconBox: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  actionLabel: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary, marginBottom: 2 },
  actionDesc: { fontSize: 11, color: Colors.textSecondary },

  billCard: { backgroundColor: '#1c1005', borderColor: '#78350f', marginBottom: 20 },
  billHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  billIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#2e1903', alignItems: 'center', justifyContent: 'center' },
  billTitle: { fontSize: 14, fontWeight: '700', color: '#fef3c7' },
  billSubtitle: { fontSize: 12, color: '#d97706', marginTop: 2 },
  billAmount: { fontSize: 18, fontWeight: '800', color: '#fbbf24' },

  noticeCard: { marginBottom: 10, padding: 14 },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start' },
  noticeContent: { flex: 1 },
  noticeTagRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  noticeDate: { fontSize: 11, color: Colors.textMuted },
  noticeTitle: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary, marginBottom: 4 },
  noticeBody: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  activityCard: { paddingVertical: 4, paddingHorizontal: 14 },
  activityRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  activityBorder: { borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  activityIconBox: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  activityInfo: { flex: 1, marginRight: 8 },
  activityTitle: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  activityDesc: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  activityTime: { fontSize: 11, color: Colors.textMuted },

  emptyCard: { padding: 20, alignItems: 'center', marginBottom: 16 },
  emptyText: { fontSize: 13, color: Colors.textMuted },
});
