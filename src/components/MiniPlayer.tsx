import {
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlaybackProgress, usePlayer } from '../context/PlayerContext';
import { formatTime } from '../utils/format';
import { CoverArt } from './CoverArt';

interface MiniPlayerProps {
  onOpenPlayer: () => void;
  onOpenQueue: () => void;
}

export function MiniPlayer({ onOpenPlayer, onOpenQueue }: MiniPlayerProps) {
  const {
    currentSong,
    isPlaying,
    isBuffering,
    shuffle,
    repeat,
    togglePlay,
    next,
    prev,
    seek,
    toggleShuffle,
    cycleRepeat,
    isSongStarred,
    toggleStarSong,
  } = usePlayer();
  const { currentTime, duration } = usePlaybackProgress();

  if (!currentSong) return null;

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const starred = isSongStarred(currentSong);

  return (
    <>
      {/* Mobile floating mini-player above bottom nav */}
      <div
        className="fixed left-2 right-2 z-30 md:hidden rounded-xl bg-[#1f2020]/95 backdrop-blur-lg shadow-xl shadow-black/50 overflow-hidden border border-white/10"
        style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px) + 0.35rem)' }}
      >
        <div className="flex items-center gap-3 px-2.5 py-2">
          <button
            type="button"
            onClick={onOpenPlayer}
            className="flex items-center gap-3 flex-1 min-w-0 text-left"
          >
            <CoverArt
              id={currentSong.coverArt}
              alt={currentSong.title}
              size={120}
              className="w-11 h-11 shrink-0 rounded-md"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold truncate leading-tight">
                {currentSong.title}
              </p>
              <p className="text-[12px] text-[#b3b3b3] truncate leading-tight mt-0.5">
                {currentSong.artist || 'Artista desconocido'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void toggleStarSong(currentSong)}
            aria-label={starred ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            className="p-2 text-[#d4d4d4] active:scale-90 transition"
          >
            <Heart
              className={`w-5 h-5 ${starred ? 'fill-[#1ed760] text-[#1ed760]' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            className="p-2 text-white active:scale-90 transition"
          >
            {isBuffering ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-6 h-6 fill-current" />
            ) : (
              <Play className="w-6 h-6 fill-current" />
            )}
          </button>
        </div>

        {/* Hairline progress bar */}
        <div className="h-[2px] w-full bg-white/15">
          <div
            className="h-full bg-white transition-[width] duration-200 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Desktop persistent bottom player bar */}
      <div className="hidden md:flex fixed bottom-0 left-0 right-0 z-30 h-20 bg-[#0d0d0d]/95 backdrop-blur-md border-t border-white/10 px-4 items-center justify-between gap-4">
        <button
          type="button"
          onClick={onOpenPlayer}
          className="flex items-center gap-3 w-72 min-w-0 text-left hover:opacity-90 transition"
        >
          <CoverArt
            id={currentSong.coverArt}
            alt={currentSong.title}
            size={120}
            className="w-13 h-13 shrink-0 rounded-md"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{currentSong.title}</p>
            <p className="text-xs text-[#a7a7a7] truncate">
              {currentSong.artist || 'Artista desconocido'}
            </p>
          </div>
        </button>

        <div className="flex flex-col items-center max-w-xl flex-1 gap-1.5">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Aleatorio"
              className={`p-1 transition ${shuffle ? 'text-[#1ed760]' : 'text-[#a7a7a7] hover:text-white'}`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={prev}
              aria-label="Anterior"
              className="p-1 text-[#d4d4d4] hover:text-white transition"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              className="w-9 h-9 rounded-full bg-white text-[#0a0a0a] flex items-center justify-center hover:scale-105 transition"
            >
              {isBuffering ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Siguiente"
              className="p-1 text-[#d4d4d4] hover:text-white transition"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-label="Repetir"
              className={`p-1 transition ${repeat !== 'off' ? 'text-[#1ed760]' : 'text-[#a7a7a7] hover:text-white'}`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="w-full flex items-center gap-2 text-[11px] text-[#a7a7a7] tabular-nums">
            <span className="w-9 text-right">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.5}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Progreso de reproducción"
              className="seek-slider flex-1"
              style={{
                background: `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.2) ${pct}%)`,
                height: '4px',
                borderRadius: '9999px',
              }}
            />
            <span className="w-9">{formatTime(duration)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 w-72">
          <button
            type="button"
            onClick={() => void toggleStarSong(currentSong)}
            aria-label={starred ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            className="p-2 text-[#a7a7a7] hover:text-white transition"
          >
            <Heart className={`w-5 h-5 ${starred ? 'fill-[#1ed760] text-[#1ed760]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onOpenQueue}
            aria-label="Cola de reproducción"
            className="p-2 text-[#a7a7a7] hover:text-white transition"
          >
            <ListMusic className="w-5 h-5" />
          </button>
        </div>
      </div>
    </>
  );
}
