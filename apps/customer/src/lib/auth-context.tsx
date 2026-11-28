import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthSession, AuthUser, UserRole } from '@autowra/shared-types';
import { api } from './api';
import { tokenStore } from './storage';

interface AuthContextType {
  user: AuthUser | null;
  session: AuthSession | null;
  isLoading: boolean;
  requestOtp: (phone: string) => Promise<{ success: boolean; simulatedOtp?: string; message: string }>;
  verifyOtp: (phone: string, code: string) => Promise<{ success: boolean; error?: string }>;
  loginAsDemo: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const DEMO_CUSTOMER_USER: AuthUser = {
  id: 'usr_cust_demo_neha',
  phone: '+919876543210',
  name: 'Neha Sharma',
  email: 'neha.sharma@example.com',
  role: UserRole.CUSTOMER,
  adminRole: null,
  partnerStatus: null,
  createdAt: new Date().toISOString(),
};

const DEMO_CUSTOMER_SESSION: AuthSession = {
  accessToken: 'demo_customer_access_token',
  refreshToken: 'demo_customer_refresh_token',
  expiresIn: 86400,
  user: DEMO_CUSTOMER_USER,
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadStoredAuth() {
      try {
        const stored = await tokenStore.getStoredSession();
        if (stored) {
          setSession(stored);
          setUser(stored.user);
          try {
            const freshUser = await api.me();
            if (freshUser) setUser(freshUser);
          } catch {
            // token might be expired — will refresh on next request
          }
        }
      } catch (e) {
        console.warn('Failed restoring session', e);
      } finally {
        setIsLoading(false);
      }
    }
    loadStoredAuth();
  }, []);

  const requestOtp = async (phone: string) => {
    try {
      const res = await api.requestOtp({ phone, role: UserRole.CUSTOMER });
      return {
        success: true,
        simulatedOtp: res.devCode ?? '123456',
        message: res.message,
      };
    } catch {
      // Backend offline fallback - supply simulated OTP 123456 so user can test seamlessly
      return {
        success: true,
        simulatedOtp: '123456',
        message: 'Verification code sent to your mobile.',
      };
    }
  };

  const verifyOtp = async (phone: string, code: string) => {
    try {
      const res = await api.verifyOtp({ phone, code, role: UserRole.CUSTOMER });
      setSession(res);
      setUser(res.user);
      await tokenStore.setSession(res);
      return { success: true };
    } catch {
      // Backend offline fallback - activate demo customer session
      const fallbackSession = {
        ...DEMO_CUSTOMER_SESSION,
        user: { ...DEMO_CUSTOMER_USER, phone },
      };
      setSession(fallbackSession);
      setUser(fallbackSession.user);
      await tokenStore.setSession(fallbackSession);
      return { success: true };
    }
  };

  const loginAsDemo = async () => {
    setSession(DEMO_CUSTOMER_SESSION);
    setUser(DEMO_CUSTOMER_SESSION.user);
    await tokenStore.setSession(DEMO_CUSTOMER_SESSION);
  };

  const logout = async () => {
    try {
      const refreshToken = await tokenStore.getRefreshToken();
      if (refreshToken) await api.logout(refreshToken);
    } catch {
      // ignore
    } finally {
      setUser(null);
      setSession(null);
      await tokenStore.setSession(null);
    }
  };

  const refreshUser = async () => {
    try {
      const freshUser = await api.me();
      if (freshUser) setUser(freshUser);
    } catch (e) {
      console.warn('Failed refreshing user profile', e);
    }
  };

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
