import { getArtists } from '../../api/library';
import { ArtistRow } from '../../components/Cards';
import { FilterInput } from '../../components/FilterInput';
import { LoadStatus } from '../../components/LoadStatus';
import { filterArtists, groupByLetter, type ArtistSort } from '../../domain/artists';
import { useLoad } from '../../state/useLoad';
import { useRemembered } from '../../state/useRemembered';

const sectionId = (letter: string) => `artists-${letter}`;

/** Jumps to an initial, with a finger or a click. */
function LetterIndex({ letters }: { letters: string[] }) {
  return (
    <nav
      aria-label="Índice alfabético"
      className="sticky top-[calc(0.5rem+env(safe-area-inset-top,0px))] -mr-3 flex shrink-0 flex-col self-start"
    >
      {letters.map((letter) => (
        <button
          key={letter}
          type="button"
          onClick={() => document.getElementById(sectionId(letter))?.scrollIntoView()}
          aria-label={letter === '#' ? 'Ir a los demás' : `Ir a la ${letter}`}
          className="w-7 text-center text-[11px] leading-[min(1.15rem,2.5dvh)] font-semibold text-muted hover:text-accent"
        >
          {letter}
        </button>
      ))}
    </nav>
  );
}

export function ArtistsTab() {
  const { data: artists, failed, reload } = useLoad('artists', getArtists);
  const [text, setText] = useRemembered('artists.text', '');
  const [sort, setSort] = useRemembered<ArtistSort>('artists.sort', 'name');
  if (!artists) return <LoadStatus failed={failed} onRetry={reload} />;
  if (artists.length === 0) {
    return <p className="py-12 text-center text-sm text-muted">Aún no hay artistas.</p>;
  }

  const shown = filterArtists(artists, text, sort);
  const groups = groupByLetter(shown);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FilterInput label="Filtrar artistas" value={text} onChange={setText} />
        <select
          aria-label="Ordenar por"
          value={sort}
          onChange={(e) => setSort(e.target.value as ArtistSort)}
          className="rounded-full bg-surface-hover px-3 py-1.5 text-base text-white focus:ring-1 focus:ring-accent focus:outline-none md:text-sm"
        >
          <option value="name">Nombre</option>
          <option value="albums">Más álbumes</option>
        </select>
      </div>
      {shown.length === 0 && (
        <p className="py-12 text-center text-sm text-muted">Ningún artista con ese nombre.</p>
      )}
      {sort === 'albums' ? (
        <div className="space-y-1.5">
          {shown.map((artist) => (
            <ArtistRow key={artist.id} artist={artist} />
          ))}
        </div>
      ) : (
        <div className="flex gap-1">
          <div className="min-w-0 flex-1 space-y-4">
            {groups.map(({ letter, artists: members }) => (
              <section
                key={letter}
                id={sectionId(letter)}
                className="scroll-mt-[calc(0.5rem+env(safe-area-inset-top,0px))] space-y-1.5"
              >
                <h2 className="px-2 text-xs font-semibold text-muted">{letter}</h2>
                {members.map((artist) => (
                  <ArtistRow key={artist.id} artist={artist} />
                ))}
              </section>
            ))}
          </div>
          {groups.length > 1 && <LetterIndex letters={groups.map(({ letter }) => letter)} />}
        </div>
      )}
    </>
  );
}
