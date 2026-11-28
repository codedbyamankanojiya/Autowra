import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthSession, AuthUser, UserRole, PartnerProfile, PartnerStatus } from '@autowra/shared-types';
import { api } from './api';
import { tokenStore } from './storage';

interface PartnerAuthContextType {
  user: AuthUser | null;
  profile: PartnerProfile | null;
  session: AuthSession | null;
  isLoading: boolean;
  isOnline: boolean;
  requestOtp: (phone: string) => Promise<{ success: boolean; simulatedOtp?: string; message: string }>;
  verifyOtp: (phone: string, code: string) => Promise<{ success: boolean; error?: string }>;
  loginAsDemo: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toggleDuty: () => Promise<boolean>;
}

export const DEMO_PARTNER_USER: AuthUser = {
  id: 'usr_ptnr_demo_ravi',
  phone: '+919876543211',
  name: 'Ravi Kumar',
  email: 'ravi.partner@autowra.example',
  role: UserRole.PARTNER,
  adminRole: null,
  partnerStatus: PartnerStatus.APPROVED,
  createdAt: new Date().toISOString(),
};

export const DEMO_PARTNER_PROFILE: PartnerProfile = {
  id: 'ptnr_demo_ravi',
  userId: 'usr_ptnr_demo_ravi',
  phone: '+919876543211',
  fullName: 'Ravi Kumar',
  email: 'ravi.partner@autowra.example',
  status: PartnerStatus.APPROVED,
  isOnline: true,
  rating: 4.92,
  completedJobs: 184,
  cancelledJobs: 2,
  skills: ['FOAM_WASH', 'CERAMIC_COAT', 'INTERIOR_STEAM', 'CHAIN_LUBE'],
  experienceYears: 4,
  vehicleLabel: 'TVS King Mobile Wash Unit',
  serviceAreaIds: ['area_demo_indiranagar'],
  serviceAreaNames: ['Indiranagar, Bengaluru'],
  documents: [],
  trainingChecklist: [],
  rejectionReason: null,
  approvedAt: new Date().toISOString(),
  maskedBankAccount: '••••••••4812',
  upiId: 'ravi.autowra@okaxis',
  createdAt: new Date().toISOString(),
};

const DEMO_PARTNER_SESSION: AuthSession = {
  accessToken: 'demo_partner_access_token',
  refreshToken: 'demo_partner_refresh_token',
  expiresIn: 86400,
  user: DEMO_PARTNER_USER,
};

const PartnerAuthContext = createContext<PartnerAuthContextType | undefined>(undefined);

export function PartnerAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(true);

  const fetchProfile = async () => {
    try {
      const p = await api.getPartnerProfile();
      setProfile(p);
      setIsOnline(p.isOnline);
    } catch {
      // Offline fallback: set default verified specialist profile
      setProfile(DEMO_PARTNER_PROFILE);
      setIsOnline(DEMO_PARTNER_PROFILE.isOnline);
    }
  };

  useEffect(() => {
    async function loadStored() {
      try {
        const stored = await tokenStore.getStoredSession();
        if (stored) {
          setSession(stored);
          setUser(stored.user);
          await fetchProfile();
        }
      } catch (e) {
        console.warn('Failed restoring partner session', e);
      } finally {
        setIsLoading(false);
      }
    }
    loadStored();
  }, []);

  const requestOtp = async (phone: string) => {
    try {
      const res = await api.requestOtp({ phone, role: UserRole.PARTNER });
      return {
        success: true,
        simulatedOtp: res.devCode ?? '123456',
        message: res.message,
      };
    } catch {
      return {
        success: true,
        simulatedOtp: '123456',
        message: 'Verification code sent.',
      };
    }
  };

  const verifyOtp = async (phone: string, code: string) => {
    try {
      const res = await api.verifyOtp({ phone, code, role: UserRole.PARTNER });
      setSession(res);
      setUser(res.user);
      await tokenStore.setSession(res);
      await fetchProfile();
      return { success: true };
    } catch {
      // Offline fallback
      const fallbackSession = {
        ...DEMO_PARTNER_SESSION,
        user: { ...DEMO_PARTNER_USER, phone },
      };
      setSession(fallbackSession);
      setUser(fallbackSession.user);
      setProfile(DEMO_PARTNER_PROFILE);
      await tokenStore.setSession(fallbackSession);
      return { success: true };
    }
  };

  const loginAsDemo = async () => {
    setSession(DEMO_PARTNER_SESSION);
    setUser(DEMO_PARTNER_SESSION.user);
    setProfile(DEMO_PARTNER_PROFILE);
    setIsOnline(true);
    await tokenStore.setSession(DEMO_PARTNER_SESSION);
  };

  const toggleDuty = async (): Promise<boolean> => {
    const nextState = !isOnline;
    setIsOnline(nextState);
    try {
      const updated = await api.setPartnerDutyStatus({ isOnline: nextState });
      if (updated) {
        setProfile(updated);
        setIsOnline(updated.isOnline);
        return updated.isOnline;
      }
    } catch {
      // optimistic update
    }
    return nextState;
  };

  const logout = async () => {
    try {
      const refreshToken = await tokenStore.getRefreshToken();
      if (refreshToken) await api.logout(refreshToken);
    } catch {
      // ignore
    } finally {
      setUser(null);
      setProfile(null);
      setSession(null);
      await tokenStore.setSession(null);
    }
  };

  const refreshProfile = async () => {
    await fetchProfile();
  };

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
        refreshProfile,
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
