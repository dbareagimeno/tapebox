import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { Session } from '../types';

interface LoadState<T> {
  key: string;
  data?: T;
  failed: boolean;
}

/**
 * Loads data for the current session. `key` identifies what is being loaded:
 * when it changes the previous data is dropped and late responses are ignored.
 */
export function useLoad<T>(key: string, load: (session: Session) => Promise<T>) {
  const { session } = useAuth();
  const [state, setState] = useState<LoadState<T>>({ key, failed: false });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!session) return;
    let active = true;
    // Keep what is on screen while reloading the same thing
    setState((prev) => ({ key, data: prev.key === key ? prev.data : undefined, failed: false }));
    load(session)
      .then((data) => {
        if (active) setState({ key, data, failed: false });
      })
      .catch(() => {
        if (active) setState((prev) => ({ ...prev, failed: true }));
      });
    return () => {
      active = false;
    };
    // `load` is identified by `key`, callers pass inline functions
  }, [session, key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current: LoadState<T> = state.key === key ? state : { key, failed: false };
  return { data: current.data, failed: current.failed, reload };
}
