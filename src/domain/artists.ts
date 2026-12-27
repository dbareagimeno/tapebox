import { matchesText, normalizeText } from './text';
import type { Album, Artist } from './types';

const yearOf = (album: Album) => album.year || 9999;

/** Oldest first, as in a discography; albums without a year go last. */
export function byReleaseYear(albums: Album[]): Album[] {
  return [...albums].sort((a, b) => yearOf(a) - yearOf(b));
}

export type ArtistSort = 'name' | 'albums';

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/** Those whose name contains the text, by name or with the most albums first. */
export function filterArtists(artists: Artist[], text: string, sort: ArtistSort): Artist[] {
  return artists
    .filter((artist) => matchesText(text, artist.name))
    .sort((a, b) => {
      const byName = collator.compare(a.name, b.name);
      return sort === 'albums' ? (b.albumCount ?? 0) - (a.albumCount ?? 0) || byName : byName;
    });
}

/** "A" to "Z", ignoring accents; "#" for names that start otherwise. */
export function indexLetter(name: string): string {
  const first = normalizeText(name).charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

export interface LetterGroup {
  letter: string;
  artists: Artist[];
}

/** Artists by initial, keeping their order. "#" gathers what goes before "A" and after "Z". */
export function groupByLetter(artists: Artist[]): LetterGroup[] {
  const groups = new Map<string, Artist[]>();
  for (const artist of artists) {
    const letter = indexLetter(artist.name);
    const group = groups.get(letter);
    if (group) group.push(artist);
    else groups.set(letter, [artist]);
  }
  return [...groups].map(([letter, members]) => ({ letter, artists: members }));
}
