import { shuffleArray } from '../domain/array';
import { byReleaseYear } from '../domain/artists';
import type { Album, Artist, Session, Song } from '../domain/types';
import { mutate, query } from './client';

type AlbumListType = 'newest' | 'recent' | 'frequent' | 'alphabeticalByName' | 'random';

const ALBUM_PAGE_SIZE = 500; // server-side maximum of getAlbumList2
/** Albums asked for at the same time, so an artist with many does not flood the server. */
const ALBUMS_AT_ONCE = 4;
const RADIO_SIZE = 50;
/** Albums that are enough for a radio with the artist's own songs. */
const RADIO_ALBUMS = 8;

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

/** Like Promise.all over `map`, but with at most `limit` of them at a time. */
async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  map: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  // Shared by every worker, so each item is taken once
  const pending = items.entries();
  const worker = async () => {
    for (const [index, item] of pending) results[index] = await map(item);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function songsOf(session: Session, albums: Album[]): Promise<Song[]> {
  const loaded = await mapLimited(albums, ALBUMS_AT_ONCE, ({ id }) => getAlbum(session, id));
  return loaded.flatMap((album) => album.song ?? []);
}

/** Every song of the artist's albums, in discography order. */
export async function getArtistSongs(session: Session, id: string): Promise<Song[]> {
  const { album = [] } = await getArtist(session, id);
  return songsOf(session, byReleaseYear(album));
}

export async function getRandomSongs(session: Session, size = RADIO_SIZE): Promise<Song[]> {
  const res = await query<{ randomSongs?: { song?: Song[] } }>(session, 'getRandomSongs', { size });
  return res.randomSongs?.song ?? [];
}

/**
 * Songs like a song or an artist. The server needs an outside source, such as
 * Last.fm: without it, or if it fails, there are none.
 */
async function getSimilarSongs(session: Session, id: string): Promise<Song[]> {
  try {
    const res = await query<{ similarSongs2?: { song?: Song[] } }>(session, 'getSimilarSongs2', {
      id,
      count: RADIO_SIZE,
    });
    return res.similarSongs2?.song ?? [];
  } catch {
    return [];
  }
}

export async function getTopSongs(session: Session, artist: string, count = 10): Promise<Song[]> {
  const res = await query<{ topSongs?: { song?: Song[] } }>(session, 'getTopSongs', {
    artist,
    count,
  });
  return res.topSongs?.song ?? [];
}

export interface ArtistInfo {
  similarArtists: Artist[];
}

export async function getArtistInfo(session: Session, id: string, count = 12): Promise<ArtistInfo> {
  const res = await query<{ artistInfo2?: { similarArtist?: Artist[] } }>(
    session,
    'getArtistInfo2',
    { id, count },
  );
  // Those that are not in the collection come without an id
  return { similarArtists: (res.artistInfo2?.similarArtist ?? []).filter((artist) => artist.id) };
}

/** The song followed by others like it; a random mix when the server knows none. */
export async function getSongRadio(session: Session, song: Song): Promise<Song[]> {
  const similar = await getSimilarSongs(session, song.id);
  const others = similar.length > 0 ? similar : await getRandomSongs(session);
  return [song, ...others.filter(({ id }) => id !== song.id)];
}

/** Songs like the artist's; their own, shuffled, when the server knows none. */
export async function getArtistRadio(session: Session, id: string): Promise<Song[]> {
  const similar = await getSimilarSongs(session, id);
  if (similar.length > 0) return similar;
  const { album = [] } = await getArtist(session, id);
  const songs = await songsOf(session, shuffleArray(album).slice(0, RADIO_ALBUMS));
  return shuffleArray(songs).slice(0, RADIO_SIZE);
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

export type Starrable = 'song' | 'album' | 'artist';

const STAR_PARAM: Record<Starrable, string> = { song: 'id', album: 'albumId', artist: 'artistId' };

export async function setStarred(
  session: Session,
  kind: Starrable,
  id: string,
  starred: boolean,
): Promise<void> {
  await mutate(session, starred ? 'star' : 'unstar', { [STAR_PARAM[kind]]: id });
}
