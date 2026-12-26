import { useEffect, useState } from 'react';
import { History, Loader2, Search, X } from 'lucide-react';
import { search, type Matches } from '../api/library';
import { AlbumCard, ArtistRow, GRID } from '../components/Cards';
import { LoadError } from '../components/LoadStatus';
import { SongList } from '../components/SongList';
import { useAuth } from '../state/AuthContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { useRecentSearches } from '../state/useRecentSearches';

const TYPING_PAUSE_MS = 220;

interface SearchState {
  /** Text and attempt the result belongs to. */
  key: string;
  query: string;
  matches: Matches | null;
}

/** Searches while typing, ignoring whatever is no longer wanted. */
function useSearch(query: string) {
  const { session } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SearchState | null>(null);
  const key = `${attempt}:${query}`;

  useEffect(() => {
    if (!session || !query) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      search(session, query, controller.signal)
        .then((matches) => setState({ key, query, matches }))
        .catch(() => {
          if (!controller.signal.aborted) setState({ key, query, matches: null });
        });
    }, TYPING_PAUSE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [session, query, key]);

  const isDone = state?.key === key;
  return {
    // The previous matches stay on screen while the new ones load
    matches: query ? (state?.matches ?? null) : null,
    matchedQuery: state?.query ?? '',
    isLoading: Boolean(query) && !isDone,
    failed: isDone && state.matches === null,
    retry: () => setAttempt((n) => n + 1),
  };
}

function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="sticky top-[calc(0.5rem+env(safe-area-inset-top,0px))] z-10 mb-5">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3.5 h-5 w-5 text-bg" />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Buscar en la colección"
          placeholder="Artistas, álbumes o canciones"
          autoCapitalize="none"
          autoCorrect="off"
          className="w-full rounded-xl bg-white py-3 pr-10 pl-11 text-base font-medium text-bg shadow-md placeholder:text-[#666] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Limpiar búsqueda"
            className="absolute right-2.5 p-1.5 text-[#555] hover:text-bg"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}

function RecentSearches({
  recent,
  onPick,
  onForget,
}: {
  recent: string[];
  onPick: (query: string) => void;
  onForget: () => void;
}) {
  if (recent.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted">
        Busca cualquier pista, álbum o artista de tu colección.
      </p>
    );
  }
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold">Búsquedas recientes</h2>
        <button
          type="button"
          onClick={onForget}
          className="text-xs font-semibold text-muted hover:text-white"
        >
          Borrar
        </button>
      </div>
      {recent.map((query) => (
        <button
          key={query}
          type="button"
          onClick={() => onPick(query)}
          className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-white/5"
        >
          <History className="h-5 w-5 shrink-0 text-muted" />
          <span className="truncate text-[15px]">{query}</span>
        </button>
      ))}
    </section>
  );
}

function Results({ matches }: { matches: Matches }) {
  const { playQueue } = usePlayerEngine();
  const { songs, albums, artists } = matches;
  return (
    <div className="space-y-6">
      {songs.length > 0 && (
        <section className="-mx-4">
          <h2 className="px-4 text-lg font-bold">Canciones</h2>
          <SongList songs={songs} onPlay={(index) => playQueue(songs, index)} />
        </section>
      )}
      {albums.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Álbumes</h2>
          <div className={GRID}>
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}
      {artists.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Artistas</h2>
          {artists.map((artist) => (
            <ArtistRow key={artist.id} artist={artist} />
          ))}
        </section>
      )}
    </div>
  );
}

const isEmpty = ({ songs, albums, artists }: Matches) =>
  songs.length + albums.length + artists.length === 0;

interface SearchViewProps {
  text: string;
  onTextChange: (text: string) => void;
}

export function SearchView({ text, onTextChange }: SearchViewProps) {
  const query = text.trim();
  const { matches, matchedQuery, isLoading, failed, retry } = useSearch(query);
  const { recent, remember, forgetAll } = useRecentSearches();

  return (
    <div className="mx-auto max-w-4xl px-4 pt-4 pb-8">
      <h1 className="mb-4 pt-1 text-2xl font-bold tracking-tight">Buscar</h1>
      <SearchBox value={text} onChange={onTextChange} />
      {!query && <RecentSearches recent={recent} onPick={onTextChange} onForget={forgetAll} />}
      {isLoading && (
        <div className="flex justify-center py-8 text-muted">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      )}
      {failed && <LoadError onRetry={retry} />}
      {matches && !isLoading && isEmpty(matches) && (
        <p className="py-12 text-center text-sm text-muted">Sin resultados para «{query}».</p>
      )}
      {matches && (
        // Using a result is what makes a search worth remembering
        <div onClickCapture={() => remember(matchedQuery)}>
          <Results matches={matches} />
        </div>
      )}
    </div>
  );
}
