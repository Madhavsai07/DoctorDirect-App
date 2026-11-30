import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Persistent key-value storage for auth sessions and pending registrations.
 *
 * Native: SecureStore (Android Keystore / iOS Keychain). Android SecureStore
 * cannot reliably hold values larger than ~2048 bytes, and a Supabase session
 * (access token + refresh token + user JSON) is usually bigger. When such a
 * write fails the session is lost and the user is logged out whenever the app
 * is closed. Values are therefore split into chunks below that limit.
 *
 * Web: AsyncStorage (localStorage).
 */

const CHUNK_SIZE = 1800;
const chunkCountKey = (key: string) => `${key}.chunks`;
const chunkKey = (key: string, index: number) => `${key}.chunk.${index}`;

async function readChunkCount(key: string): Promise<number> {
  const raw = await SecureStore.getItemAsync(chunkCountKey(key));
  const count = raw ? Number(raw) : 0;
  return Number.isInteger(count) && count > 0 ? count : 0;
}

async function removeChunks(key: string, fromIndex = 0): Promise<void> {
  const count = await readChunkCount(key);
  for (let index = fromIndex; index < count; index += 1) {
    await SecureStore.deleteItemAsync(chunkKey(key, index));
  }
}

async function nativeGetItem(key: string): Promise<string | null> {
  const count = await readChunkCount(key);
  if (count === 0) {
    // Values saved before chunking was introduced are stored under the key itself.
    return SecureStore.getItemAsync(key);
  }

  const parts: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const part = await SecureStore.getItemAsync(chunkKey(key, index));
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join('');
}

async function nativeSetItem(key: string, value: string): Promise<void> {
  const chunks: string[] = [];
  for (let offset = 0; offset < value.length; offset += CHUNK_SIZE) {
    chunks.push(value.slice(offset, offset + CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push('');

  const previousCount = await readChunkCount(key);
  for (let index = 0; index < chunks.length; index += 1) {
    await SecureStore.setItemAsync(chunkKey(key, index), chunks[index]);
  }
  await SecureStore.setItemAsync(chunkCountKey(key), String(chunks.length));

  // Clean up leftovers from a longer previous value and from the old single-key format.
  for (let index = chunks.length; index < previousCount; index += 1) {
    await SecureStore.deleteItemAsync(chunkKey(key, index));
  }
  await SecureStore.deleteItemAsync(key);
}

async function nativeDeleteItem(key: string): Promise<void> {
  await removeChunks(key);
  await SecureStore.deleteItemAsync(chunkCountKey(key));
  await SecureStore.deleteItemAsync(key);
}

export const appStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return AsyncStorage.getItem(key);
    return nativeGetItem(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') return AsyncStorage.setItem(key, value);
    return nativeSetItem(key, value);
  },

  async deleteItem(key: string): Promise<void> {
    if (Platform.OS === 'web') return AsyncStorage.removeItem(key);
    return nativeDeleteItem(key);
  },
};
