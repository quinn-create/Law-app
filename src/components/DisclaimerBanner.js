import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../constants/colors';

/**
 * Fixed disclaimer banner shown on every screen per requirements.
 */
export default function DisclaimerBanner() {
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>⚖</Text>
      <Text style={styles.text} numberOfLines={2}>
        For use by licensed Tennessee attorneys only. Not a substitute for professional
        legal research or advice. Always independently verify in official databases.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.disclaimerBg,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    color: colors.accent,
    fontSize: 14,
    flexShrink: 0,
  },
  text: {
    color: colors.disclaimerText,
    fontSize: 11,
    fontStyle: 'italic',
    flex: 1,
    lineHeight: 15,
  },
});
