import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '../domain/types';
import { useAuth } from './AuthContext';
import { dropCache, loadCached, readCache } from './loadCache';

interface LoadState<T> {
  key: string;
  data?: T;
  failed: boolean;
}

const reloaders = new Set<(prefix: string) => void>();

/** Reloads whatever is on screen whose key starts with one of the prefixes, and forgets the rest. */
export function invalidate(...prefixes: string[]): void {
  prefixes.forEach(dropCache);
  for (const reload of reloaders) prefixes.forEach(reload);
}

/**
 * Loads data for the current session. `key` identifies what is being loaded:
 * when it changes the previous data is dropped and late responses are ignored.
 * What was loaded before is shown at once while it is loaded again, or not even
 * that with `keep`: for what is slow to load, or different every time.
 */
export function useLoad<T>(
  key: string,
  load: (session: Session) => Promise<T>,
  { keep = false } = {},
) {
  const { session } = useAuth();
  const [state, setState] = useState<LoadState<T>>(() => ({
    key,
    data: readCache(session, key) as T | undefined,
    failed: false,
  }));
  const [version, setVersion] = useState(0);
  // `load` is identified by `key`: callers pass inline functions
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    if (!session) return undefined;
    let active = true;
    loadCached(session, key, loadRef.current, keep)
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
  }, [session, key, keep, version]);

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

  const current: LoadState<T> =
    state.key === key
      ? state
      : { key, data: readCache(session, key) as T | undefined, failed: false };
  // Also before the session was known, on the first render
  return {
    data: current.data ?? (readCache(session, key) as T | undefined),
    failed: current.failed,
    reload,
  };
}
