import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  api,
  getStoredToken,
  getStoredUser,
  saveAuthStorage,
  clearAuthStorage,
  setUnauthorizedHandler,
} from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearAuthStorage();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const refreshUser = useCallback(async () => {
    const storedToken = getStoredToken();
    if (!storedToken) return null;
    try {
      const data = await api.get('/api/auth/me');
      if (data?.user) {
        saveAuthStorage(storedToken, data.user);
        setUser(data.user);
        setToken(storedToken);
        return data.user;
      }
      logout();
      return null;
    } catch {
      logout();
      return null;
    }
  }, [logout]);

  useEffect(() => {
    let active = true;
    const storedToken = getStoredToken();

    if (!storedToken) {
      setIsLoading(false);
      return undefined;
    }

    api
      .get('/api/auth/me')
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          saveAuthStorage(storedToken, data.user);
          setUser(data.user);
          setToken(storedToken);
        } else {
          logout();
        }
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [logout]);

  const login = useCallback(async ({ email, password }) => {
    const data = await api.post('/api/auth/login', { email, password }, { auth: false });
    saveAuthStorage(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const signup = useCallback(async (payload) => {
    const data = await api.post('/api/auth/signup', payload, { auth: false });
    return data;
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isLoading,
      login,
      signup,
      logout,
      refreshUser,
    }),
    [user, token, isLoading, login, signup, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
