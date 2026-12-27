import { ArrowDownNarrowWide, ArrowUpNarrowWide, X } from 'lucide-react';
import { getAllAlbums } from '../../api/library';
import { AlbumCard, GRID } from '../../components/Cards';
import { FilterInput } from '../../components/FilterInput';
import { LoadStatus } from '../../components/LoadStatus';
import { albumsLabel } from '../../domain/format';
import {
  availableDecades,
  availableGenres,
  filterAlbums,
  hasFilters,
  sanitizeFilter,
  searchAlbums,
  type AlbumFilter,
  type AlbumSort,
} from '../../domain/library';
import type { Album } from '../../domain/types';
import { useAlbumFilter } from '../../state/useAlbumFilter';
import { useLoad } from '../../state/useLoad';
import { useRemembered } from '../../state/useRemembered';

const SORTS: { value: AlbumSort; label: string }[] = [
  { value: 'name', label: 'Nombre' },
  { value: 'artist', label: 'Artista' },
  { value: 'year', label: 'Año' },
  { value: 'added', label: 'Fecha de alta' },
];
/** Newest first is what one expects from dates. */
const STARTS_DESCENDING: AlbumSort[] = ['year', 'added'];

// 16px: iOS zooms the page in on smaller controls
const SELECT =
  'max-w-40 min-w-0 rounded-full bg-surface-hover px-3 py-1.5 text-base text-white focus:ring-1 focus:ring-accent focus:outline-none md:text-sm';

const NO_FILTERS = { genre: null, decade: null };

interface ToolbarProps {
  albums: Album[];
  filter: AlbumFilter;
  onChange: (patch: Partial<AlbumFilter>) => void;
  text: string;
  onTextChange: (text: string) => void;
}

function Toolbar({ albums, filter, onChange, text, onTextChange }: ToolbarProps) {
  const genres = availableGenres(albums);
  const decades = availableDecades(albums);
  const DirectionIcon = filter.descending ? ArrowDownNarrowWide : ArrowUpNarrowWide;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <FilterInput label="Filtrar álbumes" value={text} onChange={onTextChange} />
      <select
        aria-label="Ordenar por"
        value={filter.sort}
        onChange={(e) => {
          const sort = e.target.value as AlbumSort;
          onChange({ sort, descending: STARTS_DESCENDING.includes(sort) });
        }}
        className={SELECT}
      >
        {SORTS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => onChange({ descending: !filter.descending })}
        aria-label={filter.descending ? 'Orden descendente' : 'Orden ascendente'}
        className="rounded-full bg-surface-hover p-2 text-white"
      >
        <DirectionIcon className="h-5 w-5" />
      </button>
      {genres.length > 1 && (
        <select
          aria-label="Género"
          value={filter.genre ?? ''}
          onChange={(e) => onChange({ genre: e.target.value || null })}
          className={SELECT}
        >
          <option value="">Género</option>
          {genres.map((genre) => (
            <option key={genre}>{genre}</option>
          ))}
        </select>
      )}
      {decades.length > 1 && (
        <select
          aria-label="Década"
          value={filter.decade ?? ''}
          onChange={(e) => onChange({ decade: e.target.value ? Number(e.target.value) : null })}
          className={SELECT}
        >
          <option value="">Década</option>
          {decades.map((decade) => (
            <option key={decade} value={decade}>
              {decade}–{decade + 9}
            </option>
          ))}
        </select>
      )}
      {(hasFilters(filter) || text.trim() !== '') && (
        <button
          type="button"
          onClick={() => {
            onChange(NO_FILTERS);
            onTextChange('');
          }}
          className="flex items-center gap-1 rounded-full bg-accent/15 py-1.5 pr-3 pl-2 text-sm font-medium text-accent hover:bg-accent/25"
        >
          <X className="h-4 w-4" />
          Limpiar filtros
        </button>
      )}
    </div>
  );
}

export function AlbumsTab() {
  const { data: albums, failed, reload } = useLoad('albums', getAllAlbums);
  const [savedFilter, changeFilter] = useAlbumFilter();
  const [text, setText] = useRemembered('albums.text', '');
  if (!albums) return <LoadStatus failed={failed} onRetry={reload} />;

  const filter = sanitizeFilter(savedFilter, albums);
  const shown = filterAlbums(searchAlbums(albums, text), filter);
  return (
    <>
      <Toolbar
        albums={albums}
        filter={filter}
        onChange={changeFilter}
        text={text}
        onTextChange={setText}
      />
      {shown.length < albums.length && (
        <p className="mb-3 text-xs text-muted">{albumsLabel(shown.length)}</p>
      )}
      <div className={GRID}>
        {shown.map((album) => (
          <AlbumCard
            key={album.id}
            album={album}
            subtitle={[album.artist ?? 'Artista desconocido', album.year]
              .filter(Boolean)
              .join(' • ')}
          />
        ))}
      </div>
      {shown.length === 0 && albums.length > 0 && (
        <p className="py-12 text-center text-sm text-muted">Ningún álbum con esos filtros.</p>
      )}
    </>
  );
}
