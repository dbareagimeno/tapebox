import type { Album } from './types';

const yearOf = (album: Album) => album.year || 9999;

/** Oldest first, as in a discography; albums without a year go last. */
export function byReleaseYear(albums: Album[]): Album[] {
  return [...albums].sort((a, b) => yearOf(a) - yearOf(b));
}
