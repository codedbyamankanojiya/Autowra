import { ApiClient, type TokenStore } from '@autowra/api-client';
import type { AuthSession } from '@autowra/shared-types';

const SESSION_STORAGE_KEY = 'autowra_admin_session';

class LocalTokenStore implements TokenStore {
  private session: AuthSession | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(SESSION_STORAGE_KEY);
        if (stored) {
          this.session = JSON.parse(stored);
        }
      } catch (err) {
        console.error('Failed to restore admin session:', err);
      }
    }
  }

  getAccessToken(): string | null {
    return this.session?.accessToken ?? null;
  }

  getRefreshToken(): string | null {
    return this.session?.refreshToken ?? null;
  }

  setSession(session: AuthSession | null): void {
    this.session = session;
    if (typeof window !== 'undefined') {
      if (session) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }
  }

  getSession(): AuthSession | null {
    return this.session;
  }
}

export const tokenStore = new LocalTokenStore();

export const api = new ApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
  tokenStore,
});
