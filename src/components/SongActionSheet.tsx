import { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  ListPlus,
  Play,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  addSongToPlaylist,
  createPlaylist,
  getPlaylists,
} from '../api/subsonic';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import type { Playlist, Route, Song } from '../types';
import { useLoad } from '../hooks/useLoad';
import { CoverArt } from './CoverArt';
import { LoadStatus } from './LoadStatus';

interface SongActionSheetProps {
  song: Song | null;
  onClose: () => void;
  onNavigate: (route: Route) => void;
  onRemoveFromPlaylist?: () => void;
}

function PlaylistOptions({ onPick }: { onPick: (playlist: Playlist) => void }) {
  const { data: playlists, failed, reload } = useLoad('playlists', getPlaylists);
  if (!playlists) return <LoadStatus failed={failed} onRetry={reload} />;

  return (
    <div className="divide-y divide-white/5 mt-2">
      {playlists.map((pl) => (
        <button
          key={pl.id}
          type="button"
          onClick={() => onPick(pl)}
          className="w-full flex items-center justify-between px-2 py-3 hover:bg-white/10 rounded-lg text-left"
        >
          <span className="text-[15px] truncate">{pl.name}</span>
          <span className="text-xs text-[#a7a7a7] shrink-0 ml-2">{pl.songCount} pistas</span>
        </button>
      ))}
      {playlists.length === 0 && (
        <p className="text-sm text-[#888] py-4 text-center">
          Aún no hay playlists. Crea una arriba.
        </p>
      )}
    </div>
  );
}

export function SongActionSheet({
  song,
  onClose,
  onNavigate,
  onRemoveFromPlaylist,
}: SongActionSheetProps) {
  const { session } = useAuth();
  const { addToQueue, playNext, isSongStarred, toggleStarSong } = usePlayer();
  const [pickingPlaylist, setPickingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const closeTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    setPickingPlaylist(false);
    setStatusMsg(null);
    setNewPlaylistName('');
    // A pending auto-close must not close the menu of another song
    return () => window.clearTimeout(closeTimerRef.current);
  }, [song]);

  if (!song) return null;

  const starred = isSongStarred(song);

  const handleAddToPlaylist = async (playlistId: string, name: string) => {
    if (!session) return;
    try {
      await addSongToPlaylist(session, playlistId, song.id);
      setStatusMsg(`Añadida a «${name}»`);
      closeTimerRef.current = window.setTimeout(onClose, 700);
    } catch {
      setStatusMsg('No se pudo añadir a la playlist.');
    }
  };

  const handleCreateAndAdd = async () => {
    if (!session || !newPlaylistName.trim()) return;
    try {
      const pl = await createPlaylist(session, newPlaylistName.trim(), [song.id]);
      setStatusMsg(`Creada «${pl.name}»`);
      closeTimerRef.current = window.setTimeout(onClose, 700);
    } catch {
      setStatusMsg('No se pudo crear la playlist.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#1c1c1c] rounded-t-2xl md:rounded-2xl p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-2xl max-h-[85dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 md:hidden" />

        <div className="flex items-center gap-3 pb-4 border-b border-white/10">
          <CoverArt id={song.coverArt} alt={song.title} size={120} className="w-12 h-12 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold truncate">{song.title}</p>
            <p className="text-xs text-[#a7a7a7] truncate">
              {song.artist || 'Artista desconocido'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 text-[#a7a7a7] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {statusMsg && (
          <p className="text-sm text-[#1ed760] font-medium text-center py-3">
            {statusMsg}
          </p>
        )}

        {!pickingPlaylist ? (
          <div className="mt-2 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                void toggleStarSong(song);
                onClose();
              }}
              className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl hover:bg-white/10 active:bg-white/15 text-left"
            >
              <Heart
                className={`w-5 h-5 ${starred ? 'fill-[#1ed760] text-[#1ed760]' : 'text-[#d4d4d4]'}`}
              />
              <span className="text-[15px]">
                {starred ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playNext(song);
                onClose();
              }}
              className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl hover:bg-white/10 active:bg-white/15 text-left"
            >
              <Play className="w-5 h-5 text-[#d4d4d4]" />
              <span className="text-[15px]">Reproducir a continuación</span>
            </button>

            <button
              type="button"
              onClick={() => {
                addToQueue(song);
                onClose();
              }}
              className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl hover:bg-white/10 active:bg-white/15 text-left"
            >
              <ListPlus className="w-5 h-5 text-[#d4d4d4]" />
              <span className="text-[15px]">Añadir a la cola</span>
            </button>

            <button
              type="button"
              onClick={() => setPickingPlaylist(true)}
              className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl hover:bg-white/10 active:bg-white/15 text-left"
            >
              <ListMusic className="w-5 h-5 text-[#d4d4d4]" />
              <span className="text-[15px]">Añadir a una playlist</span>
            </button>

            {song.albumId && (
              <button
                type="button"
                onClick={() => {
                  onNavigate({ view: 'album', id: song.albumId! });
                  onClose();
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl hover:bg-white/10 active:bg-white/15 text-left"
              >
                <Disc3 className="w-5 h-5 text-[#d4d4d4]" />
                <span className="text-[15px]">Ir al álbum</span>
              </button>
            )}

            {song.artistId && (
              <button
                type="button"
                onClick={() => {
                  onNavigate({ view: 'artist', id: song.artistId! });
                  onClose();
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl hover:bg-white/10 active:bg-white/15 text-left"
              >
                <User className="w-5 h-5 text-[#d4d4d4]" />
                <span className="text-[15px]">Ir al artista</span>
              </button>
            )}

            {onRemoveFromPlaylist && (
              <button
                type="button"
                onClick={() => {
                  onRemoveFromPlaylist();
                  onClose();
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl hover:bg-white/10 active:bg-white/15 text-left text-red-400"
              >
                <Trash2 className="w-5 h-5" />
                <span className="text-[15px]">Quitar de esta playlist</span>
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#a7a7a7] px-1">
              Elige playlist
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Nueva playlist..."
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                className="flex-1 rounded-xl bg-[#2a2a2a] px-3 py-2.5 text-sm text-white placeholder:text-[#888] focus:outline-none focus:ring-1 focus:ring-[#1ed760]"
              />
              <button
                type="button"
                onClick={() => void handleCreateAndAdd()}
                className="px-3.5 rounded-xl bg-[#1ed760] text-[#0a0a0a] font-semibold text-sm flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Crear
              </button>
            </div>
            <PlaylistOptions onPick={(pl) => void handleAddToPlaylist(pl.id, pl.name)} />
          </div>
        )}
      </div>
    </div>
  );
}
