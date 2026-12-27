import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { clearSession, loadSavedSession, loginWithPassword, getSsoSession } from '../api/auth';
import { ping } from '../api/client';
import type { Session } from '../domain/types';
import { removeStored } from '../platform/storage';
import { clearLoadCache } from './loadCache';
import { RECENT_SEARCHES_KEY } from './storageKeys';

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  /** The server did not answer, so we cannot tell how to sign in. */
  unreachable: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function resolveSession(): Promise<{ session: Session | null; unreachable: boolean }> {
  // 1. Prefer reverse-proxy SSO session when present
  let unreachable = false;
  try {
    const sso = await getSsoSession();
    if (sso) return { session: sso, unreachable: false };
  } catch {
    unreachable = true;
  }

  // 2. Otherwise check saved password login
  const saved = loadSavedSession();
  if (!saved) return { session: null, unreachable };
  try {
    if (await ping(saved)) return { session: saved, unreachable: false };
    clearSession();
    return { session: null, unreachable: false };
  } catch {
    // Offline / temporary failure: keep saved session so user isn't kicked out
    return { session: saved, unreachable: false };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    let active = true;
    void resolveSession().then((result) => {
      if (!active) return;
      setSession(result.session);
      setUnreachable(result.unreachable);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const next = await loginWithPassword(username, password);
    clearLoadCache();
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    clearLoadCache();
    removeStored(RECENT_SEARCHES_KEY);
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, loading, unreachable, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
