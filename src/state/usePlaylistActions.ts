import { useRef } from 'react';
import { deletePlaylist, getPlaylist, removeSongAt } from '../api/playlists';
import { locateSong } from '../domain/playlists';
import type { Playlist } from '../domain/types';
import { useAuth } from './AuthContext';
import { useNavigation } from './NavigationContext';
import { useNotify } from './NoticeContext';
import { invalidate } from './useLoad';

export function usePlaylistActions(playlist: Playlist | undefined) {
  const { session } = useAuth();
  const { goBack } = useNavigation();
  const notify = useNotify();
  const queueRef = useRef(Promise.resolve());

  /**
   * The server only removes by position, and the list on screen may be old. So
   * the position is looked up right before, one removal at a time.
   */
  const remove = (index: number): Promise<void> => {
    if (!session || !playlist) return Promise.resolve();
    const shown = playlist.entry ?? [];
    queueRef.current = queueRef.current.then(async () => {
      try {
        const current = await getPlaylist(session, playlist.id);
        const position = locateSong(shown, index, current.entry ?? []);
        if (position >= 0) await removeSongAt(session, playlist.id, position);
      } catch {
        notify('No se pudo quitar la canción.');
      }
      invalidate('playlist', 'home');
    });
    return queueRef.current;
  };

  const deleteAll = async (): Promise<void> => {
    if (!session || !playlist) return;
    if (!window.confirm(`¿Eliminar la playlist «${playlist.name}»?`)) return;
    try {
      await deletePlaylist(session, playlist.id);
      notify('Playlist eliminada');
      goBack();
    } catch {
      notify('No se pudo eliminar la playlist.');
    }
  };

  return { remove, deleteAll };
}
