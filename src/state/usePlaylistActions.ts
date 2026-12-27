import { useRef } from 'react';
import { deletePlaylist, getPlaylist, removeSongsAt } from '../api/playlists';
import { countLabel } from '../domain/format';
import { locateSong } from '../domain/playlists';
import type { Playlist } from '../domain/types';
import { useAuth } from './AuthContext';
import { useNavigation } from './NavigationContext';
import { useNotify } from './NoticeContext';
import { invalidate } from './useLoad';

export function usePlaylistActions(playlist: Playlist | undefined) {
  const { session } = useAuth();
  const { goBack, openConfirm } = useNavigation();
  const notify = useNotify();
  const queueRef = useRef(Promise.resolve());

  /**
   * The server only removes by position, and the list on screen may be old. So
   * the positions are looked up right before, one removal at a time.
   */
  const removeMany = (indexes: number[]): Promise<void> => {
    if (!session || !playlist || indexes.length === 0) return Promise.resolve();
    const shown = playlist.entry ?? [];
    queueRef.current = queueRef.current.then(async () => {
      try {
        const current = (await getPlaylist(session, playlist.id)).entry ?? [];
        const positions = indexes
          .map((index) => locateSong(shown, index, current))
          .filter((position) => position >= 0);
        if (positions.length > 0) await removeSongsAt(session, playlist.id, positions);
        if (indexes.length > 1) {
          notify(countLabel(positions.length, 'canción quitada', 'canciones quitadas'));
        }
      } catch {
        notify(indexes.length > 1 ? 'No se pudieron quitar.' : 'No se pudo quitar la canción.');
      }
      invalidate('playlist', 'home');
    });
    return queueRef.current;
  };

  const remove = (index: number): Promise<void> => removeMany([index]);

  const deleteNow = async (target: Playlist): Promise<void> => {
    if (!session) return;
    try {
      await deletePlaylist(session, target.id);
      // Not the open one, which is about to go away
      invalidate('playlists', 'home');
      notify('Playlist eliminada');
      goBack();
    } catch {
      notify('No se pudo eliminar la playlist.');
    }
  };

  const deleteAll = (): void => {
    if (!playlist) return;
    openConfirm({
      title: '¿Eliminar la playlist?',
      message: `«${playlist.name}» desaparecerá para todos. No se puede deshacer.`,
      confirmLabel: 'Eliminar',
      onConfirm: () => void deleteNow(playlist),
    });
  };

  return { remove, removeMany, deleteAll };
}
