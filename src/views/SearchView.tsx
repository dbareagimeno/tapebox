import { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { search, type SearchResult } from '../api/subsonic';
import { CoverArt } from '../components/CoverArt';
import { LoadError } from '../components/LoadStatus';
import { SongRow } from '../components/SongRow';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import type { Route, Song } from '../types';

interface SearchViewProps {
  query: string;
  onQueryChange: (query: string) => void;
  onNavigate: (route: Route) => void;
  onOpenSongMenu: (song: Song) => void;
}

export function SearchView({
  query,
  onQueryChange,
  onNavigate,
  onOpenSongMenu,
}: SearchViewProps) {
  const { session } = useAuth();
  const { playQueue } = usePlayer();
  const [results, setResults] = useState<SearchResult>({
    artists: [],
    albums: [],
    songs: [],
  });
  const [loading, setLoading] = useState(Boolean(query.trim()));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const trimmed = query.trim();
    setFailed(false);
    if (!session || !trimmed) {
      setResults({ artists: [], albums: [], songs: [] });
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      search(session, trimmed, controller.signal)
        .then((res) => setResults(res))
        .catch(() => {
          if (controller.signal.aborted) return;
          setResults({ artists: [], albums: [], songs: [] });
          setFailed(true);
        })
        .finally(() => {
          // An aborted search must not hide the spinner of the one replacing it
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, session, attempt]);

  const hasResults =
    results.artists.length > 0 ||
    results.albums.length > 0 ||
    results.songs.length > 0;

  return (
    <div className="px-4 pt-4 pb-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold tracking-tight mb-4 pt-1">Buscar</h1>

      <div className="sticky top-[calc(0.5rem+env(safe-area-inset-top,0px))] z-10 mb-5">
        <div className="relative flex items-center">
          <Search className="w-5 h-5 text-[#0a0a0a] absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Artistas, álbumes o canciones"
            autoCapitalize="none"
            autoCorrect="off"
            className="w-full rounded-xl bg-white text-[#0a0a0a] placeholder:text-[#666] pl-11 pr-10 py-3 text-[15px] font-medium focus:outline-none shadow-md"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 p-1.5 text-[#555] hover:text-[#0a0a0a]"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {loading && (
        <div className="flex justify-center py-8 text-[#a7a7a7]">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      )}

      {!query.trim() && (
        <p className="text-sm text-[#8a8a8a] text-center py-12">
          Busca cualquier pista, álbum o artista de tu colección.
        </p>
      )}

      {query.trim() && !loading && !failed && !hasResults && (
        <p className="text-sm text-[#8a8a8a] text-center py-12">
          Sin resultados para «{query.trim()}».
        </p>
      )}

      {failed && !loading && <LoadError onRetry={() => setAttempt((n) => n + 1)} />}

      <div className="space-y-6">
        {results.songs.length > 0 && (
          <section className="-mx-4">
            <h2 className="text-lg font-bold px-4 mb-2">Canciones</h2>
            <div>
              {results.songs.map((song, idx) => (
                <SongRow
                  key={song.id}
                  song={song}
                  index={idx}
                  onPlay={() => playQueue(results.songs, idx)}
                  onOpenMenu={onOpenSongMenu}
                />
              ))}
            </div>
          </section>
        )}

        {results.albums.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">Álbumes</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {results.albums.map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => onNavigate({ view: 'album', id: album.id })}
                  className="text-left"
                >
                  <CoverArt
                    id={album.coverArt}
                    alt={album.name}
                    size={360}
                    rounded="rounded-lg"
                    className="w-full aspect-square"
                  />
                  <p className="text-sm font-semibold truncate mt-2">
                    {album.name}
                  </p>
                  <p className="text-xs text-[#a7a7a7] truncate mt-0.5">
                    {album.artist || 'Artista desconocido'}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {results.artists.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">Artistas</h2>
            <div className="space-y-2">
              {results.artists.map((artist) => (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => onNavigate({ view: 'artist', id: artist.id })}
                  className="w-full flex items-center gap-3.5 p-2 rounded-xl hover:bg-white/5 active:bg-white/10 text-left"
                >
                  <CoverArt
                    id={artist.coverArt}
                    alt={artist.name}
                    size={160}
                    rounded="rounded-full"
                    className="w-13 h-13 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold truncate">
                      {artist.name}
                    </p>
                    <p className="text-xs text-[#a7a7a7]">
                      Artista
                      {artist.albumCount ? ` • ${artist.albumCount} álbumes` : ''}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
