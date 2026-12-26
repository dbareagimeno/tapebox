import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Route } from '../domain/types';

export type Overlay = 'player' | 'queue' | 'menu' | 'picker' | 'edit' | 'sleep' | 'settings';

interface Entry {
  route: Route;
  /** Open sheets, bottom to top. Each one owns the history entry that opened it. */
  overlays: Overlay[];
  /** Entries behind this one that belong to the app. */
  depth: number;
}

/** They are about something that is only in memory, so going forward cannot reopen them. */
const TRANSIENT: Overlay[] = ['menu', 'picker', 'edit'];

/** Browsers do not say that there is nowhere to go back to: they just do nothing. */
const LEAVE_TIMEOUT_MS = 500;

const HOME: Entry = { route: { view: 'home' }, overlays: [], depth: 0 };

function readEntry(state: unknown): Entry {
  const entry = (state as { tapebox?: Entry } | null)?.tapebox;
  return entry?.route ? entry : HOME;
}

function sameRoute(a: Route, b: Route): boolean {
  return a.view === b.view && ('id' in a ? a.id : '') === ('id' in b ? b.id : '');
}

/**
 * Keeps route and open sheets in `window.history`, so the Android back button
 * and the iOS swipe go one step back instead of leaving the app (and stopping
 * the music). The URL never changes: no server-side fallback is needed.
 */
export function useRouter() {
  const [entry, setEntry] = useState<Entry>(() => {
    // After a reload keep the view, but not the sheets
    const restored = { ...readEntry(window.history.state), overlays: [] };
    window.history.replaceState({ tapebox: restored }, '');
    return restored;
  });
  const entryRef = useRef(entry);
  // history.back() is asynchronous: ignore further steps until it lands
  const leavingRef = useRef(false);
  const leaveTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      leavingRef.current = false;
      window.clearTimeout(leaveTimerRef.current);
      const entry = readEntry(e.state);
      const overlays = entry.overlays.filter((overlay) => !TRANSIENT.includes(overlay));
      entryRef.current = { ...entry, overlays };
      if (overlays.length < entry.overlays.length) {
        window.history.replaceState({ tapebox: entryRef.current }, '');
      }
      setEntry(entryRef.current);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.clearTimeout(leaveTimerRef.current);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const write = useCallback((next: Entry, replace: boolean) => {
    entryRef.current = next;
    window.history[replace ? 'replaceState' : 'pushState']({ tapebox: next }, '');
    setEntry(next);
  }, []);

  const leave = useCallback(
    (steps: number) => {
      if (steps === 0 || leavingRef.current) return;
      leavingRef.current = true;
      leaveTimerRef.current = window.setTimeout(() => {
        // The history was cut short: do by hand what going back would have done
        leavingRef.current = false;
        const { route, overlays } = entryRef.current;
        write(
          overlays.length > 0 ? { route, overlays: overlays.slice(0, -steps), depth: 0 } : HOME,
          true,
        );
      }, LEAVE_TIMEOUT_MS);
      window.history.go(-steps);
    },
    [write],
  );

  const navigate = useCallback(
    (route: Route) => {
      if (leavingRef.current) return;
      const { route: from, overlays, depth } = entryRef.current;
      const top = overlays.at(-1);
      // Sheets vanish from history; going back to the full player is useful
      const replace = top ? top !== 'player' : sameRoute(from, route);
      write({ route, overlays: [], depth: replace ? depth : depth + 1 }, replace);
      if (!sameRoute(from, route)) window.scrollTo({ top: 0 });
    },
    [write],
  );

  const goBack = useCallback(() => {
    if (entryRef.current.depth > 0) leave(1);
    else write(HOME, true);
  }, [leave, write]);

  const openOverlay = useCallback(
    (overlay: Overlay) => {
      const { route, overlays, depth } = entryRef.current;
      if (leavingRef.current || overlays.includes(overlay)) return;
      // A menu is replaced by the sheet it opens
      const replace = overlays.at(-1) === 'menu';
      const below = replace ? overlays.slice(0, -1) : overlays;
      write({ route, overlays: [...below, overlay], depth: replace ? depth : depth + 1 }, replace);
    },
    [write],
  );

  /** Closes the sheet if it is on top; a no-op when navigating already closed it. */
  const closeOverlay = useCallback(
    (overlay: Overlay) => {
      const { overlays } = entryRef.current;
      if (overlays.at(-1) === overlay) leave(1);
    },
    [leave],
  );

  const closeAllOverlays = useCallback(() => leave(entryRef.current.overlays.length), [leave]);

  return useMemo(
    () => ({
      route: entry.route,
      overlays: entry.overlays,
      navigate,
      goBack,
      openOverlay,
      closeOverlay,
      closeAllOverlays,
    }),
    [entry, navigate, goBack, openOverlay, closeOverlay, closeAllOverlays],
  );
}
