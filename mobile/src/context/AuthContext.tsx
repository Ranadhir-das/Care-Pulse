import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { careApi, setUnauthorizedHandler } from '@/src/lib/api';
import { getAuthToken, setAuthToken } from '@/src/lib/storage';
import type { User } from '@/src/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  unreadCount: number;
  isClinic: boolean;
  isPatient: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    gender?: string;
    dob?: string;
    blood_group?: string;
    address?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<User | null>;
  refreshNotifications: () => Promise<number>;
  updateProfile: (payload: {
    name: string;
    phone?: string;
    gender?: string;
    dob?: string;
    blood_group?: string;
    address?: string;
  }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const logout = useCallback(async () => {
    await setAuthToken(null);
    setUser(null);
    setUnreadCount(0);
  }, []);

  const refreshNotifications = useCallback(async (): Promise<number> => {
    try {
      const token = await getAuthToken();
      if (!token) {
        setUnreadCount(0);
        return 0;
      }
      const data = await careApi.getNotifications();
      setUnreadCount(data.unreadCount || 0);
      return data.unreadCount || 0;
    } catch {
      return 0;
    }
  }, []);

  const refreshMe = useCallback(async (): Promise<User | null> => {
    try {
      const token = await getAuthToken();
      if (!token) {
        setUser(null);
        setUnreadCount(0);
        return null;
      }
      const { user: fetched } = await careApi.me();
      setUser(fetched);
      refreshNotifications();
      return fetched;
    } catch {
      setUser(null);
      return null;
    }
  }, [refreshNotifications]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setUser(null);
      setUnreadCount(0);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await getAuthToken();
        if (token && active) {
          const { user: fetched } = await careApi.me();
          if (active) {
            setUser(fetched);
            refreshNotifications();
          }
        }
      } catch {
        if (active) {
          await setAuthToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshNotifications]);

  // Lightweight polling for unread alerts while signed in
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      refreshNotifications();
    }, 30000);
    return () => clearInterval(timer);
  }, [user, refreshNotifications]);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const res = await careApi.login(email, password);
      await setAuthToken(res.token);
      setUser(res.user);
      refreshNotifications();
      return res.user;
    },
    [refreshNotifications]
  );

  const signup = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      gender?: string;
      dob?: string;
      blood_group?: string;
      address?: string;
    }): Promise<User> => {
      const res = await careApi.signup(payload);
      await setAuthToken(res.token);
      setUser(res.user);
      refreshNotifications();
      return res.user;
    },
    [refreshNotifications]
  );

  const updateProfile = useCallback(
    async (payload: {
      name: string;
      phone?: string;
      gender?: string;
      dob?: string;
      blood_group?: string;
      address?: string;
    }): Promise<User> => {
      const res = await careApi.updateProfile(payload);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      unreadCount,
      isClinic: user?.role === 'clinic',
      isPatient: !user || user.role === 'patient' || user.role === 'admin',
      login,
      signup,
      logout,
      refreshMe,
      refreshNotifications,
      updateProfile,
    }),
    [user, loading, unreadCount, login, signup, logout, refreshMe, refreshNotifications, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
