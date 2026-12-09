import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthSession, AuthUser, UserRole } from '@autowra/shared-types';
import { api, getErrorMessage, onSessionExpired } from './api';
import { tokenStore } from './storage';

export const SEEDED_DEMO_CUSTOMER_PHONE = '+919000000003';
export const SEEDED_DEMO_OTP = '123456';

interface AuthContextType {
  user: AuthUser | null;
  session: AuthSession | null;
  isLoading: boolean;
  requestOtp: (phone: string) => Promise<{ success: boolean; simulatedOtp?: string; message: string }>;
  verifyOtp: (phone: string, code: string) => Promise<{ success: boolean; error?: string }>;
  loginAsDemo: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    async function loadStoredAuth() {
      try {
        const stored = await tokenStore.getStoredSession();
        if (stored && active) {
          setSession(stored);
          setUser(stored.user);
          try {
            const freshUser = await api.me();
            if (freshUser && active) setUser(freshUser);
          } catch {
            // 401 refresh & expiration handled inside ApiClient
          }
        }
      } catch (e) {
        console.warn('Failed restoring session', e);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadStoredAuth();
    const unsubscribe = onSessionExpired(() => {
      if (!active) return;
      setSession(null);
      setUser(null);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const requestOtp = useCallback(async (phone: string) => {
    try {
      const res = await api.requestOtp({ phone, role: UserRole.CUSTOMER });
      return {
        success: true,
        simulatedOtp: res.devCode ?? undefined,
        message: res.message,
      };
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(err, 'Unable to send verification code. Check your connection.'),
      };
    }
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    try {
      const res = await api.verifyOtp({ phone, code, role: UserRole.CUSTOMER });
      setSession(res);
      setUser(res.user);
      await tokenStore.setSession(res);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: getErrorMessage(err, 'Invalid verification code. Please try again.'),
      };
    }
  }, []);

  const loginAsDemo = useCallback(async () => {
    const req = await requestOtp(SEEDED_DEMO_CUSTOMER_PHONE);
    if (!req.success) {
      return { success: false, error: req.message };
    }
    return verifyOtp(SEEDED_DEMO_CUSTOMER_PHONE, req.simulatedOtp ?? SEEDED_DEMO_OTP);
  }, [requestOtp, verifyOtp]);

  const logout = useCallback(async () => {
    try {
      const refreshToken = await tokenStore.getRefreshToken();
      if (refreshToken) await api.logout(refreshToken);
    } catch {
      // ignore network error during logout
    } finally {
      setUser(null);
      setSession(null);
      await tokenStore.setSession(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const freshUser = await api.me();
      if (freshUser) setUser(freshUser);
    } catch (e) {
      console.warn('Failed refreshing user profile', e);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        requestOtp,
        verifyOtp,
        loginAsDemo,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
