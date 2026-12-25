import { useRef, type TouchEvent } from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import type { Route, Song } from '../types';
import { formatTime } from '../utils/format';
import { CoverArt } from './CoverArt';

interface NowPlayingSheetProps {
  onNavigate: (route: Route) => void;
  onOpenSongMenu: (song: Song) => void;
}

export function NowPlayingSheet({ onNavigate, onOpenSongMenu }: NowPlayingSheetProps) {
  const {
    currentSong,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    shuffle,
    repeat,
    error,
    nowPlayingOpen,
    setNowPlayingOpen,
    setQueueOpen,
    togglePlay,
    next,
    prev,
    seek,
    toggleShuffle,
    cycleRepeat,
    isSongStarred,
    toggleStarSong,
  } = usePlayer();

  const touchStartY = useRef<number | null>(null);

  if (!nowPlayingOpen || !currentSong) return null;

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const starred = isSongStarred(currentSong);

  const handleTouchStart = (e: TouchEvent) => {
    touchStartY.current = e.touches[0]?.clientY ?? null;
  };
  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStartY.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    if (endY - touchStartY.current > 90) {
      setNowPlayingOpen(false);
    }
    touchStartY.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-gradient-to-b from-[#2b312d] via-[#141514] to-[#0a0a0a] safe-top safe-bottom overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Ahora sonando"
    >
      {/* Header (swipe down to dismiss) */}
      <div
        className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <button
          type="button"
          onClick={() => setNowPlayingOpen(false)}
          aria-label="Cerrar reproductor"
          className="p-2 -ml-2 text-white/90 hover:text-white active:scale-90 transition"
        >
          <ChevronDown className="w-7 h-7" />
        </button>

        <div className="text-center min-w-0 px-2">
          <p className="text-[10px] uppercase tracking-[0.16em] text-white/60 font-semibold">
            Reproduciendo desde
          </p>
          <p className="text-xs font-semibold truncate text-white/95 mt-0.5">
            {currentSong.album || 'Tu colección'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenSongMenu(currentSong)}
          aria-label="Más opciones"
          className="p-2 -mr-2 text-white/90 hover:text-white active:scale-90 transition"
        >
          <MoreHorizontal className="w-6 h-6" />
        </button>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col justify-between px-6 pb-6 pt-2 max-w-md mx-auto w-full min-h-0">
        {/* Artwork */}
        <div
          className="flex-1 flex items-center justify-center min-h-0 py-3"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <CoverArt
            id={currentSong.coverArt}
            alt={currentSong.title}
            size={800}
            rounded="rounded-xl"
            className="w-full max-w-[340px] aspect-square shadow-2xl shadow-black/70"
          />
        </div>

        {/* Song info + controls */}
        <div className="shrink-0 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => {
                  if (currentSong.albumId) {
                    setNowPlayingOpen(false);
                    onNavigate({ view: 'album', id: currentSong.albumId });
                  }
                }}
                className="text-left w-full"
              >
                <h2 className="text-[22px] font-bold tracking-tight truncate leading-tight">
                  {currentSong.title}
                </h2>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (currentSong.artistId) {
                    setNowPlayingOpen(false);
                    onNavigate({ view: 'artist', id: currentSong.artistId });
                  }
                }}
                className="text-left w-full mt-1"
              >
                <p className="text-[15px] text-[#b3b3b3] truncate">
                  {currentSong.artist || 'Artista desconocido'}
                </p>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void toggleStarSong(currentSong)}
              aria-label={starred ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              className="p-2 -mr-2 active:scale-90 transition shrink-0"
            >
              <Heart
                className={`w-7 h-7 ${
                  starred ? 'fill-[#1ed760] text-[#1ed760]' : 'text-white/80'
                }`}
              />
            </button>
          </div>

          {error && (
            <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 text-center">
              {error}
            </p>
          )}

          {/* Seek bar */}
          <div>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.5}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Progreso de reproducción"
              className="seek-slider w-full block"
              style={{
                background: `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.22) ${pct}%)`,
                height: '4px',
                borderRadius: '9999px',
              }}
            />
            <div className="flex items-center justify-between text-[12px] text-[#a7a7a7] tabular-nums mt-2">
              <span>{formatTime(currentTime)}</span>
              {currentSong.suffix && (
                <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-white/70 font-semibold">
                  {currentSong.suffix}
                </span>
              )}
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Primary controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Aleatorio"
              className={`p-2 active:scale-90 transition ${
                shuffle ? 'text-[#1ed760]' : 'text-white/70'
              }`}
            >
              <Shuffle className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={prev}
              aria-label="Anterior"
              className="p-2 text-white active:scale-90 transition"
            >
              <SkipBack className="w-9 h-9 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              className="w-18 h-18 rounded-full bg-white text-[#0a0a0a] flex items-center justify-center shadow-lg active:scale-95 transition"
            >
              {isBuffering ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-8 h-8 fill-current" />
              ) : (
                <Play className="w-8 h-8 fill-current ml-1" />
              )}
            </button>

            <button
              type="button"
              onClick={next}
              aria-label="Siguiente"
              className="p-2 text-white active:scale-90 transition"
            >
              <SkipForward className="w-9 h-9 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label="Repetir"
              className={`p-2 active:scale-90 transition ${
                repeat !== 'off' ? 'text-[#1ed760]' : 'text-white/70'
              }`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="w-6 h-6" />
              ) : (
                <Repeat className="w-6 h-6" />
              )}
            </button>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              className="flex items-center gap-2 text-sm text-[#d4d4d4] hover:text-white px-3 py-2 rounded-full bg-white/10 active:scale-95 transition"
            >
              <ListMusic className="w-4 h-4" />
              <span>Cola</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
