import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiClientError } from '@autowra/api-client';
import { AuthSession, AuthUser, PartnerProfile, UserRole } from '@autowra/shared-types';
import { api, getErrorMessage, onPartnerSessionExpired } from './api';
import { tokenStore } from './storage';

export const SEEDED_DEMO_PARTNER_PHONE = '+919000000002';
export const SEEDED_DEMO_OTP = '123456';

interface PartnerAuthContextType {
  user: AuthUser | null;
  profile: PartnerProfile | null;
  session: AuthSession | null;
  isLoading: boolean;
  isOnline: boolean;
  requestOtp: (phone: string) => Promise<{ success: boolean; simulatedOtp?: string; message: string }>;
  verifyOtp: (phone: string, code: string) => Promise<{ success: boolean; error?: string }>;
  loginAsDemo: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toggleDuty: () => Promise<{ isOnline: boolean; error?: string }>;
}

const PartnerAuthContext = createContext<PartnerAuthContextType | undefined>(undefined);

export function PartnerAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(false);

  const fetchProfile = useCallback(async () => {
    try {
      const p = await api.getPartnerProfile();
      setProfile(p);
      setIsOnline(p.isOnline);
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 404) {
        // Brand-new partner who has not registered KYC profile yet
        setProfile(null);
        setIsOnline(false);
        return;
      }
      console.warn('Unable to load partner profile:', getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadStored() {
      try {
        const stored = await tokenStore.getStoredSession();
        if (stored && active) {
          setSession(stored);
          setUser(stored.user);
          await fetchProfile();
        }
      } catch (e) {
        console.warn('Failed restoring partner session', e);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadStored();

    const unsubscribe = onPartnerSessionExpired(() => {
      if (!active) return;
      setUser(null);
      setProfile(null);
      setSession(null);
      setIsOnline(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [fetchProfile]);

  const requestOtp = useCallback(async (phone: string) => {
    try {
      const res = await api.requestOtp({ phone, role: UserRole.PARTNER });
      return {
        success: true,
        simulatedOtp: res.devCode ?? undefined,
        message: res.message,
      };
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(err, 'Could not request verification code.'),
      };
    }
  }, []);

  const verifyOtp = useCallback(
    async (phone: string, code: string) => {
      try {
        const res = await api.verifyOtp({ phone, code, role: UserRole.PARTNER });
        setSession(res);
        setUser(res.user);
        await tokenStore.setSession(res);
        await fetchProfile();
        return { success: true };
      } catch (err) {
        return {
          success: false,
          error: getErrorMessage(err, 'Invalid or expired verification code.'),
        };
      }
    },
    [fetchProfile],
  );

  const loginAsDemo = useCallback(async () => {
    const req = await requestOtp(SEEDED_DEMO_PARTNER_PHONE);
    if (!req.success) {
      return { success: false, error: req.message };
    }
    return verifyOtp(SEEDED_DEMO_PARTNER_PHONE, req.simulatedOtp ?? SEEDED_DEMO_OTP);
  }, [requestOtp, verifyOtp]);

  const toggleDuty = useCallback(async (): Promise<{ isOnline: boolean; error?: string }> => {
    const nextState = !isOnline;
    try {
      const updated = await api.setPartnerDutyStatus({ isOnline: nextState });
      setProfile(updated);
      setIsOnline(updated.isOnline);
      return { isOnline: updated.isOnline };
    } catch (err) {
      return {
        isOnline,
        error: getErrorMessage(err, 'Unable to change online status.'),
      };
    }
  }, [isOnline]);

  const logout = useCallback(async () => {
    try {
      const refreshToken = await tokenStore.getRefreshToken();
      if (refreshToken) await api.logout(refreshToken);
    } catch {
      // ignore logout error
    } finally {
      setUser(null);
      setProfile(null);
      setSession(null);
      setIsOnline(false);
      await tokenStore.setSession(null);
    }
  }, []);

  return (
    <PartnerAuthContext.Provider
      value={{
        user,
        profile,
        session,
        isLoading,
        isOnline,
        requestOtp,
        verifyOtp,
        loginAsDemo,
        logout,
        refreshProfile: fetchProfile,
        toggleDuty,
      }}
    >
      {children}
    </PartnerAuthContext.Provider>
  );
}

export function usePartnerAuth(): PartnerAuthContextType {
  const context = useContext(PartnerAuthContext);
  if (!context) {
    throw new Error('usePartnerAuth must be used within a PartnerAuthProvider');
  }
  return context;
}
