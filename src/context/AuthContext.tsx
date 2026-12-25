import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  clearSession,
  loadSavedSession,
  loginWithPassword,
  trySsoSession,
} from '../api/auth';
import { ping } from '../api/subsonic';
import type { Session } from '../types';

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      // 1. Prefer reverse-proxy SSO session when present
      const sso = await trySsoSession();
      if (sso) {
        if (active) {
          setSession(sso);
          setLoading(false);
        }
        return;
      }

      // 2. Otherwise check saved password login
      const saved = loadSavedSession();
      if (saved) {
        try {
          const ok = await ping(saved);
          if (active) {
            if (ok) {
              setSession(saved);
            } else {
              clearSession();
            }
          }
        } catch {
          // Offline / temporary failure: keep saved session so user isn't kicked out
          if (active) setSession(saved);
        }
      }

      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const next = await loginWithPassword(username, password);
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
