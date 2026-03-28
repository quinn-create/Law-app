import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Keys ──────────────────────────────────────────────────────────────────────
const API_KEY_SECURE_KEY = 'xai_api_key_v1';
const HISTORY_STORAGE_KEY = '@tn_legal_history_v1';

// ── API Key (SecureStore – hardware-backed encryption on device) ──────────────

export async function saveApiKey(key) {
  await SecureStore.setItemAsync(API_KEY_SECURE_KEY, key.trim(), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function loadApiKey() {
  try {
    const val = await SecureStore.getItemAsync(API_KEY_SECURE_KEY);
    return val ?? '';
  } catch (_) {
    return '';
  }
}

export async function deleteApiKey() {
  await SecureStore.deleteItemAsync(API_KEY_SECURE_KEY);
}

export function maskApiKey(key) {
  if (!key || key.length < 8) return '••••••••';
  return key.slice(0, 4) + '••••••••' + key.slice(-4);
}

// ── Research History (AsyncStorage) ──────────────────────────────────────────

/**
 * History entry shape:
 * {
 *   id: string (uuid),
 *   query: string,
 *   result: string,
 *   auditTrail: string | null,
 *   confidenceScore: number | null,
 *   stricter: boolean,
 *   date: string (ISO 8601),
 * }
 */

export async function loadHistory() {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (_) {
    return [];
  }
}

export async function saveHistoryEntry(entry) {
  try {
    const existing = await loadHistory();
    // Prepend newest first; cap at 100 entries
    const updated = [entry, ...existing].slice(0, 100);
    await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    throw new Error(`Failed to save history: ${err.message}`);
  }
}

export async function deleteHistoryEntry(id) {
  try {
    const existing = await loadHistory();
    const updated = existing.filter((e) => e.id !== id);
    await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    throw new Error(`Failed to delete history entry: ${err.message}`);
  }
}

export async function clearHistory() {
  await AsyncStorage.removeItem(HISTORY_STORAGE_KEY);
}
