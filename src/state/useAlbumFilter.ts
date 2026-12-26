import { useCallback, useState } from 'react';
import { DEFAULT_ALBUM_FILTER, type AlbumFilter } from '../domain/library';
import { readStored, writeStored } from '../platform/storage';

const STORAGE_KEY = 'tapebox.album-filter';

/** Order and filters of the albums, remembered on this device. */
export function useAlbumFilter() {
  const [filter, setFilter] = useState<AlbumFilter>(() => ({
    ...DEFAULT_ALBUM_FILTER,
    ...(readStored(STORAGE_KEY) as Partial<AlbumFilter> | null),
  }));
  const change = useCallback((patch: Partial<AlbumFilter>) => {
    setFilter((previous) => {
      const next = { ...previous, ...patch };
      writeStored(STORAGE_KEY, next);
      return next;
    });
  }, []);
  return [filter, change] as const;
}
