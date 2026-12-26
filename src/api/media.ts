import type { StreamQuality } from '../domain/quality';
import type { Session } from '../domain/types';
import { buildUrl, mutate } from './client';

/**
 * MP3 because it is the only transcoded format that every browser plays and
 * for which Safari reports the exact duration.
 */
const SAVER_FORMAT = { format: 'mp3', maxBitRate: 160 };

export function coverArtUrl(session: Session, coverArtId: string, size: number): string {
  return buildUrl(session, 'getCoverArt', { id: coverArtId, size });
}

export function streamUrl(session: Session, songId: string, quality: StreamQuality): string {
  return buildUrl(session, 'stream', {
    id: songId,
    ...(quality === 'saver' ? SAVER_FORMAT : { format: 'raw' }),
  });
}

/**
 * Makes the server transcode a song ahead of time, without downloading it.
 * Only a finished transcode has a known length and accepts seeking.
 */
export async function prepareStream(session: Session, songId: string): Promise<void> {
  try {
    await fetch(streamUrl(session, songId, 'saver'), {
      method: 'HEAD',
      credentials: 'same-origin',
    });
  } catch {
    // Only an optimization: the song is transcoded when it plays
  }
}

export async function scrobble(
  session: Session,
  songId: string,
  submission: boolean,
): Promise<void> {
  try {
    await mutate(session, 'scrobble', { id: songId, submission });
  } catch {
    // Best effort, never interrupts playback
  }
}
