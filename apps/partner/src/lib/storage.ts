import * as SecureStore from 'expo-secure-store';
import { TokenStore } from '@autowra/api-client';
import { AuthSession } from '@autowra/shared-types';

const ACCESS_TOKEN_KEY = 'autowra_partner_access_token';
const REFRESH_TOKEN_KEY = 'autowra_partner_refresh_token';
const SESSION_DATA_KEY = 'autowra_partner_session_data';

export class SecureStoreTokenStore implements TokenStore {
  async getAccessToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  async getRefreshToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  async setSession(session: AuthSession | null): Promise<void> {
    try {
      if (!session) {
        await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
        await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
        await SecureStore.deleteItemAsync(SESSION_DATA_KEY);
      } else {
        await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, session.accessToken);
        await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, session.refreshToken);
        await SecureStore.setItemAsync(SESSION_DATA_KEY, JSON.stringify(session));
      }
    } catch (e) {
      console.warn('Partner SecureStore error saving session', e);
    }
  }

  async getStoredSession(): Promise<AuthSession | null> {
    try {
      const raw = await SecureStore.getItemAsync(SESSION_DATA_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  }
}

export const tokenStore = new SecureStoreTokenStore();

