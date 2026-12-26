import type { RemoteQueue } from '../domain/remoteQueue';
import type { Session, Song } from '../domain/types';
import { mutate, query } from './client';

interface PlayQueueResponse {
  playQueueByIndex?: { entry?: Song[]; currentIndex?: number; position?: number };
}

export async function getRemoteQueue(session: Session): Promise<RemoteQueue | null> {
  const { playQueueByIndex: saved } = await query<PlayQueueResponse>(
    session,
    'getPlayQueueByIndex',
  );
  if (!saved?.entry?.length) return null;
  return {
    songs: saved.entry,
    index: saved.currentIndex ?? 0,
    position: (saved.position ?? 0) / 1000,
  };
}

/** An empty queue erases the saved one. */
export async function saveRemoteQueue(session: Session, queue: RemoteQueue): Promise<void> {
  if (queue.songs.length === 0) {
    await mutate(session, 'savePlayQueueByIndex', {});
    return;
  }
  const params = {
    id: queue.songs.map((song) => song.id),
    currentIndex: queue.index,
    position: Math.round(queue.position * 1000),
  };
  // Browsers reject keepalive requests over 64 KB; this many ids stay well below
  await mutate(session, 'savePlayQueueByIndex', params, { keepalive: queue.songs.length < 1000 });
}
