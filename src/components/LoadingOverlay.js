import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { colors } from '../constants/colors';
import { LOADING_MESSAGES } from '../constants/prompt';

/**
 * Full-screen loading overlay shown while the Grok API processes the research.
 * Cycles through informative step messages and animates a pulsing indicator.
 */
export default function LoadingOverlay({ visible, onCancel }) {
  const [messageIndex, setMessageIndex] = useState(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const dotAnim = useRef(new Animated.Value(0)).current;

  // Pulse animation for the main indicator
  useEffect(() => {
    if (!visible) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.12, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [visible, pulseAnim]);

  // Dot animation (0-3 dots cycling)
  useEffect(() => {
    if (!visible) return;
    const dot = Animated.loop(
      Animated.timing(dotAnim, { toValue: 3, duration: 1200, easing: Easing.linear, useNativeDriver: false })
    );
    dot.start();
    return () => dot.stop();
  }, [visible, dotAnim]);

  // Cycle through informative status messages
  useEffect(() => {
    if (!visible) return;
    setMessageIndex(0);
    const delays = LOADING_MESSAGES.map((_, i) => i * 14000); // ~14 s per step
    const timers = delays.map((delay, i) =>
      setTimeout(() => setMessageIndex(i), delay)
    );
    return () => timers.forEach(clearTimeout);
  }, [visible]);

  const [dotCount, setDotCount] = useState(1);
  useEffect(() => {
    if (!visible) return;
    const id = setInterval(() => setDotCount((d) => (d % 3) + 1), 500);
    return () => clearInterval(id);
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Gavel / badge icon */}
          <Animated.View style={[styles.iconWrapper, { transform: [{ scale: pulseAnim }] }]}>
            <Text style={styles.icon}>⚖</Text>
          </Animated.View>

          <Text style={styles.title}>Research In Progress</Text>
          <Text style={styles.subtitle}>
            5-Step Verified Analysis{'.'.repeat(dotCount)}
          </Text>

          {/* Step progress */}
          <View style={styles.stepContainer}>
            {[1, 2, 3, 4, 5].map((step) => {
              // Approximate which step we're on based on message index
              const activeStep = Math.min(5, Math.floor(messageIndex / 3) + 1);
              const done = step < activeStep;
              const active = step === activeStep;
              return (
                <View key={step} style={styles.stepRow}>
                  <View style={[styles.stepDot, done && styles.stepDotDone, active && styles.stepDotActive]}>
                    {done ? (
                      <Text style={styles.stepDotText}>✓</Text>
                    ) : (
                      <Text style={[styles.stepDotText, active && styles.stepDotTextActive]}>{step}</Text>
                    )}
                  </View>
                  <Text style={[styles.stepLabel, (done || active) && styles.stepLabelActive]}>
                    {STEP_LABELS[step - 1]}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Current status message */}
          <View style={styles.statusBox}>
            <Text style={styles.statusText} numberOfLines={2}>
              {LOADING_MESSAGES[messageIndex] || 'Processing…'}
            </Text>
          </View>

          <Text style={styles.timeNote}>This may take 1–5 minutes for thorough verification.</Text>

          {onCancel && (
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} activeOpacity={0.7}>
              <Text style={styles.cancelText}>Cancel Research</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const STEP_LABELS = [
  'Compile statutes & case law',
  'Verify cases on-point',
  'Summarize verified sources',
  'Final citation verification',
  'Structure final output',
];

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 18, 40, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 28,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  iconWrapper: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  icon: {
    fontSize: 34,
    color: colors.accent,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 22,
  },
  stepContainer: {
    width: '100%',
    marginBottom: 20,
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.borderLight,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: {
    backgroundColor: colors.primary,
    borderColor: colors.accent,
  },
  stepDotDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  stepDotText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  stepDotTextActive: {
    color: colors.accent,
  },
  stepLabel: {
    fontSize: 13,
    color: colors.textMuted,
    flex: 1,
  },
  stepLabelActive: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  statusBox: {
    backgroundColor: colors.infoLight,
    borderRadius: 8,
    padding: 12,
    width: '100%',
    marginBottom: 14,
  },
  statusText: {
    fontSize: 12,
    color: colors.info,
    textAlign: 'center',
    lineHeight: 17,
  },
  timeNote: {
    fontSize: 11,
    color: colors.textMuted,
    fontStyle: 'italic',
    marginBottom: 20,
    textAlign: 'center',
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 28,
  },
  cancelText: {
    color: colors.error,
    fontSize: 14,
    fontWeight: '600',
  },
});
