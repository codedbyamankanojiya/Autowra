import { ApiClient } from '@autowra/api-client';
import { tokenStore } from './storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// In development, Android emulator accesses host via 10.0.2.2; iOS simulator / web uses localhost
function getDefaultBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl;

  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const ip = debuggerHost.split(':')[0];
    return `http://${ip}:3000`;
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }
  return 'http://localhost:3000';
}

export const API_BASE_URL = getDefaultBaseUrl();

export const api = new ApiClient({
  baseUrl: API_BASE_URL,
  tokenStore,
});
