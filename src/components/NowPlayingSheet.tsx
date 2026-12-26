import { useEffect, useRef, type TouchEvent } from 'react';
import { ChevronDown, ListMusic, Moon, MoreHorizontal } from 'lucide-react';
import { formatTime } from '../domain/format';
import type { Song } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { usePlaybackProgress, usePlayer } from '../state/PlayerContext';
import { useSleepLabel } from '../state/useSleepLabel';
import { CoverArt } from './CoverArt';
import { FavoriteButton } from './FavoriteButton';
import { SeekSlider, Transport } from './PlayerControls';

const SWIPE_TO_CLOSE_PX = 90;

function useSwipeDown(onSwipe: () => void) {
  const startY = useRef<number | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => {
      startY.current = e.touches[0]?.clientY ?? null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const endY = e.changedTouches[0]?.clientY;
      if (
        startY.current !== null &&
        endY !== undefined &&
        endY - startY.current > SWIPE_TO_CLOSE_PX
      ) {
        onSwipe();
      }
      startY.current = null;
    },
  };
}

function SongTitle({ song }: { song: Song }) {
  const { navigate } = useNavigation();
  const { albumId, artistId } = song;
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0 flex-1">
        <button
          type="button"
          disabled={!albumId}
          onClick={() => albumId && navigate({ view: 'album', id: albumId })}
          className="block w-full truncate text-left text-[22px] leading-tight font-bold tracking-tight"
        >
          {song.title}
        </button>
        <button
          type="button"
          disabled={!artistId}
          onClick={() => artistId && navigate({ view: 'artist', id: artistId })}
          className="mt-1 block w-full truncate text-left text-[15px] text-muted"
        >
          {song.artist ?? 'Artista desconocido'}
        </button>
      </div>
      <FavoriteButton kind="song" id={song.id} iconClass="w-7 h-7" className="-mr-2 p-2" />
    </div>
  );
}

function TimeRow({ song }: { song: Song }) {
  const { quality } = usePlayer();
  const { currentTime, duration } = usePlaybackProgress();
  const format = quality === 'saver' ? 'Ahorro' : song.suffix;
  return (
    <div>
      <SeekSlider className="w-full" />
      <div className="mt-2 flex items-center justify-between text-[12px] text-muted tabular-nums">
        <span>{formatTime(currentTime)}</span>
        {format && (
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-white/70 uppercase">
            {format}
          </span>
        )}
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}

function FooterActions() {
  const { openOverlay } = useNavigation();
  const sleep = useSleepLabel();
  const pill =
    'flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-sm transition active:scale-95';
  return (
    <div className="flex items-center justify-between pt-1">
      <button
        type="button"
        onClick={() => openOverlay('sleep')}
        aria-label="Temporizador de apagado"
        className={`${pill} ${sleep ? 'text-accent' : 'text-white/80'}`}
      >
        <Moon className="h-4 w-4" />
        {sleep && <span>{sleep}</span>}
      </button>
      <button
        type="button"
        onClick={() => openOverlay('queue')}
        className={`${pill} text-white/80 hover:text-white`}
      >
        <ListMusic className="h-4 w-4" />
        <span>Cola</span>
      </button>
    </div>
  );
}

export function NowPlayingSheet() {
  const { closeOverlay, openMenu } = useNavigation();
  const { currentSong, error } = usePlayer();
  const close = () => closeOverlay('player');
  const swipe = useSwipeDown(close);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeOverlay('player');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeOverlay]);

  if (!currentSong) return null;

  return (
    <div
      className="safe-top safe-bottom fixed inset-0 z-40 flex flex-col overflow-hidden bg-gradient-to-b from-[#2b312d] via-[#141514] to-bg"
      role="dialog"
      aria-modal="true"
      aria-label="Ahora sonando"
    >
      <div className="flex shrink-0 items-center justify-between px-4 pt-3 pb-2" {...swipe}>
        <button
          type="button"
          onClick={close}
          aria-label="Cerrar reproductor"
          className="-ml-2 p-2 text-white/90 transition hover:text-white active:scale-90"
        >
          <ChevronDown className="h-7 w-7" />
        </button>
        <div className="min-w-0 px-2 text-center">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-white/60 uppercase">
            Reproduciendo desde
          </p>
          <p className="mt-0.5 truncate text-xs font-semibold text-white/95">
            {currentSong.album ?? 'Tu colección'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openMenu({ kind: 'song', song: currentSong })}
          aria-label="Más opciones"
          className="-mr-2 p-2 text-white/90 transition hover:text-white active:scale-90"
        >
          <MoreHorizontal className="h-6 w-6" />
        </button>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col justify-between px-6 pt-2 pb-6">
        <div
          className="@container-[size] my-3 flex min-h-0 flex-1 items-center justify-center"
          {...swipe}
        >
          <CoverArt
            id={currentSong.coverArt}
            alt={currentSong.title}
            size={800}
            rounded="rounded-xl"
            className="aspect-square w-[min(100cqw,100cqh,340px)] shadow-2xl shadow-black/70"
          />
        </div>
        <div className="shrink-0 space-y-5">
          <SongTitle song={currentSong} />
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-300"
            >
              {error}
            </p>
          )}
          <TimeRow song={currentSong} />
          <Transport size="large" />
          <FooterActions />
        </div>
      </div>
    </div>
  );
}
