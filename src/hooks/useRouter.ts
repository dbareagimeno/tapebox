import { useCallback, useEffect, useRef, useState } from 'react';
import type { Route } from '../types';

export type Overlay = 'player' | 'queue' | 'menu';

interface Entry {
  route: Route;
  /** Open sheets, bottom to top. Each one owns the history entry that opened it. */
  overlays: Overlay[];
  /** Entries behind this one that belong to the app. */
  depth: number;
}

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

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      leavingRef.current = false;
      entryRef.current = readEntry(e.state);
      setEntry(entryRef.current);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const write = useCallback((next: Entry, replace: boolean) => {
    entryRef.current = next;
    window.history[replace ? 'replaceState' : 'pushState']({ tapebox: next }, '');
    setEntry(next);
  }, []);

  const leave = useCallback((steps: number) => {
    if (steps === 0 || leavingRef.current) return;
    leavingRef.current = true;
    window.history.go(-steps);
  }, []);

  const navigate = useCallback(
    (route: Route) => {
      if (leavingRef.current) return;
      const { route: from, overlays, depth } = entryRef.current;
      const top = overlays[overlays.length - 1];
      // Menus vanish from history; going back to the full player is useful
      const replace = top === 'menu' || top === 'queue' || (!top && sameRoute(from, route));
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
      write({ route, overlays: [...overlays, overlay], depth: depth + 1 }, false);
    },
    [write],
  );

  /** Closes the sheet if it is on top; a no-op when navigating already closed it. */
  const closeOverlay = useCallback(
    (overlay: Overlay) => {
      const { overlays } = entryRef.current;
      if (overlays[overlays.length - 1] === overlay) leave(1);
    },
    [leave],
  );

  const closeAllOverlays = useCallback(() => leave(entryRef.current.overlays.length), [leave]);

  return {
    route: entry.route,
    overlays: entry.overlays,
    navigate,
    goBack,
    openOverlay,
    closeOverlay,
    closeAllOverlays,
  };
}
