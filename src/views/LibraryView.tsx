import { useEffect, useState } from 'react';
import { ExternalLink, Heart, LogOut, Play, Plus } from 'lucide-react';
import {
  createPlaylist,
  getAlbumList,
  getArtists,
  getPlaylists,
  getStarred,
} from '../api/subsonic';
import { CoverArt } from '../components/CoverArt';
import { SongRow } from '../components/SongRow';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import type { Album, Artist, Playlist, Route, Song } from '../types';

type Tab = 'albums' | 'artists' | 'favorites' | 'playlists';

interface LibraryViewProps {
  initialTab?: Tab;
  onNavigate: (route: Route) => void;
  onOpenSongMenu: (song: Song) => void;
}

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'albums', label: 'Álbumes' },
  { id: 'artists', label: 'Artistas' },
  { id: 'favorites', label: 'Favoritos' },
  { id: 'playlists', label: 'Playlists' },
];

export function LibraryView({
  initialTab = 'albums',
  onNavigate,
  onOpenSongMenu,
}: LibraryViewProps) {
  const { session, logout } = useAuth();
  const { playQueue, refreshStarred } = usePlayer();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [favSongs, setFavSongs] = useState<Song[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!session) return;
    if (tab === 'albums') {
      void getAlbumList(session, 'alphabeticalByName', 100).then(setAlbums).catch(() => {});
    } else if (tab === 'artists') {
      void getArtists(session).then(setArtists).catch(() => {});
    } else if (tab === 'favorites') {
      void getStarred(session).then((s) => setFavSongs(s.songs)).catch(() => {});
      void refreshStarred();
    } else if (tab === 'playlists') {
      void getPlaylists(session).then(setPlaylists).catch(() => {});
    }
  }, [session, tab, refreshStarred]);

  const handleCreatePlaylist = async () => {
    if (!session || !newName.trim()) return;
    try {
      const pl = await createPlaylist(session, newName.trim());
      setPlaylists((prev) => [pl, ...prev]);
      setNewName('');
      setCreating(false);
      onNavigate({ view: 'playlist', id: pl.id });
    } catch {
      // ignore
    }
  };

  return (
    <div className="px-4 pt-4 pb-8 max-w-6xl mx-auto">
      <header className="flex items-center justify-between pt-1 mb-4">
        <h1 className="text-2xl font-bold tracking-tight">Tu biblioteca</h1>
        <div className="flex items-center gap-1.5">
          {tab === 'playlists' && (
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              aria-label="Nueva playlist"
              className="p-2 rounded-full bg-white/10 hover:bg-white/15 text-white"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
          <a
            href="/app/"
            className="flex items-center gap-1 text-xs font-medium text-[#a7a7a7] hover:text-white px-2.5 py-1.5 rounded-full bg-white/5"
            title="Abrir interfaz original de Navidrome"
          >
            <span>Admin</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          {session?.mode === 'password' && (
            <button
              type="button"
              onClick={logout}
              aria-label="Cerrar sesión"
              className="p-2 rounded-full bg-white/5 text-[#a7a7a7] hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Filter chips */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-4">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium shrink-0 transition-colors ${
                active
                  ? 'bg-[#1ed760] text-[#0a0a0a]'
                  : 'bg-[#1f1f1f] text-white hover:bg-[#2a2a2a]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {creating && tab === 'playlists' && (
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre de la playlist"
            className="flex-1 rounded-xl bg-[#1f1f1f] px-3.5 py-2.5 text-sm text-white placeholder:text-[#777] focus:outline-none focus:ring-1 focus:ring-[#1ed760]"
          />
          <button
            type="button"
            onClick={() => void handleCreatePlaylist()}
            className="px-4 rounded-xl bg-[#1ed760] text-[#0a0a0a] font-bold text-sm"
          >
            Crear
          </button>
        </div>
      )}

      {tab === 'albums' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
          {albums.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => onNavigate({ view: 'album', id: album.id })}
              className="text-left group"
            >
              <CoverArt
                id={album.coverArt}
                alt={album.name}
                size={400}
                rounded="rounded-lg"
                className="w-full aspect-square group-hover:scale-[1.02] transition-transform"
              />
              <p className="text-[14px] font-semibold truncate mt-2">{album.name}</p>
              <p className="text-[12px] text-[#a7a7a7] truncate mt-0.5">
                {album.artist || 'Artista desconocido'}
                {album.year ? ` • ${album.year}` : ''}
              </p>
            </button>
          ))}
        </div>
      )}

      {tab === 'artists' && (
        <div className="space-y-1.5">
          {artists.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => onNavigate({ view: 'artist', id: artist.id })}
              className="w-full flex items-center gap-3.5 px-2 py-2 rounded-xl hover:bg-white/5 active:bg-white/10 text-left"
            >
              <CoverArt
                id={artist.coverArt}
                alt={artist.name}
                size={160}
                rounded="rounded-full"
                className="w-14 h-14 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold truncate">{artist.name}</p>
                <p className="text-xs text-[#a7a7a7]">
                  {artist.albumCount ?? 0}{' '}
                  {artist.albumCount === 1 ? 'álbum' : 'álbumes'}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {tab === 'favorites' && (
        <div>
          {favSongs.length > 0 && (
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-indigo-600 to-[#1ed760] flex items-center justify-center">
                  <Heart className="w-6 h-6 text-white fill-white" />
                </div>
                <div>
                  <p className="text-base font-bold">Canciones favoritas</p>
                  <p className="text-xs text-[#a7a7a7]">
                    {favSongs.length} {favSongs.length === 1 ? 'pista' : 'pistas'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => playQueue(favSongs, 0)}
                aria-label="Reproducir favoritos"
                className="w-12 h-12 rounded-full bg-[#1ed760] text-[#0a0a0a] flex items-center justify-center shadow-md active:scale-95 transition"
              >
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </button>
            </div>
          )}

          <div className="-mx-4">
            {favSongs.map((song, idx) => (
              <SongRow
                key={song.id}
                song={song}
                index={idx}
                onPlay={() => playQueue(favSongs, idx)}
                onOpenMenu={onOpenSongMenu}
              />
            ))}
          </div>

          {favSongs.length === 0 && (
            <p className="text-sm text-[#8a8a8a] text-center py-12">
              Pulsa el corazón en cualquier canción para guardarla aquí.
            </p>
          )}
        </div>
      )}

      {tab === 'playlists' && (
        <div className="space-y-1.5">
          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onNavigate({ view: 'playlist', id: pl.id })}
              className="w-full flex items-center gap-3.5 px-2 py-2 rounded-xl hover:bg-white/5 active:bg-white/10 text-left"
            >
              <CoverArt
                id={pl.coverArt}
                alt={pl.name}
                size={160}
                rounded="rounded-lg"
                className="w-14 h-14 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold truncate">{pl.name}</p>
                <p className="text-xs text-[#a7a7a7]">
                  Playlist • {pl.songCount}{' '}
                  {pl.songCount === 1 ? 'pista' : 'pistas'}
                </p>
              </div>
            </button>
          ))}
          {playlists.length === 0 && (
            <p className="text-sm text-[#8a8a8a] text-center py-12">
              Aún no tienes playlists. Pulsa «+» para crear una.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
