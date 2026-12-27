import { useEffect, useState } from 'react';
import { search, type Matches } from '../api/library';
import { useAuth } from './AuthContext';

const TYPING_PAUSE_MS = 220;

export type SearchFilter = 'all' | 'songs' | 'albums' | 'artists';

interface SearchState {
  /** Text and attempt the result belongs to. */
  key: string;
  query: string;
  matches: Matches | null;
}

/**
 * Searches while typing, ignoring whatever is no longer wanted. It belongs
 * above the search view, so visiting a result and coming back changes nothing.
 */
export function useSearch() {
  const { session } = useAuth();
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SearchState | null>(null);
  const query = text.trim();
  const key = `${attempt}:${query}`;

  useEffect(() => {
    if (!session || !query) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      search(session, query, controller.signal)
        .then((matches) => setState({ key, query, matches }))
        .catch(() => {
          if (!controller.signal.aborted) setState({ key, query, matches: null });
        });
    }, TYPING_PAUSE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [session, query, key]);

  const isDone = state?.key === key;
  return {
    text,
    setText: (next: string) => {
      setText(next);
      if (!next.trim()) setFilter('all');
    },
    query,
    filter,
    setFilter,
    // The previous matches stay on screen while the new ones load
    matches: query ? (state?.matches ?? null) : null,
    matchedQuery: state?.query ?? '',
    isLoading: Boolean(query) && !isDone,
    failed: isDone && state.matches === null,
    retry: () => setAttempt((n) => n + 1),
  };
}
