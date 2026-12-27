import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getStarred, setStarred, type Starrable } from '../api/library';
import { useAuth } from './AuthContext';
import { useNotify } from './NoticeContext';

interface FavoritesContextValue {
  isFavorite: (kind: Starrable, id: string) => boolean;
  toggleFavorite: (kind: Starrable, id: string) => Promise<void>;
  refreshFavorites: () => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

const keyOf = (kind: Starrable, id: string) => `${kind}:${id}`;
const NONE: ReadonlySet<string> = new Set();

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const notify = useNotify();
  const [favorites, setFavorites] = useState(NONE);
  /** Always up to date, for two quick taps in a row. */
  const latest = useRef(NONE);
  /** Changes when an answer that is on its way would be out of date. */
  const version = useRef(0);

  const commit = useCallback((next: ReadonlySet<string>) => {
    version.current += 1;
    latest.current = next;
    setFavorites(next);
  }, []);

  const refreshFavorites = useCallback(async () => {
    if (!session) return;
    const asked = version.current;
    try {
      const { songs, albums, artists } = await getStarred(session);
      if (version.current !== asked) return;
      commit(
        new Set([
          ...songs.map((song) => keyOf('song', song.id)),
          ...albums.map((album) => keyOf('album', album.id)),
          ...artists.map((artist) => keyOf('artist', artist.id)),
        ]),
      );
    } catch {
      // Not fatal: the hearts keep their last known state
    }
  }, [session, commit]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- it only sets state after loading
    void refreshFavorites();
    return () => commit(NONE);
  }, [refreshFavorites, commit]);

  const toggleFavorite = useCallback(
    async (kind: Starrable, id: string) => {
      if (!session) return;
      const key = keyOf(kind, id);
      const starred = !latest.current.has(key);
      const apply = (value: boolean) => {
        const next = new Set(latest.current);
        if (value) next.add(key);
        else next.delete(key);
        commit(next);
      };
      apply(starred); // optimistic
      try {
        await setStarred(session, kind, id, starred);
      } catch {
        apply(!starred);
        notify('No se pudo cambiar el favorito.');
      }
    },
    [session, commit, notify],
  );

  const value = useMemo(
    () => ({
      isFavorite: (kind: Starrable, id: string) => favorites.has(keyOf(kind, id)),
      toggleFavorite,
      refreshFavorites,
    }),
    [favorites, toggleFavorite, refreshFavorites],
  );
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites debe usarse dentro de FavoritesProvider');
  return ctx;
}
