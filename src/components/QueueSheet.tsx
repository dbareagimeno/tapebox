import { Trash2, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { CoverArt } from './CoverArt';

interface QueueSheetProps {
  open: boolean;
  onClose: () => void;
  /** Emptying the queue leaves the full player without content too. */
  onCleared: () => void;
}

export function QueueSheet({ open, onClose, onCleared }: QueueSheetProps) {
  const { queue, currentIndex, jumpToQueueIndex, removeFromQueue, clearQueue } = usePlayer();

  if (!open) return null;

  const current = currentIndex >= 0 ? queue[currentIndex] : null;
  const upcoming = queue.slice(currentIndex + 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#161616] rounded-t-2xl md:rounded-2xl max-h-[82dvh] flex flex-col safe-bottom shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <h2 className="text-lg font-bold">Cola de reproducción</h2>
          <div className="flex items-center gap-2">
            {queue.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearQueue();
                  onCleared();
                }}
                className="text-xs font-semibold text-[#a7a7a7] hover:text-white px-2.5 py-1.5 rounded-full bg-white/10"
              >
                Vaciar
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar cola"
              className="p-1.5 text-[#a7a7a7] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-3 py-3 space-y-4">
          {current && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#a7a7a7] px-2 mb-2">
                Sonando ahora
              </p>
              <div className="flex items-center gap-3 px-2 py-2 rounded-xl bg-white/10">
                <CoverArt
                  id={current.coverArt}
                  alt={current.title}
                  size={120}
                  className="w-11 h-11 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#1ed760] truncate">
                    {current.title}
                  </p>
                  <p className="text-xs text-[#a7a7a7] truncate">
                    {current.artist || 'Artista desconocido'}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#a7a7a7] px-2 mb-2">
              A continuación ({upcoming.length})
            </p>
            {upcoming.length === 0 ? (
              <p className="text-sm text-[#888] px-2 py-6 text-center">
                No hay más pistas en la cola.
              </p>
            ) : (
              <div className="space-y-0.5">
                {upcoming.map((song, offset) => {
                  const realIndex = currentIndex + 1 + offset;
                  return (
                    <div
                      key={`${song.id}-${realIndex}`}
                      className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/5"
                    >
                      <button
                        type="button"
                        onClick={() => jumpToQueueIndex(realIndex)}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left"
                      >
                        <CoverArt
                          id={song.coverArt}
                          alt={song.title}
                          size={120}
                          className="w-10 h-10 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{song.title}</p>
                          <p className="text-xs text-[#a7a7a7] truncate">
                            {song.artist || 'Artista desconocido'}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromQueue(realIndex)}
                        aria-label="Quitar de la cola"
                        className="p-2 text-[#888] hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
