import { useEffect, useRef } from 'react';
import { History, Loader2, Search, X } from 'lucide-react';
import type { Matches } from '../api/library';
import { AccountButton } from '../components/AccountButton';
import { AlbumCard, ArtistRow, GRID } from '../components/Cards';
import { Chips } from '../components/Chips';
import { LoadError } from '../components/LoadStatus';
import { SongList } from '../components/SongList';
import { useNavigation } from '../state/NavigationContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { useRecentSearches } from '../state/useRecentSearches';
import type { SearchFilter, useSearch } from '../state/useSearch';

const FILTERS: { id: SearchFilter; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'songs', label: 'Canciones' },
  { id: 'albums', label: 'Álbumes' },
  { id: 'artists', label: 'Artistas' },
];
/** Songs shown among everything else, so albums and artists are not far below. */
const FEW_SONGS = 5;

function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { route, isReturn } = useNavigation();
  const inputRef = useRef<HTMLInputElement>(null);
  // Each time it is asked for, even from here. Not when coming back from a
  // result: the keyboard of the phone would cover the others.
  useEffect(() => {
    if (!isReturn) inputRef.current?.focus({ preventScroll: true });
  }, [route, isReturn]);

  return (
    <div className="sticky top-[calc(0.5rem+env(safe-area-inset-top,0px))] z-10 mb-5">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3.5 h-5 w-5 text-bg" />
        <input
          ref={inputRef}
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

interface ResultsProps {
  matches: Matches;
  filter: SearchFilter;
  onFilter: (filter: SearchFilter) => void;
  /** Using a result is what makes a search worth remembering. */
  onUse: () => void;
}

function Results({ matches, filter, onFilter, onUse }: ResultsProps) {
  const { playQueue } = usePlayerEngine();
  const { songs, albums, artists } = matches;
  const isShown = (kind: SearchFilter) => filter === 'all' || filter === kind;
  const shownSongs = filter === 'all' ? songs.slice(0, FEW_SONGS) : songs;
  return (
    <div className="space-y-6">
      {isShown('songs') && songs.length > 0 && (
        <section className="-mx-4">
          <h2 className="px-4 text-lg font-bold">Canciones</h2>
          <div onClickCapture={onUse}>
            <SongList songs={shownSongs} onPlay={(index) => playQueue(songs, index)} />
          </div>
          {shownSongs.length < songs.length && (
            <button
              type="button"
              onClick={() => onFilter('songs')}
              className="px-4 py-2 text-sm font-semibold text-muted hover:text-white"
            >
              Ver todas las canciones ({songs.length})
            </button>
          )}
        </section>
      )}
      {isShown('albums') && albums.length > 0 && (
        <section onClickCapture={onUse}>
          <h2 className="mb-3 text-lg font-bold">Álbumes</h2>
          <div className={GRID}>
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}
      {isShown('artists') && artists.length > 0 && (
        <section onClickCapture={onUse}>
          <h2 className="mb-3 text-lg font-bold">Artistas</h2>
          {artists.map((artist) => (
            <ArtistRow key={artist.id} artist={artist} />
          ))}
        </section>
      )}
    </div>
  );
}

function isEmpty({ songs, albums, artists }: Matches, filter: SearchFilter): boolean {
  if (filter === 'all') return songs.length + albums.length + artists.length === 0;
  return { songs, albums, artists }[filter].length === 0;
}

export function SearchView({ search }: { search: ReturnType<typeof useSearch> }) {
  const { text, setText, query, filter, setFilter, matches, isLoading } = search;
  const { recent, remember, forgetAll } = useRecentSearches();

  return (
    <div className="mx-auto max-w-4xl px-4 pt-4 pb-8">
      <header className="mb-4 flex items-center justify-between pt-1">
        <h1 className="text-2xl font-bold tracking-tight">Buscar</h1>
        <AccountButton />
      </header>
      <SearchBox value={text} onChange={setText} />
      {!query && <RecentSearches recent={recent} onPick={setText} onForget={forgetAll} />}
      {matches && <Chips options={FILTERS} selected={filter} onSelect={setFilter} />}
      {isLoading && (
        <div className="flex justify-center py-8 text-muted">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      )}
      {search.failed && <LoadError onRetry={search.retry} />}
      {matches && !isLoading && isEmpty(matches, filter) && (
        <p className="py-12 text-center text-sm text-muted">Sin resultados para «{query}».</p>
      )}
      {matches && (
        <Results
          matches={matches}
          filter={filter}
          onFilter={setFilter}
          onUse={() => remember(search.matchedQuery)}
        />
      )}
    </div>
  );
}
