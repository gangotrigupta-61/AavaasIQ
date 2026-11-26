import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { networkRecovery } from '@/lib/realtime/networkRecovery';
import { Colors } from '@/constants/colors';

export function NetworkBanner() {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [showRestored, setShowRestored] = useState<boolean>(false);

  useEffect(() => {
    let wasDisconnected = false;

    const unsub = networkRecovery.subscribeStatus((online) => {
      setIsOnline(online);
      if (!online) {
        wasDisconnected = true;
      } else if (wasDisconnected) {
        setShowRestored(true);
        const timer = setTimeout(() => {
          setShowRestored(false);
          wasDisconnected = false;
        }, 3000);
        return () => clearTimeout(timer);
      }
    });

    return () => unsub();
  }, []);

  if (isOnline && !showRestored) {
    return null;
  }

  if (!isOnline) {
    return (
      <View style={[styles.banner, styles.offlineBanner]}>
        <Ionicons name="cloud-offline-outline" size={15} color="#fff" />
        <Text style={styles.bannerText}>Network disconnected · Attempting reconnection...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.banner, styles.restoredBanner]}>
      <Ionicons name="checkmark-circle-outline" size={15} color="#fff" />
      <Text style={styles.bannerText}>Connection restored · Latest state synchronized</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 6,
  },
  offlineBanner: {
    backgroundColor: '#dc2626',
  },
  restoredBanner: {
    backgroundColor: '#16a34a',
  },
  bannerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
});
