import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

  const refreshFavorites = useCallback(async () => {
    if (!session) return;
    try {
      const { songs, albums } = await getStarred(session);
      setFavorites(
        new Set([
          ...songs.map((song) => keyOf('song', song.id)),
          ...albums.map((album) => keyOf('album', album.id)),
        ]),
      );
    } catch {
      // Not fatal: the hearts keep their last known state
    }
  }, [session]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- it only sets state after loading
    void refreshFavorites();
    return () => setFavorites(NONE);
  }, [refreshFavorites]);

  const toggleFavorite = useCallback(
    async (kind: Starrable, id: string) => {
      if (!session) return;
      const key = keyOf(kind, id);
      const starred = !favorites.has(key);
      const apply = (value: boolean) =>
        setFavorites((previous) => {
          const copy = new Set(previous);
          if (value) copy.add(key);
          else copy.delete(key);
          return copy;
        });
      apply(starred); // optimistic
      try {
        await setStarred(session, kind, id, starred);
      } catch {
        apply(!starred);
        notify('No se pudo cambiar el favorito.');
      }
    },
    [session, favorites, notify],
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
