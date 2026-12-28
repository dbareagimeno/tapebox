import { useSyncExternalStore } from 'react';
import { isDesktop, onDesktopChange } from '../platform/viewport';

/** For what is too expensive to have on the page and hide with `md:`. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(onDesktopChange, isDesktop);
}
