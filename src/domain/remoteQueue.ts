import type { Song } from './types';

/** Playback saved on the server by any device of the user. */
export interface RemoteQueue {
  songs: Song[];
  index: number;
  /** Seconds */
  position: number;
}

export interface LocalPlayback {
  songs: Song[];
  index: number;
}

/**
 * `same`: the server has what this device shows, perhaps further ahead.
 * `other`: another device left something else worth offering.
 */
export function compareQueues(
  local: LocalPlayback,
  remote: RemoteQueue | null,
): 'none' | 'same' | 'other' {
  if (!remote?.songs[remote.index]) return 'none';
  const isSame =
    local.index === remote.index &&
    local.songs.length === remote.songs.length &&
    local.songs.every((song, i) => song.id === remote.songs[i]?.id);
  return isSame ? 'same' : 'other';
}

/** A song left almost at the end starts over. */
const NEAR_END_S = 10;

export function resumePoint(remote: RemoteQueue): number {
  const duration = remote.songs[remote.index]?.duration ?? 0;
  return remote.position > duration - NEAR_END_S ? 0 : remote.position;
}
