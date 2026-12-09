import { ApiClient, ApiClientError } from '@autowra/api-client';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { tokenStore } from './storage';

function resolveHostForDevice(rawUrl: string): string {
  if (Platform.OS === 'web') return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      const debuggerHost = Constants.expoConfig?.hostUri;
      const host = debuggerHost?.split(':')[0];
      if (host) {
        parsed.hostname = host;
        return parsed.toString().replace(/\/+$/, '');
      }
      if (Platform.OS === 'android') {
        parsed.hostname = '10.0.2.2';
        return parsed.toString().replace(/\/+$/, '');
      }
    }
    return rawUrl.replace(/\/+$/, '');
  } catch {
    return rawUrl.replace(/\/+$/, '');
  }
}

function getDefaultBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return resolveHostForDevice(envUrl.trim());
  }

  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const ip = debuggerHost.split(':')[0];
    return `http://${ip}:4000/api/v1`;
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000/api/v1';
  }
  return 'http://localhost:4000/api/v1';
}

export const API_BASE_URL = getDefaultBaseUrl();
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return resolveHostForDevice(url);
  }
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

const sessionExpiredListeners = new Set<() => void>();
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

export const api = new ApiClient({
  baseUrl: API_BASE_URL,
  tokenStore,
  onSessionExpired: () => {
    void tokenStore.setSession(null);
    for (const listener of sessionExpiredListeners) listener();
  },
});

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
