import { uniqueKeys } from './array';
import type { Playlist, Song } from './types';

export function canEdit(playlist: Playlist, username: string): boolean {
  if (playlist.readonly !== undefined) return !playlist.readonly;
  return !playlist.owner || playlist.owner === username;
}

/** Songs of `candidates` that are not in `existing`, without repeating any. */
export function withoutDuplicates(candidates: Song[], existing: Song[]): Song[] {
  const seen = new Set(existing.map((song) => song.id));
  return candidates.filter((song) => {
    if (seen.has(song.id)) return false;
    seen.add(song.id);
    return true;
  });
}

export function sameSongs(a: Song[], b: Song[]): boolean {
  return a.length === b.length && a.every((song, i) => song.id === b[i]?.id);
}

/** Where the song at `index` of `shown` is in `current`, which may have changed; -1 if gone. */
export function locateSong(shown: Song[], index: number, current: Song[]): number {
  const key = uniqueKeys(shown)[index];
  return key === undefined ? -1 : uniqueKeys(current).indexOf(key);
}
