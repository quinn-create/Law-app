import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Markdown from 'react-native-markdown-display';

import DisclaimerBanner from '../components/DisclaimerBanner';
import LoadingOverlay from '../components/LoadingOverlay';
import { colors } from '../constants/colors';
import { confidenceLabel, parseConfidenceScore, formatDate, parseSections } from '../utils/parseResponse';
import { exportToPdf } from '../utils/pdfExport';
import { runLegalResearch } from '../services/apiService';
import { loadApiKey, saveHistoryEntry } from '../services/storageService';

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export default function ResultsScreen({ route, navigation }) {
  const [entry, setEntry] = useState(route.params?.entry ?? {});
  const [showAuditTrail, setShowAuditTrail] = useState(false);
  const [isRerunning, setIsRerunning] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const abortControllerRef = useRef(null);

  const { query, result, confidenceScore, date, stricter } = entry;
  const { label: scoreLabel, tier: scoreTier } = confidenceLabel(confidenceScore);

  const scoreColor = {
    high: colors.confidenceHigh,
    mid: colors.confidenceMid,
    low: colors.confidenceLow,
  }[scoreTier] ?? colors.textMuted;

  const scoreBg = {
    high: colors.successLight,
    mid: colors.warningLight,
    low: colors.errorLight,
  }[scoreTier] ?? colors.surfaceAlt;

  const handleRerun = useCallback(
    async (stricter = true) => {
      const apiKey = await loadApiKey();
      if (!apiKey) {
        Alert.alert('API Key Missing', 'Please add your xAI API key in Settings.');
        return;
      }

      setIsRerunning(true);
      abortControllerRef.current = new AbortController();

      try {
        const newResult = await runLegalResearch(
          query,
          apiKey,
          stricter,
          null,
          abortControllerRef.current.signal
        );

        const newScore = parseConfidenceScore(newResult);
        const newEntry = {
          id: generateId(),
          query,
          result: newResult,
          confidenceScore: newScore,
          stricter,
          date: new Date().toISOString(),
        };

        await saveHistoryEntry(newEntry);
        setIsRerunning(false);
        setEntry(newEntry);
        setShowAuditTrail(false);
      } catch (err) {
        setIsRerunning(false);
        if (err.name === 'AbortError') return;
        Alert.alert('Re-run Failed', err.message || 'An unknown error occurred.');
      }
    },
    [query]
  );

  const handleExportPdf = useCallback(async () => {
    setIsExporting(true);
    try {
      await exportToPdf({
        query,
        result,
        date,
        score: confidenceScore,
        stricter: !!stricter,
      });
    } catch (err) {
      Alert.alert('Export Failed', err.message || 'Could not generate PDF.');
    } finally {
      setIsExporting(false);
    }
  }, [query, result, date, confidenceScore, stricter]);

  const handleShareText = useCallback(async () => {
    try {
      await Share.share({
        title: 'Tennessee Legal Research',
        message: `RESEARCH QUERY:\n${query}\n\nRESULTS:\n${result}`,
      });
    } catch (_) {}
  }, [query, result]);

  const handleCancel = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsRerunning(false);
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <DisclaimerBanner />

      {/* Top action bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>Research Results</Text>
        <TouchableOpacity
          style={styles.exportBtn}
          onPress={handleExportPdf}
          disabled={isExporting}
          activeOpacity={0.7}
        >
          <Text style={styles.exportBtnText}>{isExporting ? '…' : '↑ PDF'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Meta card */}
        <View style={styles.metaCard}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Date</Text>
            <Text style={styles.metaValue}>{formatDate(date)}</Text>
          </View>
          {stricter && (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Mode</Text>
              <View style={styles.stricterBadge}>
                <Text style={styles.stricterBadgeText}>Stricter Verification</Text>
              </View>
            </View>
          )}
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Confidence</Text>
            <View style={[styles.confidenceBadge, { backgroundColor: scoreBg, borderColor: scoreColor }]}>
              <Text style={[styles.confidenceBadgeText, { color: scoreColor }]}>{scoreLabel}</Text>
            </View>
          </View>
        </View>

        {/* Query box */}
        <View style={styles.queryBox}>
          <Text style={styles.queryBoxLabel}>RESEARCH QUERY</Text>
          <Text style={styles.queryBoxText}>{query}</Text>
        </View>

        {/* Result content */}
        <View style={styles.resultCard}>
          <Text style={styles.resultCardLabel}>VERIFIED RESEARCH OUTPUT</Text>
          <Markdown style={markdownStyles}>{result || ''}</Markdown>
        </View>

        {/* Audit trail toggle */}
        <TouchableOpacity
          style={styles.auditToggle}
          onPress={() => setShowAuditTrail((v) => !v)}
          activeOpacity={0.7}
        >
          <Text style={styles.auditToggleIcon}>{showAuditTrail ? '▲' : '▼'}</Text>
          <Text style={styles.auditToggleText}>
            {showAuditTrail ? 'Hide Full Audit Trail' : 'View Full Audit Trail'}
          </Text>
        </TouchableOpacity>

        {showAuditTrail && (
          <View style={styles.auditCard}>
            <Text style={styles.auditCardLabel}>FULL AUDIT TRAIL (Raw Response)</Text>
            <Text style={styles.auditCardText}>{result}</Text>
          </View>
        )}

        {/* Action buttons */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.rerunBtn}
            onPress={() => handleRerun(true)}
            disabled={isRerunning}
            activeOpacity={0.8}
          >
            <Text style={styles.rerunBtnIcon}>⟳</Text>
            <Text style={styles.rerunBtnText}>Re-run Stricter</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shareBtn}
            onPress={handleShareText}
            activeOpacity={0.8}
          >
            <Text style={styles.shareBtnText}>Share Text</Text>
          </TouchableOpacity>
        </View>

        {/* New query button */}
        <TouchableOpacity
          style={styles.newQueryBtn}
          onPress={() => navigation.navigate('HomeTab')}
          activeOpacity={0.85}
        >
          <Text style={styles.newQueryBtnText}>+ New Research Query</Text>
        </TouchableOpacity>

        {/* Footer disclaimer */}
        <View style={styles.footerDisclaimer}>
          <Text style={styles.footerDisclaimerText}>
            All sources verified via xAI web_search/browse_page. This output is not legal advice.
            Always independently verify all citations and holdings in official primary sources
            before reliance in any legal matter.
          </Text>
        </View>
      </ScrollView>

      <LoadingOverlay visible={isRerunning} onCancel={handleCancel} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 50 },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  backBtn: { paddingHorizontal: 4, paddingVertical: 4 },
  backBtnText: { fontSize: 14, color: colors.accent, fontWeight: '600' },
  topBarTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.textInverse, textAlign: 'center' },
  exportBtn: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  exportBtnText: { fontSize: 13, fontWeight: '700', color: colors.primary },

  metaCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  metaLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    width: 80,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  metaValue: { fontSize: 13, color: colors.textPrimary, flex: 1 },
  confidenceBadge: {
    borderRadius: 20,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  confidenceBadgeText: { fontSize: 13, fontWeight: '700' },
  stricterBadge: {
    backgroundColor: colors.infoLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  stricterBadgeText: { fontSize: 12, color: colors.info, fontWeight: '600' },

  queryBox: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  queryBoxLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.accent,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  queryBoxText: {
    fontSize: 14,
    color: colors.textInverse,
    lineHeight: 20,
    fontStyle: 'italic',
  },

  resultCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  resultCardLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 1.2,
    marginBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: colors.accent,
    paddingBottom: 6,
  },

  auditToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  auditToggleIcon: { fontSize: 12, color: colors.textMuted },
  auditToggleText: { fontSize: 13, color: colors.textSecondary, fontWeight: '500' },

  auditCard: {
    backgroundColor: '#1e1e2e',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  auditCardLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8892a4',
    letterSpacing: 1,
    marginBottom: 8,
  },
  auditCardText: {
    fontSize: 12,
    color: '#d0d8e8',
    lineHeight: 18,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },

  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  rerunBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rerunBtnIcon: { fontSize: 16, color: colors.accent },
  rerunBtnText: { fontSize: 14, fontWeight: '700', color: colors.textInverse },

  shareBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  shareBtnText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },

  newQueryBtn: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  newQueryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },

  footerDisclaimer: {
    backgroundColor: colors.warningLight,
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
  footerDisclaimerText: {
    fontSize: 11,
    color: colors.warning,
    lineHeight: 16,
    fontStyle: 'italic',
  },
});

// Markdown rendering styles
const markdownStyles = {
  body: { fontSize: 14, color: colors.textPrimary, lineHeight: 22 },
  heading1: { fontSize: 18, fontWeight: '700', color: colors.primary, marginBottom: 8, marginTop: 16 },
  heading2: { fontSize: 16, fontWeight: '700', color: colors.primary, marginBottom: 6, marginTop: 14 },
  heading3: { fontSize: 15, fontWeight: '600', color: colors.primaryLight, marginBottom: 4, marginTop: 10 },
  bullet_list: { marginBottom: 10 },
  ordered_list: { marginBottom: 10 },
  list_item: { marginBottom: 4 },
  strong: { fontWeight: '700', color: colors.primaryDark },
  em: { fontStyle: 'italic' },
  link: { color: colors.info },
  blockquote: {
    backgroundColor: colors.infoLight,
    borderLeftWidth: 3,
    borderLeftColor: colors.info,
    paddingLeft: 10,
    paddingVertical: 6,
    marginVertical: 8,
  },
  hr: { backgroundColor: colors.border, height: 1, marginVertical: 12 },
  paragraph: { marginBottom: 10 },
  code_block: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 6,
    padding: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 12,
  },
  fence: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 6,
    padding: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 12,
  },
};
