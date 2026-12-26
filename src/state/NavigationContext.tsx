import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Album, Playlist, Song } from '../domain/types';
import { useRouter } from './useRouter';

export type MenuTarget =
  { kind: 'song'; song: Song; onRemove?: () => void } | { kind: 'album'; album: Album };

/** What the open sheets are about. Too large for the browser history. */
interface Subjects {
  menu: MenuTarget | null;
  picker: Song[];
  edit: Playlist | null;
}

type NavigationValue = ReturnType<typeof useRouter> & {
  subjects: Subjects;
  openMenu: (target: MenuTarget) => void;
  /** Asks for the playlist these songs should be added to. */
  openPicker: (songs: Song[]) => void;
  openEditor: (playlist: Playlist) => void;
};

const NavigationContext = createContext<NavigationValue | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { openOverlay } = router;
  const [subjects, setSubjects] = useState<Subjects>({ menu: null, picker: [], edit: null });

  const openMenu = useCallback(
    (menu: MenuTarget) => {
      setSubjects((previous) => ({ ...previous, menu }));
      openOverlay('menu');
    },
    [openOverlay],
  );
  const openPicker = useCallback(
    (picker: Song[]) => {
      setSubjects((previous) => ({ ...previous, picker }));
      openOverlay('picker');
    },
    [openOverlay],
  );
  const openEditor = useCallback(
    (edit: Playlist) => {
      setSubjects((previous) => ({ ...previous, edit }));
      openOverlay('edit');
    },
    [openOverlay],
  );

  const value = useMemo(
    () => ({ ...router, subjects, openMenu, openPicker, openEditor }),
    [router, subjects, openMenu, openPicker, openEditor],
  );
  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation(): NavigationValue {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigation debe usarse dentro de NavigationProvider');
  return ctx;
}
