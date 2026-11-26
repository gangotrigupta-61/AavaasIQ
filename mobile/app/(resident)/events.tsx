import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchSocietyEvents,
  rsvpToEvent,
  cancelEventRsvp,
} from '@/lib/api/events';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import type { CommunityEvent } from '@/lib/types';

export default function ResidentEventsScreen() {
  const { profile } = useAuth();
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    if (!profile?.societyId || !profile?.id) return;
    const res = await fetchSocietyEvents(profile.societyId, profile.id);
    if (res.data) {
      setEvents(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId, profile?.id]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const onRefresh = () => {
    setRefreshing(true);
    loadEvents();
  };

  const handleToggleRsvp = async (event: CommunityEvent) => {
    if (!profile?.id) return;
    setActingId(event.id);

    if (event.isUserRsvpd) {
      const res = await cancelEventRsvp(event.id, profile.id);
      setActingId(null);
      if (res.error) {
        Alert.alert('RSVP Error', res.error);
        return;
      }
      setEvents((prev) =>
        prev.map((e) =>
          e.id === event.id
            ? { ...e, isUserRsvpd: false, rsvpCount: Math.max(0, e.rsvpCount - 1) }
            : e
        )
      );
    } else {
      const res = await rsvpToEvent(event.id, profile.id);
      setActingId(null);
      if (res.error) {
        Alert.alert('RSVP Error', res.error);
        return;
      }
      setEvents((prev) =>
        prev.map((e) =>
          e.id === event.id
            ? { ...e, isUserRsvpd: true, rsvpCount: e.rsvpCount + 1 }
            : e
        )
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Community Events</Text>
        <Text style={styles.headerSubtitle}>Discover & RSVP to upcoming society gatherings</Text>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : events.length === 0 ? (
        <EmptyState
          title="No upcoming events"
          description="There are currently no community events scheduled in your society."
          icon="calendar-outline"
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
          {events.map((item) => {
            const eventDate = new Date(item.date);
            const monthStr = eventDate.toLocaleString('en-US', { month: 'short' }).toUpperCase();
            const dayStr = eventDate.getDate();

            return (
              <Card key={item.id} style={styles.eventCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.dateBadge}>
                    <Text style={styles.dateMonth}>{monthStr}</Text>
                    <Text style={styles.dateDay}>{dayStr}</Text>
                  </View>

                  <View style={styles.headerDetails}>
                    <View style={styles.categoryRow}>
                      <Badge
                        label={item.category || 'Event'}
                        variant={
                          item.category === 'festival'
                            ? 'success'
                            : item.category === 'sports'
                            ? 'info'
                            : 'neutral'
                        }
                        size="sm"
                      />
                      <Text style={styles.rsvpBadgeText}>
                        <Ionicons name="people" size={12} color={Colors.textSecondary} />{' '}
                        {item.rsvpCount} going
                      </Text>
                    </View>
                    <Text style={styles.eventTitle}>{item.title}</Text>
                  </View>
                </View>

                {item.description ? (
                  <Text style={styles.eventDescription}>{item.description}</Text>
                ) : null}

                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
                    <Text style={styles.metaText}>{item.time}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="location-outline" size={14} color={Colors.textMuted} />
                    <Text style={styles.metaText}>{item.venue}</Text>
                  </View>
                </View>

                <View style={styles.footerRow}>
                  <Text style={styles.organiserText}>By {item.organiser}</Text>
                  <Button
                    title={
                      actingId === item.id
                        ? 'Updating...'
                        : item.isUserRsvpd
                        ? 'Going ✓'
                        : 'RSVP'
                    }
                    variant={item.isUserRsvpd ? 'outline' : 'primary'}
                    size="sm"
                    onPress={() => handleToggleRsvp(item)}
                    disabled={actingId !== null}
                    icon={
                      <Ionicons
                        name={item.isUserRsvpd ? 'checkmark-circle' : 'calendar'}
                        size={14}
                        color={item.isUserRsvpd ? Colors.primary : Colors.textOnPrimary}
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
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textPrimary },
  headerSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  container: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  eventCard: { marginBottom: 16, padding: 16 },
  cardHeader: { flexDirection: 'row', gap: 14, marginBottom: 12 },
  dateBadge: {
    width: 52,
    height: 54,
    borderRadius: 12,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateMonth: { fontSize: 10, fontWeight: '800', color: Colors.primary, letterSpacing: 0.5 },
  dateDay: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary, marginTop: 2 },
  headerDetails: { flex: 1 },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  rsvpBadgeText: { fontSize: 11, color: Colors.textMuted },
  eventTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  eventDescription: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 10,
    marginBottom: 12,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 12, color: Colors.textMuted },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  organiserText: { fontSize: 11, color: Colors.textMuted },
});
