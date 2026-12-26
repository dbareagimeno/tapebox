import { ArrowDownNarrowWide, ArrowUpNarrowWide } from 'lucide-react';
import { getAllAlbums } from '../../api/library';
import { AlbumCard, GRID } from '../../components/Cards';
import { LoadStatus } from '../../components/LoadStatus';
import { albumsLabel } from '../../domain/format';
import {
  availableDecades,
  availableGenres,
  filterAlbums,
  sanitizeFilter,
  type AlbumFilter,
  type AlbumSort,
} from '../../domain/library';
import type { Album } from '../../domain/types';
import { useAlbumFilter } from '../../state/useAlbumFilter';
import { useLoad } from '../../state/useLoad';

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

interface ToolbarProps {
  albums: Album[];
  filter: AlbumFilter;
  onChange: (patch: Partial<AlbumFilter>) => void;
}

function Toolbar({ albums, filter, onChange }: ToolbarProps) {
  const genres = availableGenres(albums);
  const decades = availableDecades(albums);
  const DirectionIcon = filter.descending ? ArrowDownNarrowWide : ArrowUpNarrowWide;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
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
          <option value="">Todos los géneros</option>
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
          <option value="">Todas las décadas</option>
          {decades.map((decade) => (
            <option key={decade} value={decade}>
              {decade}–{decade + 9}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export function AlbumsTab() {
  const { data: albums, failed, reload } = useLoad('albums', getAllAlbums);
  const [savedFilter, changeFilter] = useAlbumFilter();
  if (!albums) return <LoadStatus failed={failed} onRetry={reload} />;

  const filter = sanitizeFilter(savedFilter, albums);
  const shown = filterAlbums(albums, filter);
  return (
    <>
      <Toolbar albums={albums} filter={filter} onChange={changeFilter} />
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
