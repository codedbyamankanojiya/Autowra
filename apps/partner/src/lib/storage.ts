import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { TokenStore } from '@autowra/api-client';
import type { AuthSession } from '@autowra/shared-types';

const ACCESS_TOKEN_KEY = 'autowra_partner_access_token';
const REFRESH_TOKEN_KEY = 'autowra_partner_refresh_token';
const SESSION_DATA_KEY = 'autowra_partner_session_data';

async function readItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return window.localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function writeItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function removeItem(key: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export class SecureStoreTokenStore implements TokenStore {
  async getAccessToken(): Promise<string | null> {
    try {
      return await readItem(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  async getRefreshToken(): Promise<string | null> {
    try {
      return await readItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  async setSession(session: AuthSession | null): Promise<void> {
    try {
      if (!session) {
        await removeItem(ACCESS_TOKEN_KEY);
        await removeItem(REFRESH_TOKEN_KEY);
        await removeItem(SESSION_DATA_KEY);
      } else {
        await writeItem(ACCESS_TOKEN_KEY, session.accessToken);
        await writeItem(REFRESH_TOKEN_KEY, session.refreshToken);
        await writeItem(SESSION_DATA_KEY, JSON.stringify(session));
      }
    } catch (e) {
      console.warn('Partner token storage error saving session', e);
    }
  }

  async getStoredSession(): Promise<AuthSession | null> {
    try {
      const raw = await readItem(SESSION_DATA_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  }
}

export const tokenStore = new SecureStoreTokenStore();
