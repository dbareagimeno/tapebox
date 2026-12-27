import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Album, Artist, Playlist, Song } from '../domain/types';
import { useRouter, type Overlay } from './useRouter';

export type MenuTarget =
  | { kind: 'song'; song: Song; onRemove?: () => void }
  | { kind: 'album'; album: Album }
  | { kind: 'artist'; artist: Artist };

/** A question before doing something that cannot be undone. */
export interface ConfirmRequest {
  title: string;
  message?: string;
  confirmLabel: string;
  onConfirm?: () => void;
  /** The sheet below, which is closed too when confirming. */
  alsoClose?: Overlay;
}

/** What the open sheets are about. Too large for the browser history. */
interface Subjects {
  menu: MenuTarget | null;
  picker: Song[];
  edit: Playlist | null;
  confirm: ConfirmRequest | null;
}

type NavigationValue = ReturnType<typeof useRouter> & {
  subjects: Subjects;
  openMenu: (target: MenuTarget) => void;
  /** Asks for the playlist these songs should be added to. */
  openPicker: (songs: Song[]) => void;
  openEditor: (playlist: Playlist) => void;
  openConfirm: (request: ConfirmRequest) => void;
  /** Whether the full player shows the lyrics instead of the cover. */
  showLyrics: boolean;
  setShowLyrics: (show: boolean) => void;
};

const NavigationContext = createContext<NavigationValue | null>(null);

const NO_SUBJECTS: Subjects = { menu: null, picker: [], edit: null, confirm: null };

export function NavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { openOverlay } = router;
  const [subjects, setSubjects] = useState<Subjects>(NO_SUBJECTS);
  const [showLyrics, setShowLyrics] = useState(false);

  const open = useCallback(
    <K extends keyof Subjects>(overlay: Overlay & K, subject: Subjects[K]) => {
      setSubjects((previous) => ({ ...previous, [overlay]: subject }));
      openOverlay(overlay);
    },
    [openOverlay],
  );
  const openMenu = useCallback((menu: MenuTarget) => open('menu', menu), [open]);
  const openPicker = useCallback((picker: Song[]) => open('picker', picker), [open]);
  const openEditor = useCallback((edit: Playlist) => open('edit', edit), [open]);
  const openConfirm = useCallback((confirm: ConfirmRequest) => open('confirm', confirm), [open]);

  const value = useMemo(
    () => ({
      ...router,
      subjects,
      openMenu,
      openPicker,
      openEditor,
      openConfirm,
      showLyrics,
      setShowLyrics,
    }),
    [router, subjects, openMenu, openPicker, openEditor, openConfirm, showLyrics],
  );
  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation(): NavigationValue {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigation debe usarse dentro de NavigationProvider');
  return ctx;
}
