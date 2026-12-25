import { useEffect, useState } from 'react';
import { getAlbumList, getPlaylists } from '../api/subsonic';
import { CoverArt } from '../components/CoverArt';
import { useAuth } from '../context/AuthContext';
import type { Album, Playlist, Route } from '../types';
import { greetingByHour } from '../utils/format';

interface HomeViewProps {
  onNavigate: (route: Route) => void;
}

export function HomeView({ onNavigate }: HomeViewProps) {
  const { session } = useAuth();
  const [newest, setNewest] = useState<Album[]>([]);
  const [recent, setRecent] = useState<Album[]>([]);
  const [frequent, setFrequent] = useState<Album[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      getAlbumList(session, 'newest', 20),
      getAlbumList(session, 'recent', 12),
      getAlbumList(session, 'frequent', 12),
      getPlaylists(session),
    ])
      .then(([n, r, f, p]) => {
        if (!active) return;
        setNewest(n);
        setRecent(r);
        setFrequent(f);
        setPlaylists(p);
      })
      .catch(() => {
        if (active) setError('No se pudo cargar la biblioteca.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  const quickAlbums = (recent.length > 0 ? recent : newest).slice(0, 6);

  return (
    <div className="px-4 pt-4 pb-8 space-y-7 max-w-6xl mx-auto">
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{greetingByHour()}</h1>
          {session && (
            <p className="text-xs text-[#a7a7a7] mt-0.5">{session.name}</p>
          )}
        </div>
        <div className="w-8 h-8 rounded-full bg-[#1ed760] text-[#0a0a0a] font-bold text-sm flex items-center justify-center uppercase">
          {(session?.name || session?.username || 'M').slice(0, 1)}
        </div>
      </header>

      {error && (
        <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          {error}
        </p>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 rounded-lg bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* Spotify-style quick access 2-col grid */}
          {quickAlbums.length > 0 && (
            <section className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
              {quickAlbums.map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => onNavigate({ view: 'album', id: album.id })}
                  className="flex items-center gap-2.5 bg-[#1c1c1c] hover:bg-[#282828] active:bg-[#303030] rounded-lg overflow-hidden text-left transition-colors"
                >
                  <CoverArt
                    id={album.coverArt}
                    alt={album.name}
                    size={160}
                    rounded="rounded-none"
                    className="w-14 h-14 shrink-0"
                  />
                  <span className="text-[13px] font-semibold leading-tight line-clamp-2 pr-2.5">
                    {album.name}
                  </span>
                </button>
              ))}
            </section>
          )}

          {/* Newest albums */}
          {newest.length > 0 && (
            <section>
              <h2 className="text-xl font-bold tracking-tight mb-3">
                Añadidos recientemente
              </h2>
              <div className="flex gap-3.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-4 lg:grid-cols-5">
                {newest.map((album) => (
                  <button
                    key={album.id}
                    type="button"
                    onClick={() => onNavigate({ view: 'album', id: album.id })}
                    className="w-36 shrink-0 md:w-auto text-left group"
                  >
                    <CoverArt
                      id={album.coverArt}
                      alt={album.name}
                      size={400}
                      rounded="rounded-lg"
                      className="w-full aspect-square shadow-md shadow-black/40 group-hover:scale-[1.02] transition-transform"
                    />
                    <p className="text-[14px] font-semibold truncate mt-2">
                      {album.name}
                    </p>
                    <p className="text-[12px] text-[#a7a7a7] truncate mt-0.5">
                      {album.artist || 'Artista desconocido'}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Most played */}
          {frequent.length > 0 && (
            <section>
              <h2 className="text-xl font-bold tracking-tight mb-3">
                Más escuchados
              </h2>
              <div className="flex gap-3.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-4 lg:grid-cols-5">
                {frequent.map((album) => (
                  <button
                    key={album.id}
                    type="button"
                    onClick={() => onNavigate({ view: 'album', id: album.id })}
                    className="w-36 shrink-0 md:w-auto text-left group"
                  >
                    <CoverArt
                      id={album.coverArt}
                      alt={album.name}
                      size={400}
                      rounded="rounded-lg"
                      className="w-full aspect-square shadow-md shadow-black/40 group-hover:scale-[1.02] transition-transform"
                    />
                    <p className="text-[14px] font-semibold truncate mt-2">
                      {album.name}
                    </p>
                    <p className="text-[12px] text-[#a7a7a7] truncate mt-0.5">
                      {album.artist || 'Artista desconocido'}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Playlists */}
          {playlists.length > 0 && (
            <section>
              <h2 className="text-xl font-bold tracking-tight mb-3">
                Tus playlists
              </h2>
              <div className="flex gap-3.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-4 lg:grid-cols-5">
                {playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onNavigate({ view: 'playlist', id: pl.id })}
                    className="w-36 shrink-0 md:w-auto text-left group"
                  >
                    <CoverArt
                      id={pl.coverArt}
                      alt={pl.name}
                      size={400}
                      rounded="rounded-lg"
                      className="w-full aspect-square shadow-md shadow-black/40"
                    />
                    <p className="text-[14px] font-semibold truncate mt-2">
                      {pl.name}
                    </p>
                    <p className="text-[12px] text-[#a7a7a7] truncate mt-0.5">
                      {pl.songCount} {pl.songCount === 1 ? 'pista' : 'pistas'}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {newest.length === 0 && !error && (
            <p className="text-sm text-[#a7a7a7] py-12 text-center">
              Tu colección está vacía. Añade música en Navidrome y recarga.
            </p>
          )}
        </>
      )}
    </div>
  );
}
