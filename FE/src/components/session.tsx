'use client';
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api, post } from '@/lib/api';
import type { User } from '@/lib/types';
const Context = createContext<{
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}>({ user: null, loading: true, refresh: async () => {}, logout: async () => {} });
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true);
  async function refresh() {
    try {
      setUser(await api<User>('/auth/me'));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }
  async function logout() {
    await post('/auth/logout');
    setUser(null);
    window.location.assign('/');
  }
  useEffect(() => {
    void refresh();
  }, []);
  return <Context.Provider value={{ user, loading, refresh, logout }}>{children}</Context.Provider>;
}
export const useSession = () => useContext(Context);
