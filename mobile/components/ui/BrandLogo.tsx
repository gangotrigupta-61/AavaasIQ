import React from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

const LOGO = require('@/assets/images/Logo.png');

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function BrandLogo({ size = 'md', style }: BrandLogoProps) {
  const dimensions =
    size === 'sm'
      ? { width: 105, height: 28 }
      : size === 'lg'
      ? { width: 180, height: 48 }
      : { width: 135, height: 36 };

  return (
    <View style={[styles.container, style]}>
      <Image
        source={LOGO}
        style={[dimensions, styles.logoImage]}
        resizeMode="contain"
        accessibilityLabel="AavaasIQ"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoImage: {
    // Ensures clean rendering of the official brand logo
  },
});

