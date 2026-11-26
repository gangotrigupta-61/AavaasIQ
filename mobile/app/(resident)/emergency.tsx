import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Linking,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  fetchEmergencyContacts,
  MobileEmergencyContact,
} from '@/lib/api/emergency';
import { Colors } from '@/constants/colors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

export default function ResidentEmergencyScreen() {
  const { profile } = useAuth();
  const [contacts, setContacts] = useState<MobileEmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadContacts = useCallback(async () => {
    const res = await fetchEmergencyContacts(profile?.societyId);
    if (res.data) {
      setContacts(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.societyId]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const onRefresh = () => {
    setRefreshing(true);
    loadContacts();
  };

  const handleCall = (phone: string, name: string) => {
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    const url = `tel:${cleanPhone}`;

    Linking.canOpenURL(url)
      .then((supported) => {
        if (!supported) {
          Alert.alert('Unable to Call', `Phone dialer not supported on this device. Number: ${phone}`);
        } else {
          Linking.openURL(url);
        }
      })
      .catch(() => {
        Alert.alert('Call Failed', `Could not place call to ${name} (${phone}).`);
      });
  };

  const getCategoryIcon = (category: string) => {
    const cat = category.toLowerCase();
    if (cat.includes('medical') || cat.includes('doctor') || cat.includes('hospital')) {
      return { icon: 'medkit' as const, color: '#ef4444' };
    }
    if (cat.includes('fire')) {
      return { icon: 'flame' as const, color: '#f97316' };
    }
    if (cat.includes('police') || cat.includes('security')) {
      return { icon: 'shield-checkmark' as const, color: '#3b82f6' };
    }
    return { icon: 'call' as const, color: Colors.primary };
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Emergency Contacts</Text>
        <Text style={styles.headerSubtitle}>Official verified security & emergency hotlines</Text>
      </View>

      {/* SOS Quick Banner */}
      <View style={styles.bannerContainer}>
        <Pressable
          style={styles.sosCard}
          onPress={() => handleCall('112', 'National Emergency Services')}
        >
          <View style={styles.sosIconBox}>
            <Ionicons name="warning" size={24} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sosTitle}>National Emergency SOS (112)</Text>
            <Text style={styles.sosSubtitle}>Police, Fire & Ambulance Services</Text>
          </View>
          <View style={styles.sosCallBtn}>
            <Ionicons name="call" size={16} color="#fff" />
            <Text style={styles.sosCallBtnText}>CALL</Text>
          </View>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : contacts.length === 0 ? (
        <EmptyState
          title="No emergency contacts configured"
          description="Your society management has not published emergency contact numbers yet."
          icon="warning-outline"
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
          <Text style={styles.sectionHeader}>Society Helplines</Text>
          {contacts.map((item) => {
            const { icon, color } = getCategoryIcon(item.category);

            return (
              <Card key={item.id} style={styles.contactCard}>
                <View style={styles.cardHeader}>
                  <View style={[styles.iconCircle, { backgroundColor: `${color}15` }]}>
                    <Ionicons name={icon} size={20} color={color} />
                  </View>

                  <View style={styles.contactInfo}>
                    <Text style={styles.contactName}>{item.name}</Text>
                    <View style={styles.categoryRow}>
                      <Badge label={item.category} variant="neutral" size="sm" />
                      <Text style={styles.hoursText}>{item.availableHours || '24/7'}</Text>
                    </View>
                  </View>
                </View>

                {item.description ? (
                  <Text style={styles.descriptionText}>{item.description}</Text>
                ) : null}

                <View style={styles.cardFooter}>
                  <Text style={styles.phoneText}>{item.phone}</Text>
                  <Pressable
                    style={styles.callButton}
                    onPress={() => handleCall(item.phone, item.name)}
                  >
                    <Ionicons name="call" size={14} color="#fff" />
                    <Text style={styles.callButtonText}>Call</Text>
                  </Pressable>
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
  bannerContainer: { paddingHorizontal: 20, marginBottom: 16 },
  sosCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7f1d1d',
    borderRadius: 14,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#991b1b',
  },
  sosIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTitle: { fontSize: 14, fontWeight: '700', color: '#fff' },
  sosSubtitle: { fontSize: 11, color: '#fca5a5', marginTop: 2 },
  sosCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dc2626',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  sosCallBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  container: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  contactCard: { marginBottom: 14, padding: 16 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactInfo: { flex: 1 },
  contactName: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  hoursText: { fontSize: 11, color: Colors.textMuted },
  descriptionText: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 10,
  },
  phoneText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 6,
  },
  callButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
