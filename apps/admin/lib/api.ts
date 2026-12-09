import { ApiClient, ApiClientError, type TokenStore } from '@autowra/api-client';
import type { AuthSession } from '@autowra/shared-types';

const SESSION_STORAGE_KEY = 'autowra_admin_session';

class LocalTokenStore implements TokenStore {
  private session: AuthSession | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(SESSION_STORAGE_KEY);
        if (stored) {
          this.session = JSON.parse(stored) as AuthSession;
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

const listeners = new Set<() => void>();
export function onAdminSessionExpired(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const api = new ApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
  tokenStore,
  onSessionExpired: () => {
    tokenStore.setSession(null);
    for (const listener of listeners) listener();
  },
});

export function getErrorMessage(error: unknown, fallback = 'Action failed. Please try again.'): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function formatInrMinor(minor: number): string {
  return `₹${(minor / 100).toLocaleString('en-IN', {
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
