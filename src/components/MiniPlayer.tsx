import { ListMusic, MicVocal, Moon } from 'lucide-react';
import { formatTime } from '../domain/format';
import type { Song } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { usePlaybackProgress, usePlayer } from '../state/PlayerContext';
import { useIsDesktop } from '../state/useIsDesktop';
import { CoverArt } from './CoverArt';
import { FavoriteButton } from './FavoriteButton';
import { PlayButton, SeekSlider, Transport } from './PlayerControls';
import { VolumeControl } from './VolumeControl';
import { useSwipe } from './useSwipe';

function SongSummary({ song, className }: { song: Song; className: string }) {
  const { openOverlay } = useNavigation();
  return (
    <button
      type="button"
      onClick={() => openOverlay('player')}
      aria-label={`Abrir reproductor: ${song.title}`}
      className={`flex min-w-0 items-center gap-3 text-left ${className}`}
    >
      <CoverArt
        id={song.coverArt}
        alt=""
        size={120}
        className="h-11 w-11 shrink-0 rounded-md md:h-13 md:w-13"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm leading-tight font-semibold">{song.title}</p>
        <p className="mt-0.5 truncate text-xs leading-tight text-muted">
          {song.artist ?? 'Artista desconocido'}
        </p>
      </div>
    </button>
  );
}

/** Floats above the bottom navigation. Swiping it sideways changes the song. */
function MobileBar({ song }: { song: Song }) {
  const { next, prev } = usePlayer();
  const { currentTime, duration } = usePlaybackProgress();
  const swipe = useSwipe({ onLeft: next, onRight: prev });
  const percent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  return (
    <div
      className="fixed right-2 left-2 z-30 touch-pan-y overflow-hidden rounded-xl border border-white/10 bg-surface-hover/95 shadow-xl shadow-black/50"
      style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px) + 0.35rem)' }}
      {...swipe}
    >
      <div className="flex items-center gap-3 px-2.5 py-2">
        <SongSummary song={song} className="flex-1" />
        <FavoriteButton kind="song" id={song.id} />
        <PlayButton className="p-2 text-white transition active:scale-90" iconClass="w-6 h-6" />
      </div>
      <div className="h-[2px] w-full bg-white/15">
        <div
          className="h-full bg-white transition-[width] duration-200 ease-linear"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

/** Apart, as it is the only thing in the bar that changes several times a second. */
function DesktopProgress() {
  const { currentTime, duration } = usePlaybackProgress();
  return (
    <div className="flex w-full items-center gap-2 text-[11px] text-muted tabular-nums">
      <span className="w-9 text-right">{formatTime(currentTime)}</span>
      <SeekSlider className="flex-1" />
      <span className="w-9">{formatTime(duration)}</span>
    </div>
  );
}

function DesktopBar({ song }: { song: Song }) {
  const { openOverlay, setShowLyrics } = useNavigation();
  const { sleep } = usePlayer();
  return (
    <div className="fixed right-0 bottom-0 left-0 z-30 flex h-20 items-center justify-between gap-4 border-t border-white/10 bg-bg/95 px-4">
      <SongSummary song={song} className="w-72 transition hover:opacity-90" />

      <div className="flex max-w-xl flex-1 flex-col gap-1">
        <Transport size="small" />
        <DesktopProgress />
      </div>

      <div className="flex w-72 items-center justify-end">
        <FavoriteButton kind="song" id={song.id} />
        <button
          type="button"
          onClick={() => {
            setShowLyrics(true);
            openOverlay('player');
          }}
          aria-label="Letra"
          className="p-2 text-muted transition hover:text-white"
        >
          <MicVocal className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => openOverlay('sleep')}
          aria-label="Temporizador de apagado"
          className={`p-2 transition hover:text-white ${sleep ? 'text-accent' : 'text-muted'}`}
        >
          <Moon className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => openOverlay('queue')}
          aria-label="Cola de reproducción"
          className="p-2 text-muted transition hover:text-white"
        >
          <ListMusic className="h-5 w-5" />
        </button>
        <VolumeControl />
      </div>
    </div>
  );
}

export function MiniPlayer() {
  const { currentSong } = usePlayer();
  const isDesktop = useIsDesktop();
  if (!currentSong) return null;
  return isDesktop ? <DesktopBar song={currentSong} /> : <MobileBar song={currentSong} />;
}
