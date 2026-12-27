import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Route } from '../domain/types';

export type Overlay =
  'player' | 'queue' | 'menu' | 'picker' | 'edit' | 'sleep' | 'settings' | 'confirm';

interface Entry {
  route: Route;
  /** Open sheets, bottom to top. Each one owns the history entry that opened it. */
  overlays: Overlay[];
  /** Entries behind this one that belong to the app. */
  depth: number;
  /** How far down the view was when leaving it. */
  scroll?: number;
  /** Whether it was reached by going back or reloading, not by asking for it. */
  isReturn?: boolean;
}

/** They are about something that is only in memory, so going forward cannot reopen them. */
const TRANSIENT: Overlay[] = ['menu', 'picker', 'edit', 'confirm'];

/** Browsers do not say that there is nowhere to go back to: they just do nothing. */
const LEAVE_TIMEOUT_MS = 500;
/** Frames to wait for a view that is still loading to be long enough to scroll back. */
const SCROLL_ATTEMPTS = 20;

const HOME: Entry = { route: { view: 'home' }, overlays: [], depth: 0 };

function readEntry(state: unknown): Entry {
  const entry = (state as { tapebox?: Entry } | null)?.tapebox;
  return entry?.route ? entry : HOME;
}

function sameRoute(a: Route, b: Route): boolean {
  return a.view === b.view && ('id' in a ? a.id : '') === ('id' in b ? b.id : '');
}

/** Going back to a sheet keeps it; going forward to a transient one does not bring it back. */
function reopenable(overlays: Overlay[], open: Overlay[]): Overlay[] {
  return overlays.filter((overlay) => !TRANSIENT.includes(overlay) || open.includes(overlay));
}

/** Goes back to where the view was, waiting a little for it to be long enough. */
function scrollBack(top: number, attempts: number, isWanted: () => boolean): void {
  if (!isWanted()) return;
  window.scrollTo({ top });
  if (attempts > 0 && Math.abs(window.scrollY - top) > 1) {
    window.requestAnimationFrame(() => scrollBack(top, attempts - 1, isWanted));
  }
}

/** Puts each view back where it was, once it is on screen again. */
function useScrollBack(entry: Entry) {
  const topRef = useRef<number | null>(null);
  /** Changes with every move, so an old wait to scroll stops. */
  const moveRef = useRef(0);

  useLayoutEffect(() => {
    const top = topRef.current;
    if (top === null) return;
    topRef.current = null;
    const move = moveRef.current;
    scrollBack(top, SCROLL_ATTEMPTS, () => moveRef.current === move);
  }, [entry]);

  /** To be called before changing the entry, with where to scroll, if anywhere. */
  return useCallback((top: number | null) => {
    moveRef.current += 1;
    topRef.current = top;
  }, []);
}

/**
 * Keeps route and open sheets in `window.history`, so the Android back button
 * and the iOS swipe go one step back instead of leaving the app (and stopping
 * the music). The URL never changes: no server-side fallback is needed.
 */
export function useRouter() {
  const [entry, setEntry] = useState<Entry>(() => {
    // After a reload keep the view, but not the sheets
    const restored = { ...readEntry(window.history.state), overlays: [], isReturn: true };
    window.history.replaceState({ tapebox: restored }, '');
    return restored;
  });
  const entryRef = useRef(entry);
  // history.back() is asynchronous: ignore further steps until it lands
  const leavingRef = useRef(false);
  const leaveTimerRef = useRef<number | undefined>(undefined);
  const scrollTo = useScrollBack(entry);

  useEffect(() => {
    // The app puts each view back where it was itself
    window.history.scrollRestoration = 'manual';
    const onPopState = (e: PopStateEvent) => {
      leavingRef.current = false;
      window.clearTimeout(leaveTimerRef.current);
      const landed = readEntry(e.state);
      const overlays = reopenable(landed.overlays, entryRef.current.overlays);
      const isOtherView = !sameRoute(entryRef.current.route, landed.route);
      scrollTo(isOtherView ? (landed.scroll ?? 0) : null);
      entryRef.current = { ...landed, overlays, isReturn: true };
      if (overlays.length < landed.overlays.length) {
        window.history.replaceState({ tapebox: entryRef.current }, '');
      }
      setEntry(entryRef.current);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.clearTimeout(leaveTimerRef.current);
      window.removeEventListener('popstate', onPopState);
    };
  }, [scrollTo]);

  const write = useCallback(
    (next: Entry, replace: boolean) => {
      if (!replace) {
        // Remembered in the entry being left, to come back to the same place
        const scroll = window.scrollY;
        window.history.replaceState({ tapebox: { ...entryRef.current, scroll } }, '');
      }
      scrollTo(null);
      entryRef.current = next;
      window.history[replace ? 'replaceState' : 'pushState']({ tapebox: next }, '');
      setEntry(next);
    },
    [scrollTo],
  );

  const leave = useCallback(
    (steps: number) => {
      if (steps === 0 || leavingRef.current) return;
      leavingRef.current = true;
      leaveTimerRef.current = window.setTimeout(() => {
        // The history was cut short: do by hand what going back would have done
        leavingRef.current = false;
        const { current } = entryRef;
        const overlays = current.overlays.slice(0, -steps);
        write(current.overlays.length > 0 ? { ...current, overlays, depth: 0 } : HOME, true);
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
      const { overlays, depth } = entryRef.current;
      if (leavingRef.current || overlays.includes(overlay)) return;
      const next = { ...entryRef.current, overlays: [...overlays, overlay], depth: depth + 1 };
      // A menu is replaced by the sheet it opens
      if (overlays.at(-1) !== 'menu') write(next, false);
      else write({ ...next, overlays: [...overlays.slice(0, -1), overlay], depth }, true);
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

  /** Closes that many sheets from the top. */
  const closeOverlays = useCallback(
    (count: number) => leave(Math.min(count, entryRef.current.overlays.length)),
    [leave],
  );

  const closeAllOverlays = useCallback(() => leave(entryRef.current.overlays.length), [leave]);

  return useMemo(
    () => ({
      route: entry.route,
      overlays: entry.overlays,
      /** Whether the view was opened before, instead of just now by asking for it. */
      isReturn: entry.isReturn ?? false,
      navigate,
      goBack,
      openOverlay,
      closeOverlay,
      closeOverlays,
      closeAllOverlays,
    }),
    [entry, navigate, goBack, openOverlay, closeOverlay, closeOverlays, closeAllOverlays],
  );
}
