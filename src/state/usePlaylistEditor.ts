import { useState } from 'react';
import { getPlaylist, replaceSongs, updateDetails, type PlaylistDetails } from '../api/playlists';
import { moveItem } from '../domain/array';
import { sameSongs } from '../domain/playlists';
import type { Playlist, Session, Song } from '../domain/types';
import { useAuth } from './AuthContext';
import { invalidate } from './useLoad';

interface Draft extends PlaylistDetails {
  songs: Song[];
}

const draftOf = (playlist: Playlist): Draft => ({
  name: playlist.name,
  comment: playlist.comment ?? '',
  public: playlist.public ?? false,
  songs: playlist.entry ?? [],
});

const sameDetails = (a: PlaylistDetails, b: PlaylistDetails) =>
  a.name === b.name && a.comment === b.comment && a.public === b.public;

async function saveChanges(session: Session, playlist: Playlist, draft: Draft): Promise<void> {
  const original = draftOf(playlist);
  // Details first: if the songs fail, saving again still works
  if (!sameDetails(original, draft)) {
    const { name, comment, public: isPublic } = draft;
    await updateDetails(session, playlist.id, { name, comment, public: isPublic });
  }
  if (!sameSongs(original.songs, draft.songs)) {
    // Saving replaces the whole list: do not undo what someone else added meanwhile
    const latest = await getPlaylist(session, playlist.id);
    if (!sameSongs(original.songs, latest.entry ?? [])) {
      throw new Error('La playlist ha cambiado en otro dispositivo. Ciérrala y vuelve a editarla.');
    }
    await replaceSongs(
      session,
      playlist,
      draft.songs.map((song) => song.id),
    );
  }
}

/** Changes to a playlist, which are only sent to the server when saving. */
export function usePlaylistEditor(playlist: Playlist) {
  const { session } = useAuth();
  const [draft, setDraft] = useState(() => draftOf(playlist));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const original = draftOf(playlist);
  const isDirty = !sameDetails(original, draft) || !sameSongs(original.songs, draft.songs);

  const update = (patch: Partial<Draft>) => setDraft((previous) => ({ ...previous, ...patch }));

  const save = async (): Promise<boolean> => {
    if (!session || isSaving) return false;
    setIsSaving(true);
    setError(null);
    try {
      await saveChanges(session, playlist, { ...draft, name: draft.name.trim() });
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la playlist.');
      return false;
    } finally {
      setIsSaving(false);
      invalidate('playlist', 'home');
    }
  };

  return {
    draft,
    isDirty,
    isSaving,
    error,
    update,
    move: (from: number, to: number) => update({ songs: moveItem(draft.songs, from, to) }),
    remove: (index: number) => update({ songs: draft.songs.filter((_, i) => i !== index) }),
    save,
  };
}
