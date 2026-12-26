import { ListPlus } from 'lucide-react';
import { useNavigation } from '../state/NavigationContext';
import { usePlayer } from '../state/PlayerContext';
import { CoverArt } from './CoverArt';
import { Sheet } from './Sheet';
import { SortableSongs } from './SortableSongs';

const HEADING = 'px-2 mb-2 text-xs font-semibold tracking-wider text-muted uppercase';
const PILL =
  'rounded-full bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-white';

export function QueueSheet() {
  const { closeOverlay, closeAllOverlays, openPicker } = useNavigation();
  const { queue, currentIndex, currentSong, ...player } = usePlayer();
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
      {currentSong && (
        <div className="mb-4">
          <p className={HEADING}>Sonando ahora</p>
          <div className="flex items-center gap-3 rounded-xl bg-white/10 px-2 py-2">
            <CoverArt id={currentSong.coverArt} alt="" size={120} className="h-11 w-11 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-accent">{currentSong.title}</p>
              <p className="truncate text-xs text-muted">
                {currentSong.artist ?? 'Artista desconocido'}
              </p>
            </div>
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
