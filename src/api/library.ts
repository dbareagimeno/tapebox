import { byReleaseYear } from '../domain/artists';
import type { Album, Artist, Session, Song } from '../domain/types';
import { mutate, query } from './client';

type AlbumListType = 'newest' | 'recent' | 'frequent' | 'alphabeticalByName';

const ALBUM_PAGE_SIZE = 500; // server-side maximum of getAlbumList2

export async function getAlbumList(
  session: Session,
  type: AlbumListType,
  size: number,
  offset = 0,
): Promise<Album[]> {
  const res = await query<{ albumList2?: { album?: Album[] } }>(session, 'getAlbumList2', {
    type,
    size,
    offset,
  });
  return res.albumList2?.album ?? [];
}

export async function getAllAlbums(session: Session): Promise<Album[]> {
  const all: Album[] = [];
  for (;;) {
    const page = await getAlbumList(session, 'alphabeticalByName', ALBUM_PAGE_SIZE, all.length);
    all.push(...page);
    if (page.length < ALBUM_PAGE_SIZE) return all;
  }
}

export async function getAlbum(session: Session, id: string): Promise<Album> {
  return (await query<{ album: Album }>(session, 'getAlbum', { id })).album;
}

export async function getArtists(session: Session): Promise<Artist[]> {
  const res = await query<{ artists?: { index?: { artist?: Artist[] }[] } }>(session, 'getArtists');
  return (res.artists?.index ?? []).flatMap((index) => index.artist ?? []);
}

export async function getArtist(session: Session, id: string): Promise<Artist> {
  return (await query<{ artist: Artist }>(session, 'getArtist', { id })).artist;
}

/** Every song of the artist's albums, in discography order. */
export async function getArtistSongs(session: Session, id: string): Promise<Song[]> {
  const { album = [] } = await getArtist(session, id);
  const albums = await Promise.all(byReleaseYear(album).map((a) => getAlbum(session, a.id)));
  return albums.flatMap((a) => a.song ?? []);
}

export interface Matches {
  artists: Artist[];
  albums: Album[];
  songs: Song[];
}

interface MatchesResponse {
  artist?: Artist[];
  album?: Album[];
  song?: Song[];
}

const toMatches = (res: MatchesResponse | undefined): Matches => ({
  artists: res?.artist ?? [],
  albums: res?.album ?? [],
  songs: res?.song ?? [],
});

export async function search(
  session: Session,
  text: string,
  signal?: AbortSignal,
): Promise<Matches> {
  const res = await query<{ searchResult3?: MatchesResponse }>(
    session,
    'search3',
    { query: text, artistCount: 15, albumCount: 20, songCount: 30 },
    signal,
  );
  return toMatches(res.searchResult3);
}

export async function getStarred(session: Session): Promise<Matches> {
  const res = await query<{ starred2?: MatchesResponse }>(session, 'getStarred2');
  return toMatches(res.starred2);
}

export type Starrable = 'song' | 'album';

export async function setStarred(
  session: Session,
  kind: Starrable,
  id: string,
  starred: boolean,
): Promise<void> {
  const target = kind === 'album' ? { albumId: id } : { id };
  await mutate(session, starred ? 'star' : 'unstar', target);
}
