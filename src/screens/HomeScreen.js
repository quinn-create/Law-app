import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import DisclaimerBanner from '../components/DisclaimerBanner';
import LoadingOverlay from '../components/LoadingOverlay';
import { colors } from '../constants/colors';
import { runLegalResearch } from '../services/apiService';
import { loadApiKey } from '../services/storageService';
import { saveHistoryEntry } from '../services/storageService';
import { parseConfidenceScore } from '../utils/parseResponse';

// Generate a simple unique ID without external library
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

const EXAMPLE_QUERIES = [
  'Is TCA 39-13-210 (reckless endangerment) applicable to a defendant who fired a gun into the air in a populated neighborhood?',
  'What is the Tennessee Supreme Court\'s standard for piercing the corporate veil under TCA 48-249-114?',
  'Does TCA 66-7-101 apply to commercial landlords who fail to return security deposits within 30 days?',
];

export default function HomeScreen({ navigation }) {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(true);
  const abortControllerRef = useRef(null);

  // Re-check for API key whenever screen gains focus
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const key = await loadApiKey();
        setHasApiKey(!!key);
      })();
    }, [])
  );

  const handleRunResearch = useCallback(
    async (stricter = false) => {
      if (!query.trim()) {
        Alert.alert('Query Required', 'Please enter a research query before running.');
        return;
      }

      const apiKey = await loadApiKey();
      if (!apiKey) {
        Alert.alert(
          'API Key Missing',
          'Please add your xAI API key in Settings before running research.',
          [
            { text: 'Go to Settings', onPress: () => navigation.navigate('Settings') },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
        return;
      }

      setIsLoading(true);
      abortControllerRef.current = new AbortController();

      try {
        const result = await runLegalResearch(
          query,
          apiKey,
          stricter,
          null, // no chunk callback needed – we display only on completion
          abortControllerRef.current.signal
        );

        const score = parseConfidenceScore(result);
        const entry = {
          id: generateId(),
          query: query.trim(),
          result,
          confidenceScore: score,
          stricter,
          date: new Date().toISOString(),
        };

        await saveHistoryEntry(entry);
        setIsLoading(false);
        navigation.navigate('Results', { entry });
      } catch (err) {
        setIsLoading(false);
        if (err.name === 'AbortError') return; // User cancelled

        let title = 'Research Failed';
        let message = err.message || 'An unknown error occurred.';

        if (message.includes('AUTH_ERROR')) {
          title = 'Authentication Failed';
          message = 'Your xAI API key is invalid or expired. Please update it in Settings.';
        } else if (message.includes('RATE_LIMIT')) {
          title = 'Rate Limit Reached';
          message = 'xAI API rate limit reached. Please wait a moment and try again.';
        } else if (message.includes('NETWORK_ERROR')) {
          title = 'Network Error';
          message = 'Could not reach the xAI API. Check your internet connection.';
        } else if (message.includes('EMPTY_RESPONSE')) {
          title = 'No Response';
          message = 'The API returned no content. The model or tool configuration may need updating.';
        }

        Alert.alert(title, message);
      }
    },
    [query, navigation]
  );

  const handleCancel = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
  }, []);

  const handleExampleQuery = useCallback((example) => {
    setQuery(example);
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <DisclaimerBanner />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* App title block */}
          <View style={styles.headerBlock}>
            <View style={styles.titleRow}>
              <Text style={styles.gavel}>⚖</Text>
              <View>
                <Text style={styles.appName}>Tennessee Legal</Text>
                <Text style={styles.appNameGold}>Grok Researcher</Text>
              </View>
            </View>
            <Text style={styles.tagline}>
              Zero-hallucination legal research • Powered by xAI Grok
            </Text>
          </View>

          {/* API key warning */}
          {!hasApiKey && (
            <TouchableOpacity
              style={styles.warningBanner}
              onPress={() => navigation.navigate('Settings')}
              activeOpacity={0.8}
            >
              <Text style={styles.warningIcon}>!</Text>
              <Text style={styles.warningText}>
                No xAI API key configured. Tap here to add your key in Settings.
              </Text>
            </TouchableOpacity>
          )}

          {/* Query input */}
          <View style={styles.queryCard}>
            <Text style={styles.queryLabel}>RESEARCH QUERY</Text>
            <TextInput
              style={styles.queryInput}
              multiline
              value={query}
              onChangeText={setQuery}
              placeholder={'Enter your Tennessee legal research question…\n\nExample: Is TCA 39-13-210 applicable to a defendant who fired a gun into a crowded parking lot?'}
              placeholderTextColor={colors.textMuted}
              textAlignVertical="top"
              autoCorrect={false}
              spellCheck={false}
              returnKeyType="default"
              blurOnSubmit={false}
            />
            <Text style={styles.charCount}>{query.length} characters</Text>
          </View>

          {/* Example queries */}
          <View style={styles.examplesSection}>
            <Text style={styles.examplesLabel}>EXAMPLE QUERIES</Text>
            {EXAMPLE_QUERIES.map((ex, i) => (
              <TouchableOpacity
                key={i}
                style={styles.exampleChip}
                onPress={() => handleExampleQuery(ex)}
                activeOpacity={0.7}
              >
                <Text style={styles.exampleChipText} numberOfLines={2}>{ex}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Action buttons */}
          <View style={styles.actionSection}>
            <TouchableOpacity
              style={[styles.primaryBtn, !query.trim() && styles.primaryBtnDisabled]}
              onPress={() => handleRunResearch(false)}
              disabled={!query.trim() || isLoading}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnIcon}>▶</Text>
              <Text style={styles.primaryBtnText}>Run Structured Research</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, !query.trim() && styles.secondaryBtnDisabled]}
              onPress={() => handleRunResearch(true)}
              disabled={!query.trim() || isLoading}
              activeOpacity={0.85}
            >
              <Text style={styles.secondaryBtnIcon}>⟳</Text>
              <Text style={styles.secondaryBtnText}>Run with Stricter Verification</Text>
            </TouchableOpacity>
          </View>

          {/* Info footer */}
          <View style={styles.infoFooter}>
            <Text style={styles.infoText}>
              5-step verified research • web_search + browse_page enabled{'\n'}
              Results display only after all verification steps complete
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isLoading} onCancel={handleCancel} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 40 },

  headerBlock: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    padding: 20,
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 8,
  },
  gavel: { fontSize: 36, color: colors.accent },
  appName: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textInverse,
    letterSpacing: 0.4,
  },
  appNameGold: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.accent,
    letterSpacing: 0.4,
  },
  tagline: {
    fontSize: 12,
    color: '#8fa3c8',
    fontStyle: 'italic',
  },

  warningBanner: {
    backgroundColor: colors.warningLight,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  warningIcon: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.warning,
    width: 24,
    textAlign: 'center',
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    color: colors.warning,
    fontWeight: '500',
  },

  queryCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  queryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  queryInput: {
    fontSize: 15,
    color: colors.textPrimary,
    lineHeight: 22,
    minHeight: 160,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: colors.background,
  },
  charCount: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 6,
  },

  examplesSection: { marginBottom: 18 },
  examplesLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  exampleChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    borderRadius: 8,
    padding: 10,
    marginBottom: 7,
  },
  exampleChipText: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 18,
    fontStyle: 'italic',
  },

  actionSection: { gap: 10, marginBottom: 18 },

  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnIcon: { fontSize: 16, color: colors.accent },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textInverse,
    letterSpacing: 0.3,
  },

  secondaryBtn: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  secondaryBtnDisabled: { opacity: 0.45 },
  secondaryBtnIcon: { fontSize: 18, color: colors.primary },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },

  infoFooter: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  infoText: {
    fontSize: 11.5,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
    fontStyle: 'italic',
  },
});
