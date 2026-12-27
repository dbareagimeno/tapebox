import type { Playlist, Session } from '../domain/types';
import { mutate, query } from './client';

export async function getPlaylists(session: Session): Promise<Playlist[]> {
  const res = await query<{ playlists?: { playlist?: Playlist[] } }>(session, 'getPlaylists');
  return res.playlists?.playlist ?? [];
}

export async function getPlaylist(session: Session, id: string): Promise<Playlist> {
  return (await query<{ playlist: Playlist }>(session, 'getPlaylist', { id })).playlist;
}

export async function createPlaylist(
  session: Session,
  name: string,
  songIds: string[] = [],
): Promise<Playlist> {
  const res = await mutate<{ playlist: Playlist }>(session, 'createPlaylist', {
    name,
    songId: songIds,
  });
  return res.playlist;
}

export async function addSongs(
  session: Session,
  playlistId: string,
  songIds: string[],
): Promise<void> {
  await mutate(session, 'updatePlaylist', { playlistId, songIdToAdd: songIds });
}

/** Removes the songs at those positions, all at once. */
export async function removeSongsAt(
  session: Session,
  playlistId: string,
  indexes: number[],
): Promise<void> {
  await mutate(session, 'updatePlaylist', { playlistId, songIndexToRemove: indexes });
}

export interface PlaylistDetails {
  name: string;
  comment: string;
  public: boolean;
}

export async function updateDetails(
  session: Session,
  playlistId: string,
  details: PlaylistDetails,
): Promise<void> {
  await mutate(session, 'updatePlaylist', { playlistId, ...details });
}

/** Replaces all the songs, keeping name, comment and visibility. */
export async function replaceSongs(
  session: Session,
  playlist: Playlist,
  songIds: string[],
): Promise<void> {
  if (songIds.length > 0) {
    await mutate(session, 'createPlaylist', { playlistId: playlist.id, songId: songIds });
    return;
  }
  // The server silently ignores an empty replacement, so remove them one by one
  const indexes = (playlist.entry ?? []).map((_, i) => i);
  if (indexes.length === 0) return;
  await mutate(session, 'updatePlaylist', {
    playlistId: playlist.id,
    songIndexToRemove: indexes,
  });
}

export async function deletePlaylist(session: Session, id: string): Promise<void> {
  await mutate(session, 'deletePlaylist', { id });
}
