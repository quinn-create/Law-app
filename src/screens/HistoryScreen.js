import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import DisclaimerBanner from '../components/DisclaimerBanner';
import { colors } from '../constants/colors';
import { loadHistory, deleteHistoryEntry, clearHistory } from '../services/storageService';
import { confidenceLabel, formatDate, truncateQuery } from '../utils/parseResponse';

export default function HistoryScreen({ navigation }) {
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Reload history every time the screen is focused
  useFocusEffect(
    useCallback(() => {
      (async () => {
        setIsLoading(true);
        const h = await loadHistory();
        setHistory(h);
        setIsLoading(false);
      })();
    }, [])
  );

  const filteredHistory = history.filter(
    (e) =>
      e.query?.toLowerCase().includes(search.toLowerCase()) ||
      e.result?.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = useCallback((id) => {
    Alert.alert(
      'Delete Entry',
      'Remove this research entry from history?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const updated = await deleteHistoryEntry(id);
            setHistory(updated);
          },
        },
      ]
    );
  }, []);

  const handleClearAll = useCallback(() => {
    Alert.alert(
      'Clear All History',
      'This will permanently delete all saved research history. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await clearHistory();
            setHistory([]);
          },
        },
      ]
    );
  }, []);

  const handleOpen = useCallback(
    (entry) => {
      navigation.navigate('Results', { entry });
    },
    [navigation]
  );

  const renderItem = useCallback(
    ({ item }) => {
      const { label: scoreLabel, tier } = confidenceLabel(item.confidenceScore);
      const scoreColor = {
        high: colors.confidenceHigh,
        mid: colors.confidenceMid,
        low: colors.confidenceLow,
      }[tier] ?? colors.textMuted;
      const scoreBg = {
        high: colors.successLight,
        mid: colors.warningLight,
        low: colors.errorLight,
      }[tier] ?? colors.surfaceAlt;

      return (
        <TouchableOpacity
          style={styles.historyItem}
          onPress={() => handleOpen(item)}
          onLongPress={() => handleDelete(item.id)}
          activeOpacity={0.75}
        >
          {/* Left accent bar colored by tier */}
          <View style={[styles.accentBar, { backgroundColor: scoreColor }]} />

          <View style={styles.itemContent}>
            <View style={styles.itemTopRow}>
              <Text style={styles.itemDate}>{formatDate(item.date)}</Text>
              {item.stricter && (
                <View style={styles.stricterDot}>
                  <Text style={styles.stricterDotText}>S+</Text>
                </View>
              )}
              <View style={[styles.scorePill, { backgroundColor: scoreBg, borderColor: scoreColor }]}>
                <Text style={[styles.scorePillText, { color: scoreColor }]}>{scoreLabel}</Text>
              </View>
            </View>

            <Text style={styles.itemQuery} numberOfLines={3}>
              {item.query || 'No query text'}
            </Text>

            <Text style={styles.itemPreview} numberOfLines={2}>
              {truncateQuery(item.result, 120)}
            </Text>
          </View>

          <View style={styles.chevron}>
            <Text style={styles.chevronText}>›</Text>
          </View>
        </TouchableOpacity>
      );
    },
    [handleOpen, handleDelete]
  );

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>📋</Text>
      <Text style={styles.emptyTitle}>No Research History</Text>
      <Text style={styles.emptySubtitle}>
        Your completed research queries will appear here with dates and confidence scores.
      </Text>
      <TouchableOpacity
        style={styles.emptyBtn}
        onPress={() => navigation.navigate('HomeTab')}
        activeOpacity={0.8}
      >
        <Text style={styles.emptyBtnText}>Start New Research</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <DisclaimerBanner />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Research History</Text>
        {history.length > 0 && (
          <TouchableOpacity onPress={handleClearAll} activeOpacity={0.7}>
            <Text style={styles.clearAllText}>Clear All</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search bar */}
      {history.length > 0 && (
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search queries or results…"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
      )}

      {/* Stats bar */}
      {history.length > 0 && (
        <View style={styles.statsBar}>
          <Text style={styles.statsText}>
            {filteredHistory.length} of {history.length} entr{history.length === 1 ? 'y' : 'ies'}
          </Text>
          <Text style={styles.statsHint}>Long-press an entry to delete it</Text>
        </View>
      )}

      <FlatList
        data={filteredHistory}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={isLoading ? null : renderEmpty}
        contentContainerStyle={[
          styles.listContent,
          filteredHistory.length === 0 && styles.listContentEmpty,
        ]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textInverse,
  },
  clearAllText: {
    fontSize: 13,
    color: '#ff8a80',
    fontWeight: '600',
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  searchIcon: { fontSize: 18, color: colors.textMuted },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: 4,
  },

  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: colors.surfaceAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  statsText: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },
  statsHint: { fontSize: 11, color: colors.textMuted, fontStyle: 'italic' },

  listContent: { padding: 12, gap: 0 },
  listContentEmpty: { flex: 1 },
  separator: { height: 8 },

  historyItem: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    alignItems: 'stretch',
  },
  accentBar: {
    width: 4,
    minHeight: '100%',
  },
  itemContent: {
    flex: 1,
    padding: 12,
    gap: 6,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  itemDate: {
    fontSize: 11,
    color: colors.textMuted,
    flex: 1,
  },
  stricterDot: {
    backgroundColor: colors.infoLight,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  stricterDotText: { fontSize: 10, color: colors.info, fontWeight: '700' },
  scorePill: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  scorePillText: { fontSize: 11, fontWeight: '700' },

  itemQuery: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 19,
  },
  itemPreview: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
    fontStyle: 'italic',
  },

  chevron: {
    justifyContent: 'center',
    paddingRight: 12,
  },
  chevronText: {
    fontSize: 22,
    color: colors.border,
    fontWeight: '300',
  },

  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
  },
  emptyIcon: { fontSize: 56 },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 8,
  },
  emptyBtnText: { fontSize: 15, fontWeight: '700', color: colors.accent },
});
