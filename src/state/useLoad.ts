import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '../domain/types';
import { useAuth } from './AuthContext';

interface LoadState<T> {
  key: string;
  data?: T;
  failed: boolean;
}

const reloaders = new Set<(prefix: string) => void>();

/** Reloads whatever is on screen whose key starts with one of the prefixes. */
export function invalidate(...prefixes: string[]): void {
  for (const reload of reloaders) prefixes.forEach(reload);
}

/**
 * Loads data for the current session. `key` identifies what is being loaded:
 * when it changes the previous data is dropped and late responses are ignored.
 */
export function useLoad<T>(key: string, load: (session: Session) => Promise<T>) {
  const { session } = useAuth();
  const [state, setState] = useState<LoadState<T>>({ key, failed: false });
  const [version, setVersion] = useState(0);
  // `load` is identified by `key`: callers pass inline functions
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    if (!session) return undefined;
    let active = true;
    loadRef
      .current(session)
      .then((data) => {
        if (active) setState({ key, data, failed: false });
      })
      .catch(() => {
        // Keep what is on screen when reloading the same thing fails
        if (active) {
          setState((prev) =>
            prev.key === key ? { ...prev, failed: true } : { key, failed: true },
          );
        }
      });
    return () => {
      active = false;
    };
  }, [session, key, version]);

  const reload = useCallback(() => {
    setState((prev) => ({ ...prev, failed: false }));
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    const onInvalidate = (prefix: string) => {
      if (key.startsWith(prefix)) reload();
    };
    reloaders.add(onInvalidate);
    return () => {
      reloaders.delete(onInvalidate);
    };
  }, [key, reload]);

  const current: LoadState<T> = state.key === key ? state : { key, failed: false };
  return { data: current.data, failed: current.failed, reload };
}
