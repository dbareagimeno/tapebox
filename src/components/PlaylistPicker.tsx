import { useState } from 'react';
import { addSongs, createPlaylist, getPlaylist, getPlaylists } from '../api/playlists';
import { countLabel, songsLabel } from '../domain/format';
import { canEdit, withoutDuplicates } from '../domain/playlists';
import type { Playlist, Song } from '../domain/types';
import { useAuth } from '../state/AuthContext';
import { useNavigation } from '../state/NavigationContext';
import { useNotify } from '../state/NoticeContext';
import { invalidate, useLoad } from '../state/useLoad';
import { LoadStatus } from './LoadStatus';
import { NameForm } from './NameForm';
import { Sheet } from './Sheet';

/** Some of the songs were already in the playlist: the user decides. */
interface Conflict {
  playlist: Playlist;
  fresh: Song[];
}

function conflictMessage(name: string, total: number, repeated: number): string {
  if (total === 1) return `La canción ya está en «${name}».`;
  const verb = repeated === 1 ? 'ya está' : 'ya están';
  return `${repeated} de ${total} canciones ${verb} en «${name}».`;
}

function ConflictPrompt({
  conflict: { playlist, fresh },
  total,
  onAdd,
}: {
  conflict: Conflict;
  total: number;
  onAdd: (songs: 'fresh' | 'all') => void;
}) {
  const button = 'w-full rounded-full px-4 py-3 text-sm font-bold';
  return (
    <div className="space-y-3 px-2 py-3">
      <p className="text-[15px]">{conflictMessage(playlist.name, total, total - fresh.length)}</p>
      {fresh.length > 0 && (
        <button
          type="button"
          onClick={() => onAdd('fresh')}
          className={`${button} bg-accent text-bg`}
        >
          {fresh.length === 1 ? 'Añadir solo la nueva' : `Añadir solo las ${fresh.length} nuevas`}
        </button>
      )}
      <button type="button" onClick={() => onAdd('all')} className={`${button} bg-white/10`}>
        {total === 1 ? 'Añadir otra vez' : 'Añadir todas'}
      </button>
    </div>
  );
}

const idsOf = (songs: Song[]) => songs.map((song) => song.id);

function usePicker(songs: Song[]) {
  const { session } = useAuth();
  const { closeOverlay } = useNavigation();
  const notify = useNotify();
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  /** Runs one request at a time: a double tap must not add the songs twice. */
  const run = async (action: () => Promise<void>) => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await action();
    } catch {
      notify('No se pudo guardar en la playlist.');
    } finally {
      setIsBusy(false);
    }
  };

  const finish = (added: number, name: string) => {
    invalidate('playlist', 'home');
    notify(`${countLabel(added, 'canción añadida', 'canciones añadidas')} a «${name}»`);
    closeOverlay('picker');
  };

  const add = (playlist: Playlist, chosen: Song[]) =>
    run(async () => {
      if (!session) return;
      await addSongs(session, playlist.id, idsOf(chosen));
      finish(chosen.length, playlist.name);
    });

  const pick = (playlist: Playlist) =>
    run(async () => {
      if (!session) return;
      const { entry = [] } = await getPlaylist(session, playlist.id);
      const fresh = withoutDuplicates(songs, entry);
      if (fresh.length < songs.length) {
        setConflict({ playlist, fresh });
        return;
      }
      await addSongs(session, playlist.id, idsOf(songs));
      finish(songs.length, playlist.name);
    });

  const create = (name: string) =>
    run(async () => {
      if (!session) return;
      await createPlaylist(session, name, idsOf(songs));
      finish(songs.length, name);
    });

  return { conflict, isBusy, add, pick, create };
}

/** Adds songs to an existing playlist or to a new one. */
export function PlaylistPicker({ songs }: { songs: Song[] }) {
  const { session } = useAuth();
  const { closeOverlay } = useNavigation();
  const { data, failed, reload } = useLoad('playlists', getPlaylists);
  const { conflict, isBusy, add, pick, create } = usePicker(songs);
  const playlists = data?.filter((playlist) => canEdit(playlist, session?.username ?? ''));

  return (
    <Sheet
      title={`Añadir ${countLabel(songs.length, 'canción', 'canciones')} a…`}
      onClose={() => closeOverlay('picker')}
    >
      {conflict ? (
        <ConflictPrompt
          conflict={conflict}
          total={songs.length}
          onAdd={(choice) =>
            void add(conflict.playlist, choice === 'fresh' ? conflict.fresh : songs)
          }
        />
      ) : (
        <>
          <NameForm placeholder="Nueva playlist" onSubmit={create} />
          {!playlists && <LoadStatus failed={failed} onRetry={reload} />}
          {playlists?.length === 0 && (
            <p className="py-6 text-center text-sm text-muted">Aún no tienes playlists.</p>
          )}
          <div className="mt-2">
            {playlists?.map((playlist) => (
              <button
                key={playlist.id}
                type="button"
                disabled={isBusy}
                onClick={() => void pick(playlist)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-3 text-left hover:bg-white/10"
              >
                <span className="truncate text-[15px]">{playlist.name}</span>
                <span className="ml-2 shrink-0 text-xs text-muted">
                  {songsLabel(playlist.songCount)}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}
