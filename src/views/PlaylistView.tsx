import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Play, Shuffle, Trash2 } from 'lucide-react';
import {
  deletePlaylist,
  getPlaylist,
  removeSongFromPlaylist,
} from '../api/subsonic';
import { CoverArt } from '../components/CoverArt';
import { SongRow } from '../components/SongRow';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import type { Playlist, Song } from '../types';
import { formatTotalDuration } from '../utils/format';

interface PlaylistViewProps {
  id: string;
  onBack: () => void;
  onOpenSongMenu: (song: Song, onRemove?: () => void) => void;
}

export function PlaylistView({ id, onBack, onOpenSongMenu }: PlaylistViewProps) {
  const { session } = useAuth();
  const { playQueue } = usePlayer();
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!session) return;
    setLoading(true);
    getPlaylist(session, id)
      .then(setPlaylist)
      .finally(() => setLoading(false));
  }, [session, id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRemove = async (idx: number) => {
    if (!session) return;
    await removeSongFromPlaylist(session, id, idx);
    load();
  };

  const handleDelete = async () => {
    if (!session || !playlist) return;
    if (!window.confirm(`¿Eliminar la playlist «${playlist.name}»?`)) return;
    await deletePlaylist(session, id);
    onBack();
  };

  if (loading) {
    return (
      <div className="px-4 pt-4">
        <button type="button" onClick={onBack} aria-label="Volver" className="p-2 -ml-2">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="h-52 rounded-xl bg-white/5 animate-pulse mt-4" />
      </div>
    );
  }

  if (!playlist) {
    return <p className="px-4 pt-6 text-center text-[#a7a7a7]">Playlist no encontrada.</p>;
  }

  const songs = playlist.entry ?? [];

  return (
    <div className="pb-8 max-w-4xl mx-auto">
      <div className="bg-gradient-to-b from-[#2b302d] via-[#171918] to-[#0a0a0a] px-4 pt-3 pb-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="p-2 -ml-2 rounded-full text-white/90 hover:bg-white/10"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            aria-label="Eliminar playlist"
            className="p-2 rounded-full text-[#a7a7a7] hover:text-red-400 hover:bg-white/10"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-5 mt-2">
          <CoverArt
            id={playlist.coverArt}
            alt={playlist.name}
            size={500}
            rounded="rounded-lg"
            className="w-48 h-48 mx-auto sm:mx-0 shadow-2xl shadow-black/60 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {playlist.name}
            </h1>
            <p className="text-xs text-[#a7a7a7] mt-1.5">
              {playlist.songCount} {playlist.songCount === 1 ? 'pista' : 'pistas'} •{' '}
              {formatTotalDuration(playlist.duration)}
            </p>
          </div>
        </div>

        {songs.length > 0 && (
          <div className="flex items-center justify-end gap-3 mt-5">
            <button
              type="button"
              onClick={() => playQueue(songs, 0, true)}
              aria-label="Aleatorio"
              className="p-3 rounded-full bg-white/10 text-[#1ed760]"
            >
              <Shuffle className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => playQueue(songs, 0, false)}
              aria-label="Reproducir playlist"
              className="w-14 h-14 rounded-full bg-[#1ed760] text-[#0a0a0a] flex items-center justify-center shadow-lg"
            >
              <Play className="w-6 h-6 fill-current ml-0.5" />
            </button>
          </div>
        )}
      </div>

      <div className="mt-1">
        {songs.map((song, idx) => (
          <SongRow
            key={`${song.id}-${idx}`}
            song={song}
            index={idx}
            onPlay={() => playQueue(songs, idx, false)}
            onOpenMenu={(s) => onOpenSongMenu(s, () => void handleRemove(idx))}
          />
        ))}
        {songs.length === 0 && (
          <p className="text-sm text-[#8a8a8a] text-center py-12">
            Esta playlist está vacía. Añade canciones desde el menú «⋮».
          </p>
        )}
      </div>
    </div>
  );
}
