'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthSession, AuthUser } from '@autowra/shared-types';
import { api, onAdminSessionExpired, tokenStore } from './api';

interface AuthContextValue {
  user: AuthUser | null;
  session: AuthSession | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginAsDemo: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setSession(tokenStore.getSession());
      setIsLoading(false);
    });

    const unsubscribe = onAdminSessionExpired(() => {
      setSession(null);
      router.replace('/login');
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [router]);

  const login = useCallback(async (email: string, password: string) => {
    const newSession = await api.adminLogin({ email: email.trim(), password });
    tokenStore.setSession(newSession);
    setSession(newSession);
  }, []);

  const loginAsDemo = useCallback(async () => {
    await login('admin@autowra.in', 'Admin@12345');
  }, [login]);

  const logout = useCallback(async () => {
    const refreshToken = tokenStore.getRefreshToken();
    tokenStore.setSession(null);
    setSession(null);
    if (refreshToken) {
      await api.logout(refreshToken).catch(() => undefined);
    }
    router.replace('/login');
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        isLoading,
        login,
        loginAsDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
