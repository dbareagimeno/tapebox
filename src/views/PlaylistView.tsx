import { Pencil, Trash2 } from 'lucide-react';
import { deletePlaylist, getPlaylist, removeSongAt } from '../api/playlists';
import { DetailHeader } from '../components/DetailHeader';
import { DetailStatus } from '../components/LoadStatus';
import { SongList } from '../components/SongList';
import { formatTotalDuration, songsLabel } from '../domain/format';
import { canEdit } from '../domain/playlists';
import type { Playlist } from '../domain/types';
import { useAuth } from '../state/AuthContext';
import { useNavigation } from '../state/NavigationContext';
import { useNotify } from '../state/NoticeContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { invalidate, useLoad } from '../state/useLoad';

function usePlaylistActions(playlist: Playlist | undefined) {
  const { session } = useAuth();
  const { goBack } = useNavigation();
  const notify = useNotify();

  const remove = async (index: number) => {
    if (!session || !playlist) return;
    try {
      await removeSongAt(session, playlist.id, index);
    } catch {
      notify('No se pudo quitar la canción.');
    }
    invalidate('playlist', 'home');
  };

  const deleteAll = async () => {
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

function describe(playlist: Playlist, username: string): string {
  const isOwn = !playlist.owner || playlist.owner === username;
  return [
    songsLabel(playlist.songCount),
    formatTotalDuration(playlist.duration),
    !isOwn && `de ${playlist.owner}`,
    playlist.public && 'compartida',
  ]
    .filter(Boolean)
    .join(' • ');
}

function EditButtons({ playlist, onDelete }: { playlist: Playlist; onDelete: () => void }) {
  const { openEditor } = useNavigation();
  const button = 'rounded-full p-2 text-muted hover:bg-white/10';
  return (
    <>
      <button
        type="button"
        onClick={() => openEditor(playlist)}
        aria-label="Editar playlist"
        className={`${button} hover:text-white`}
      >
        <Pencil className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label="Eliminar playlist"
        className={`${button} hover:text-red-400`}
      >
        <Trash2 className="h-5 w-5" />
      </button>
    </>
  );
}

export function PlaylistView({ id }: { id: string }) {
  const { session } = useAuth();
  const { goBack } = useNavigation();
  const { playQueue } = usePlayerEngine();
  const { data: playlist, failed, reload } = useLoad(`playlist:${id}`, (s) => getPlaylist(s, id));
  const { remove, deleteAll } = usePlaylistActions(playlist);

  if (!playlist) return <DetailStatus failed={failed} onRetry={reload} onBack={goBack} />;

  const songs = playlist.entry ?? [];
  const username = session?.username ?? '';
  const isEditable = canEdit(playlist, username);
  return (
    <div className="mx-auto max-w-4xl pb-8">
      <DetailHeader
        coverArt={playlist.coverArt}
        title={playlist.name}
        songs={songs}
        playLabel="Reproducir playlist"
        actions={
          isEditable && <EditButtons playlist={playlist} onDelete={() => void deleteAll()} />
        }
      >
        {playlist.comment && <p className="mt-1.5 text-sm text-white/80">{playlist.comment}</p>}
        <p className="mt-1.5 text-xs text-muted">{describe(playlist, username)}</p>
      </DetailHeader>

      {failed && (
        <p role="alert" className="px-4 py-2 text-sm text-red-400">
          No se pudo actualizar la playlist.
        </p>
      )}
      <SongList
        songs={songs}
        onPlay={(index) => playQueue(songs, index)}
        {...(isEditable && { onRemove: (index: number) => void remove(index) })}
      />
      {songs.length === 0 && (
        <p className="py-12 text-center text-sm text-muted">
          Esta playlist está vacía. Añade canciones desde el menú «⋮».
        </p>
      )}
    </div>
  );
}
