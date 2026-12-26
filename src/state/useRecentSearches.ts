import { useCallback, useState } from 'react';
import { addRecentSearch } from '../domain/recentSearches';
import { readStored, removeStored, writeStored } from '../platform/storage';
import { useAuth } from './AuthContext';
import { RECENT_SEARCHES_KEY } from './storageKeys';

function load(username: string | undefined): string[] {
  const stored = readStored(RECENT_SEARCHES_KEY) as { user?: string; queries?: unknown } | null;
  if (!username || stored?.user !== username || !Array.isArray(stored.queries)) return [];
  return stored.queries.filter((query) => typeof query === 'string');
}

/** Searches the user got something out of, latest first. */
export function useRecentSearches() {
  const { session } = useAuth();
  const user = session?.username;
  const [recent, setRecent] = useState(() => load(user));

  const remember = useCallback(
    (query: string) => {
      const queries = addRecentSearch(load(user), query);
      writeStored(RECENT_SEARCHES_KEY, { user, queries });
      setRecent(queries);
    },
    [user],
  );

  const forgetAll = useCallback(() => {
    removeStored(RECENT_SEARCHES_KEY);
    setRecent([]);
  }, []);

  return { recent, remember, forgetAll };
}
