import { matchesText } from './text';
import type { Album, Song } from './types';

export type AlbumSort = 'name' | 'artist' | 'year' | 'added';

export interface AlbumFilter {
  sort: AlbumSort;
  descending: boolean;
  genre: string | null;
  /** First year of the decade, such as 1990. */
  decade: number | null;
}

export const DEFAULT_ALBUM_FILTER: AlbumFilter = {
  sort: 'name',
  descending: false,
  genre: null,
  decade: null,
};

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

function genresOf(album: Album): string[] {
  const names = (album.genres ?? []).map((genre) => genre.name);
  if (names.length > 0) return names;
  return album.genre ? [album.genre] : [];
}

function decadeOf(album: Album): number | null {
  return album.year ? Math.floor(album.year / 10) * 10 : null;
}

export function availableGenres(albums: Album[]): string[] {
  return [...new Set(albums.flatMap(genresOf))].sort(collator.compare);
}

export function availableDecades(albums: Album[]): number[] {
  const decades = albums.map(decadeOf).filter((decade) => decade !== null);
  return [...new Set(decades)].sort((a, b) => b - a);
}

function compareValues(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
}

function sortValue(album: Album, sort: AlbumSort): string | number | undefined {
  switch (sort) {
    case 'name':
      return album.name;
    case 'artist':
      return album.artist;
    case 'year':
      return album.year === 0 ? undefined : album.year;
    case 'added':
      return album.created;
  }
}

/** Albums without the sorted value go last in both directions; ties are sorted by name. */
export function filterAlbums(albums: Album[], filter: AlbumFilter): Album[] {
  const direction = filter.descending ? -1 : 1;
  return albums
    .filter((album) => filter.genre === null || genresOf(album).includes(filter.genre))
    .filter((album) => filter.decade === null || decadeOf(album) === filter.decade)
    .sort((a, b) => {
      const [x, y] = [sortValue(a, filter.sort), sortValue(b, filter.sort)];
      const byName = collator.compare(a.name, b.name);
      if (x === undefined || y === undefined) {
        return Number(x === undefined) - Number(y === undefined) || byName;
      }
      return direction * compareValues(x, y) || byName;
    });
}

/** Albums whose name or artist contains the text. */
export function searchAlbums(albums: Album[], text: string): Album[] {
  return albums.filter((album) => matchesText(text, album.name, album.artist));
}

export const hasFilters = (filter: AlbumFilter): boolean =>
  filter.genre !== null || filter.decade !== null;

/** The disc that starts at each position; empty if there is only one. */
export function discStarts(songs: Song[]): Map<number, number> {
  const starts = new Map<number, number>();
  const discs = songs.map((song) => song.discNumber ?? 1);
  if (new Set(discs).size < 2) return starts;
  discs.forEach((disc, index) => {
    if (disc !== discs[index - 1]) starts.set(index, disc);
  });
  return starts;
}

/** Discards saved values that no longer exist, so the list never looks empty for no reason. */
export function sanitizeFilter(filter: AlbumFilter, albums: Album[]): AlbumFilter {
  return {
    ...filter,
    genre: filter.genre && availableGenres(albums).includes(filter.genre) ? filter.genre : null,
    decade:
      filter.decade !== null && availableDecades(albums).includes(filter.decade)
        ? filter.decade
        : null,
  };
}
