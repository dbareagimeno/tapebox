import { useCallback } from 'react';
import { countLabel } from '../domain/format';
import type { Song } from '../domain/types';
import { useNotify } from '../state/NoticeContext';
import { usePlayerEngine } from '../state/PlayerContext';

/** Queue actions that tell the user what happened. */
export function useSongActions() {
  const engine = usePlayerEngine();
  const notify = useNotify();

  const playNext = useCallback(
    (songs: Song[]) => {
      engine.playNext(songs);
      notify(`${countLabel(songs.length, 'canción', 'canciones')} a continuación`);
    },
    [engine, notify],
  );
  const addToQueue = useCallback(
    (songs: Song[]) => {
      engine.addToQueue(songs);
      notify(`${countLabel(songs.length, 'canción', 'canciones')} a la cola`);
    },
    [engine, notify],
  );
  return { playNext, addToQueue };
}
