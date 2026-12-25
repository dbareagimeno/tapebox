import type { Album, Artist, Playlist, Session, Song } from '../types';

const CLIENT_NAME = 'tapebox';
const API_VERSION = '1.16.1';

interface SubsonicEnvelope<T> {
  'subsonic-response': {
    status: 'ok' | 'failed';
    error?: { code: number; message: string };
  } & T;
}

export class SubsonicError extends Error {
  code?: number;
  constructor(message: string, code?: number) {
    super(message);
    this.name = 'SubsonicError';
    this.code = code;
  }
}

function buildParams(
  session: Session,
  extra: Record<string, string | number | boolean | undefined> = {},
): URLSearchParams {
  const params = new URLSearchParams({
    u: session.username,
    t: session.subsonicToken,
    s: session.subsonicSalt,
    v: API_VERSION,
    c: CLIENT_NAME,
    f: 'json',
  });
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null) {
      params.set(k, String(v));
    }
  }
  return params;
}

function buildUrl(
  session: Session,
  endpoint: string,
  extra: Record<string, string | number | boolean | undefined> = {},
): string {
  const params = buildParams(session, extra);
  return `/rest/${endpoint}.view?${params.toString()}`;
}

async function request<T>(
  session: Session,
  endpoint: string,
  extra: Record<string, string | number | boolean | undefined> = {},
  signal?: AbortSignal,
): Promise<T> {
  const url = buildUrl(session, endpoint, extra);
  const res = await fetch(url, { credentials: 'same-origin', signal });
  if (res.status === 401 || res.status === 403) {
    throw new SubsonicError('Sesión caducada o sin permiso.', 40);
  }
  if (!res.ok) {
    throw new SubsonicError(`Error HTTP ${res.status} en ${endpoint}`);
  }
  const json = (await res.json()) as SubsonicEnvelope<T>;
  const body = json['subsonic-response'];
  if (!body || body.status !== 'ok') {
    throw new SubsonicError(
      body?.error?.message || `Error de API en ${endpoint}`,
      body?.error?.code,
    );
  }
  return body;
}

export function coverArtUrl(
  session: Session,
  coverArtId?: string,
  size = 500,
): string | undefined {
  if (!coverArtId) return undefined;
  return buildUrl(session, 'getCoverArt', { id: coverArtId, size });
}

export function streamUrl(session: Session, songId: string): string {
  // Stream original file without transcoding.
  return buildUrl(session, 'stream', { id: songId });
}

export async function ping(session: Session): Promise<boolean> {
  try {
    await request(session, 'ping');
    return true;
  } catch (err) {
    if (err instanceof SubsonicError && err.code === 40) return false;
    throw err;
  }
}

export async function getAlbumList(
  session: Session,
  type: 'newest' | 'recent' | 'frequent' | 'random' | 'alphabeticalByName' | 'starred',
  size = 40,
  offset = 0,
): Promise<Album[]> {
  const res = await request<{ albumList2?: { album?: Album[] } }>(
    session,
    'getAlbumList2',
    { type, size, offset },
  );
  return res.albumList2?.album ?? [];
}

export async function getAlbum(session: Session, id: string): Promise<Album> {
  const res = await request<{ album: Album }>(session, 'getAlbum', { id });
  return res.album;
}

export async function getArtists(session: Session): Promise<Artist[]> {
  const res = await request<{
    artists?: { index?: Array<{ name: string; artist?: Artist[] }> };
  }>(session, 'getArtists');
  const out: Artist[] = [];
  for (const idx of res.artists?.index ?? []) {
    if (idx.artist) out.push(...idx.artist);
  }
  return out;
}

export async function getArtist(session: Session, id: string): Promise<Artist> {
  const res = await request<{ artist: Artist }>(session, 'getArtist', { id });
  return res.artist;
}

export interface SearchResult {
  artists: Artist[];
  albums: Album[];
  songs: Song[];
}

export async function search(
  session: Session,
  query: string,
  signal?: AbortSignal,
): Promise<SearchResult> {
  const res = await request<{
    searchResult3?: {
      artist?: Artist[];
      album?: Album[];
      song?: Song[];
    };
  }>(
    session,
    'search3',
    { query, artistCount: 15, albumCount: 20, songCount: 30 },
    signal,
  );
  return {
    artists: res.searchResult3?.artist ?? [],
    albums: res.searchResult3?.album ?? [],
    songs: res.searchResult3?.song ?? [],
  };
}

export interface StarredData {
  artists: Artist[];
  albums: Album[];
  songs: Song[];
}

export async function getStarred(session: Session): Promise<StarredData> {
  const res = await request<{
    starred2?: { artist?: Artist[]; album?: Album[]; song?: Song[] };
  }>(session, 'getStarred2');
  return {
    artists: res.starred2?.artist ?? [],
    albums: res.starred2?.album ?? [],
    songs: res.starred2?.song ?? [],
  };
}

export async function setStarred(
  session: Session,
  target: { id?: string; albumId?: string; artistId?: string },
  starred: boolean,
): Promise<void> {
  await request(session, starred ? 'star' : 'unstar', target);
}

export async function getPlaylists(session: Session): Promise<Playlist[]> {
  const res = await request<{ playlists?: { playlist?: Playlist[] } }>(
    session,
    'getPlaylists',
  );
  return res.playlists?.playlist ?? [];
}

export async function getPlaylist(session: Session, id: string): Promise<Playlist> {
  const res = await request<{ playlist: Playlist }>(session, 'getPlaylist', { id });
  return res.playlist;
}

export async function createPlaylist(
  session: Session,
  name: string,
  songIds: string[] = [],
): Promise<Playlist> {
  const params = buildParams(session, { name });
  for (const id of songIds) params.append('songId', id);
  const res = await fetch(`/rest/createPlaylist.view?${params.toString()}`, {
    credentials: 'same-origin',
  });
  if (!res.ok) throw new SubsonicError(`Error HTTP ${res.status} al crear playlist`);
  const json = (await res.json()) as SubsonicEnvelope<{ playlist: Playlist }>;
  const body = json['subsonic-response'];
  if (!body || body.status !== 'ok') {
    throw new SubsonicError(body?.error?.message || 'No se pudo crear la playlist');
  }
  return body.playlist;
}

export async function addSongToPlaylist(
  session: Session,
  playlistId: string,
  songId: string,
): Promise<void> {
  await request(session, 'updatePlaylist', {
    playlistId,
    songIdToAdd: songId,
  });
}

export async function removeSongFromPlaylist(
  session: Session,
  playlistId: string,
  songIndex: number,
): Promise<void> {
  await request(session, 'updatePlaylist', {
    playlistId,
    songIndexToRemove: songIndex,
  });
}

export async function deletePlaylist(
  session: Session,
  playlistId: string,
): Promise<void> {
  await request(session, 'deletePlaylist', { id: playlistId });
}

export async function scrobble(
  session: Session,
  songId: string,
  submission: boolean,
): Promise<void> {
  try {
    await request(session, 'scrobble', { id: songId, submission });
  } catch {
    // Best-effort scrobble, never interrupt playback
  }
}
