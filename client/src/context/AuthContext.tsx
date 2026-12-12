import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../api/client';
import { StudentProfile, User } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: StudentProfile | null;
  unreadNotifications: number;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: Record<string, unknown>) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setUnreadNotifications(0);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{
        user: User;
        profile: StudentProfile | null;
        unreadNotifications: number;
      }>('/auth/me');
      setUser(data.user);
      setProfile(data.profile);
      setUnreadNotifications(data.unreadNotifications);
    } catch {
      setStoredToken(null);
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshUser();
  }, []);

  async function login(email: string, password: string) {
    const data = await apiFetch<{
      token: string;
      user: User;
      profile: StudentProfile | null;
      unreadNotifications: number;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setProfile(data.profile);
    setUnreadNotifications(data.unreadNotifications ?? 0);
  }

  async function register(payload: Record<string, unknown>) {
    const data = await apiFetch<{
      token: string;
      user: User;
      profile: StudentProfile | null;
      unreadNotifications: number;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setProfile(data.profile);
    setUnreadNotifications(data.unreadNotifications ?? 0);
  }

  function logout() {
    setStoredToken(null);
    setUser(null);
    setProfile(null);
    setUnreadNotifications(0);
  }

  return (
    <AuthContext.Provider
      value={{ user, profile, unreadNotifications, loading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
