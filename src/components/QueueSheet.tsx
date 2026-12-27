import { useState } from 'react';
import { ChevronDown, ListPlus } from 'lucide-react';
import { uniqueKeys } from '../domain/array';
import type { Song } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { usePlayer } from '../state/PlayerContext';
import { CoverArt } from './CoverArt';
import { Sheet } from './Sheet';
import { SortableSongs } from './SortableSongs';

const HEADING = 'px-2 mb-2 text-xs font-semibold tracking-wider text-muted uppercase';
const PILL =
  'rounded-full bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-white';

function SongSummary({ song, isCurrent = false }: { song: Song; isCurrent?: boolean }) {
  return (
    <>
      <CoverArt id={song.coverArt} alt="" size={120} className="h-11 w-11 shrink-0" />
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate text-sm font-semibold ${isCurrent ? 'text-accent' : 'text-white/80'}`}
        >
          {song.title}
        </span>
        <span className="block truncate text-xs text-muted">
          {song.artist ?? 'Artista desconocido'}
        </span>
      </span>
    </>
  );
}

/** What has already played, hidden at first, to go back to any of it. */
function Previous({ songs, onPick }: { songs: Song[]; onPick: (index: number) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  if (songs.length === 0) return null;
  // The queue may repeat songs
  const keys = uniqueKeys(songs);
  return (
    <div className="mb-4">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className={`${HEADING} flex items-center gap-1 hover:text-white`}
      >
        Anteriores ({songs.length})
        <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <ol>
          {songs.map((song, index) => (
            <li key={keys[index]}>
              <button
                type="button"
                onClick={() => onPick(index)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left opacity-70 hover:bg-white/5 hover:opacity-100"
              >
                <SongSummary song={song} />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function QueueSheet() {
  const { closeOverlay, closeAllOverlays, openPicker } = useNavigation();
  const { queue, currentIndex, currentSong, ...player } = usePlayer();
  const previous = queue.slice(0, Math.max(0, currentIndex));
  const upcoming = queue.slice(currentIndex + 1);
  const firstUpcoming = currentIndex + 1;

  const actions = queue.length > 0 && (
    <>
      <button
        type="button"
        onClick={() => openPicker(queue)}
        aria-label="Guardar la cola en una playlist"
        className={PILL}
      >
        <ListPlus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => {
          player.clearQueue();
          // The full player is left without content too
          closeAllOverlays();
        }}
        className={PILL}
      >
        Vaciar
      </button>
    </>
  );

  return (
    <Sheet
      title="Cola de reproducción"
      header={<h2 className="text-lg font-bold">Cola</h2>}
      onClose={() => closeOverlay('queue')}
      actions={actions}
    >
      <Previous songs={previous} onPick={player.jumpToQueueIndex} />
      {currentSong && (
        <div className="mb-4">
          <p className={HEADING}>Sonando ahora</p>
          <div className="flex items-center gap-3 rounded-xl bg-white/10 px-2 py-2">
            <SongSummary song={currentSong} isCurrent />
          </div>
        </div>
      )}
      <p className={HEADING}>A continuación ({upcoming.length})</p>
      {upcoming.length === 0 ? (
        <p className="px-2 py-6 text-center text-sm text-muted">No hay más pistas en la cola.</p>
      ) : (
        <SortableSongs
          songs={upcoming}
          onMove={(from, to) => player.moveInQueue(firstUpcoming + from, firstUpcoming + to)}
          onRemove={(index) => player.removeFromQueue(firstUpcoming + index)}
          removeLabel="Quitar de la cola"
          onPick={(index) => player.jumpToQueueIndex(firstUpcoming + index)}
        />
      )}
    </Sheet>
  );
}
