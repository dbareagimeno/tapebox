import { CheckCircle2, Circle, MoreVertical } from 'lucide-react';
import { formatTime } from '../domain/format';
import type { Song } from '../domain/types';
import { usePlayer } from '../state/PlayerContext';
import { CoverArt } from './CoverArt';
import { FavoriteButton } from './FavoriteButton';

export type SongRowStyle = 'cover' | 'number';

interface SongRowProps {
  song: Song;
  index: number;
  look: SongRowStyle;
  /** null outside selection mode. */
  selected: boolean | null;
  onClick: () => void;
  onOpenMenu: () => void;
}

function PlayingBars() {
  const bar = 'w-[3px] animate-pulse rounded-full bg-accent';
  return (
    <span className="inline-flex h-3.5 items-end justify-center gap-[2px]">
      <span className={`${bar} h-2`} />
      <span className={`${bar} h-3.5 [animation-delay:150ms]`} />
      <span className={`${bar} h-2.5 [animation-delay:300ms]`} />
    </span>
  );
}

function Leading({ song, index, look, selected }: Omit<SongRowProps, 'onClick' | 'onOpenMenu'>) {
  const { currentSong, isPlaying } = usePlayer();
  const isCurrent = currentSong?.id === song.id;
  if (selected !== null) {
    const Icon = selected ? CheckCircle2 : Circle;
    return <Icon className={`h-6 w-6 shrink-0 ${selected ? 'text-accent' : 'text-muted'}`} />;
  }
  if (look === 'cover') {
    return (
      <span className="relative h-12 w-12 shrink-0">
        <CoverArt id={song.coverArt} alt="" size={120} className="h-12 w-12" />
        {isCurrent && isPlaying && (
          <span className="absolute inset-0 flex items-center justify-center rounded-md bg-black/55">
            <PlayingBars />
          </span>
        )}
      </span>
    );
  }
  return (
    <span
      className={`w-6 shrink-0 text-center text-sm tabular-nums ${
        isCurrent ? 'font-semibold text-accent' : 'text-muted'
      }`}
    >
      {isCurrent && isPlaying ? <PlayingBars /> : (song.track ?? index + 1)}
    </span>
  );
}

export function SongRow({ song, index, look, selected, onClick, onOpenMenu }: SongRowProps) {
  const { currentSong } = usePlayer();
  const isCurrent = currentSong?.id === song.id;
  const subtitle = [song.artist ?? 'Artista desconocido', look === 'cover' && song.album]
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="flex items-center gap-3 rounded-lg px-4 py-2.5 transition-colors hover:bg-white/5 active:bg-white/10">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected ?? undefined}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <Leading song={song} index={index} look={look} selected={selected} />
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-[15px] leading-snug font-medium ${
              isCurrent ? 'text-accent' : 'text-white'
            }`}
          >
            {song.title}
          </span>
          <span className="mt-0.5 block truncate text-[13px] leading-snug text-muted">
            {subtitle}
          </span>
        </span>
      </button>
      {selected === null && (
        <FavoriteButton kind="song" id={song.id} iconClass="w-[18px] h-[18px]" />
      )}
      <span className="hidden w-10 shrink-0 text-right text-xs text-muted tabular-nums sm:inline">
        {formatTime(song.duration)}
      </span>
      {selected === null && (
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Más opciones"
          className="-mr-2 shrink-0 p-2 text-muted transition hover:text-white active:scale-90"
        >
          <MoreVertical className="h-[18px] w-[18px]" />
        </button>
      )}
    </div>
  );
}
