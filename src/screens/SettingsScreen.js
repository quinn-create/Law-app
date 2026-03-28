import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Switch,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import DisclaimerBanner from '../components/DisclaimerBanner';
import { colors } from '../constants/colors';
import { XAI_MODEL, XAI_BASE_URL } from '../constants/prompt';
import {
  saveApiKey,
  loadApiKey,
  deleteApiKey,
  maskApiKey,
} from '../services/storageService';
import { validateApiKey } from '../services/apiService';

export default function SettingsScreen() {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [maskedKey, setMaskedKey] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const k = await loadApiKey();
        setHasKey(!!k);
        setMaskedKey(maskApiKey(k));
        setApiKeyInput('');
        setShowKey(false);
      })();
    }, [])
  );

  const handleSaveKey = useCallback(async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      Alert.alert('Validation Error', 'Please enter your xAI API key before saving.');
      return;
    }
    if (!trimmed.startsWith('xai-') && !trimmed.startsWith('sk-')) {
      Alert.alert(
        'Key Format Warning',
        'xAI API keys typically start with "xai-". Are you sure this key is correct?',
        [
          { text: 'Fix Key', style: 'cancel' },
          { text: 'Save Anyway', onPress: () => _doSaveKey(trimmed) },
        ]
      );
      return;
    }
    _doSaveKey(trimmed);
  }, [apiKeyInput]);

  const _doSaveKey = useCallback(async (key) => {
    setIsSaving(true);
    try {
      await saveApiKey(key);
      const masked = maskApiKey(key);
      setMaskedKey(masked);
      setHasKey(true);
      setApiKeyInput('');
      setShowKey(false);
      Alert.alert('Saved', 'Your xAI API key has been securely stored using device-level encryption.');
    } catch (err) {
      Alert.alert('Save Failed', `Could not save API key: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  }, []);

  const handleValidateKey = useCallback(async () => {
    const keyToTest = apiKeyInput.trim() || (await loadApiKey());
    if (!keyToTest) {
      Alert.alert('No Key', 'Enter or save an API key first.');
      return;
    }
    setIsValidating(true);
    try {
      const valid = await validateApiKey(keyToTest);
      Alert.alert(
        valid ? 'Key Valid' : 'Key Invalid',
        valid
          ? 'The xAI API key successfully authenticated.'
          : 'Could not authenticate with this key. Check it is correct and active.'
      );
    } catch (err) {
      Alert.alert('Validation Error', err.message);
    } finally {
      setIsValidating(false);
    }
  }, [apiKeyInput]);

  const handleDeleteKey = useCallback(() => {
    Alert.alert(
      'Remove API Key',
      'This will permanently delete the stored xAI API key from this device. You will need to re-enter it to run research.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Key',
          style: 'destructive',
          onPress: async () => {
            await deleteApiKey();
            setHasKey(false);
            setMaskedKey('');
            setApiKeyInput('');
            Alert.alert('Removed', 'API key deleted from secure storage.');
          },
        },
      ]
    );
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <DisclaimerBanner />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

        {/* API Key Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>xAI API KEY</Text>
          <Text style={styles.sectionSubtitle}>
            Your key is stored using device-level encryption (Keychain/Keystore).
            It is never transmitted except directly to api.x.ai.
          </Text>

          {hasKey && (
            <View style={styles.keyStatusRow}>
              <View style={styles.keyStatusDot} />
              <Text style={styles.keyStatusText}>Key stored: {maskedKey}</Text>
            </View>
          )}

          {/* Input */}
          <View style={styles.keyInputWrapper}>
            <TextInput
              style={styles.keyInput}
              value={apiKeyInput}
              onChangeText={setApiKeyInput}
              placeholder={hasKey ? 'Enter new key to replace existing' : 'xai-xxxxxxxxxxxxxxxx…'}
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              returnKeyType="done"
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowKey((v) => !v)}
              activeOpacity={0.7}
            >
              <Text style={styles.eyeBtnText}>{showKey ? '🙈' : '👁'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.keyButtonRow}>
            <TouchableOpacity
              style={[styles.saveBtn, (isSaving || !apiKeyInput.trim()) && styles.saveBtnDisabled]}
              onPress={handleSaveKey}
              disabled={isSaving || !apiKeyInput.trim()}
              activeOpacity={0.8}
            >
              <Text style={styles.saveBtnText}>{isSaving ? 'Saving…' : 'Save Key'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.validateBtn}
              onPress={handleValidateKey}
              disabled={isValidating}
              activeOpacity={0.8}
            >
              <Text style={styles.validateBtnText}>
                {isValidating ? 'Checking…' : 'Validate'}
              </Text>
            </TouchableOpacity>

            {hasKey && (
              <TouchableOpacity
                style={styles.deleteKeyBtn}
                onPress={handleDeleteKey}
                activeOpacity={0.8}
              >
                <Text style={styles.deleteKeyBtnText}>Remove</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={() => Linking.openURL('https://console.x.ai')}
            activeOpacity={0.7}
          >
            <Text style={styles.getKeyLink}>Get your xAI API key at console.x.ai →</Text>
          </TouchableOpacity>
        </View>

        {/* Model Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>MODEL & ENDPOINT</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Model</Text>
            <Text style={styles.infoValue}>{XAI_MODEL}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Endpoint</Text>
            <Text style={styles.infoValue} numberOfLines={2}>{XAI_BASE_URL}/chat/completions</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Built-in Tools</Text>
            <Text style={styles.infoValue}>web_search, browse_page</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Temperature</Text>
            <Text style={styles.infoValue}>0 (deterministic)</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Max Tokens</Text>
            <Text style={styles.infoValue}>16,000</Text>
          </View>
        </View>

        {/* Research Config */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>RESEARCH CONFIGURATION</Text>
          <Text style={styles.sectionSubtitle}>
            These settings reflect the fixed research protocol. Values cannot be changed
            to preserve the zero-hallucination guarantee.
          </Text>

          {CONFIG_ITEMS.map((item) => (
            <View key={item.label} style={styles.configRow}>
              <View style={styles.configLeft}>
                <Text style={styles.configLabel}>{item.label}</Text>
                <Text style={styles.configDesc}>{item.desc}</Text>
              </View>
              <View style={styles.configLock}>
                <Text style={styles.lockIcon}>🔒</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Legal notices */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>LEGAL & PRIVACY</Text>

          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>
              <Text style={styles.noticeBold}>Data Privacy: </Text>
              Your research queries are sent directly from this device to api.x.ai.
              No data passes through any intermediate server. Query history is stored
              locally on this device only and is never uploaded or shared.
            </Text>
          </View>

          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>
              <Text style={styles.noticeBold}>Professional Use Only: </Text>
              This application is designed exclusively for use by licensed attorneys
              in the State of Tennessee. Use by non-attorneys or in jurisdictions other
              than Tennessee is outside the intended scope of this tool.
            </Text>
          </View>

          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>
              <Text style={styles.noticeBold}>No Legal Advice: </Text>
              Output from this application does not constitute legal advice and may
              not be relied upon as such. All results must be independently verified
              in official primary sources before use in any legal matter.
            </Text>
          </View>
        </View>

        {/* Version */}
        <View style={styles.versionRow}>
          <Text style={styles.versionText}>Tennessee Legal Grok Researcher v1.0.0</Text>
          <Text style={styles.versionText}>For licensed Tennessee attorneys only</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const CONFIG_ITEMS = [
  {
    label: '5-Step Verification Protocol',
    desc: 'All research follows the mandatory 5-step compile → verify → summarize → check → output sequence.',
  },
  {
    label: 'Zero Pre-trained Knowledge',
    desc: 'The model is instructed to use ONLY live web_search and browse_page tools, never pre-trained memory for citations.',
  },
  {
    label: 'Official Sources Only',
    desc: 'Restricted to lexisnexis.com/hottopics/tncode/, justia.com, tncourts.gov, and sos.tn.gov.',
  },
  {
    label: 'Output Withheld Until Complete',
    desc: 'No partial output is shown until all 5 verification steps complete, preventing premature reliance on unverified data.',
  },
  {
    label: 'Overturned Case Check',
    desc: 'Every citation is checked to ensure it has not been overturned, superseded, or negatively treated.',
  },
];

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 50, gap: 16 },

  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textInverse,
  },

  section: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 1.2,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.accent,
    paddingBottom: 6,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 17,
    fontStyle: 'italic',
  },

  keyStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.successLight,
    borderRadius: 8,
    padding: 10,
  },
  keyStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  keyStatusText: {
    fontSize: 13,
    color: colors.success,
    fontWeight: '600',
    fontFamily: 'monospace',
  },

  keyInputWrapper: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  keyInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontFamily: 'monospace',
  },
  eyeBtn: {
    paddingHorizontal: 12,
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  eyeBtnText: { fontSize: 18 },

  keyButtonRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: colors.accent },

  validateBtn: {
    backgroundColor: colors.infoLight,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.info,
  },
  validateBtnText: { fontSize: 14, fontWeight: '600', color: colors.info },

  deleteKeyBtn: {
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  deleteKeyBtnText: { fontSize: 14, fontWeight: '600', color: colors.error },

  getKeyLink: {
    fontSize: 13,
    color: colors.info,
    textDecorationLine: 'underline',
    marginTop: 2,
  },

  infoRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    width: 110,
  },
  infoValue: {
    fontSize: 12,
    color: colors.textPrimary,
    flex: 1,
    fontFamily: 'monospace',
  },

  configRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  configLeft: { flex: 1, gap: 2 },
  configLabel: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  configDesc: { fontSize: 11.5, color: colors.textMuted, lineHeight: 16 },
  configLock: { width: 28, alignItems: 'center' },
  lockIcon: { fontSize: 16 },

  noticeBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    padding: 10,
  },
  noticeText: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  noticeBold: { fontWeight: '700', color: colors.textPrimary },

  versionRow: {
    alignItems: 'center',
    gap: 3,
    paddingVertical: 8,
  },
  versionText: { fontSize: 11, color: colors.textMuted, fontStyle: 'italic' },
});
