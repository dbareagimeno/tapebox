import type { ReactNode } from 'react';
import { ArrowLeft, Play, Shuffle } from 'lucide-react';
import type { Song } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { CoverArt, CoverBackdrop } from './CoverArt';

interface DetailHeaderProps {
  coverArt: string | undefined;
  title: string;
  /** Under the title. */
  children: ReactNode;
  /** Buttons at the top right. */
  actions?: ReactNode;
  roundCover?: boolean;
  /** What the play buttons play; undefined while loading. */
  songs: Song[] | undefined;
  playLabel: string;
}

/** Top of an album, artist or playlist. */
export function DetailHeader({
  coverArt,
  title,
  children,
  actions,
  roundCover = false,
  songs,
  playLabel,
}: DetailHeaderProps) {
  const { goBack } = useNavigation();
  const { playQueue, shuffleQueue } = usePlayerEngine();
  const isDisabled = !songs?.length;

  return (
    <div className="relative isolate overflow-hidden bg-gradient-to-b from-[#2b302d] via-[#171918] to-bg px-4 pt-3 pb-5">
      <CoverBackdrop coverArt={coverArt} />
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          aria-label="Volver"
          className="-ml-2 rounded-full p-2 text-white/90 hover:bg-white/10"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <div className="flex items-center gap-1">{actions}</div>
      </div>

      <div className="mt-2 flex flex-col gap-5 sm:flex-row sm:items-end">
        <CoverArt
          id={coverArt}
          alt={title}
          size={300}
          rounded={roundCover ? 'rounded-full' : 'rounded-lg'}
          className="mx-auto h-48 w-48 shrink-0 shadow-2xl shadow-black/60 sm:mx-0"
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl">{title}</h1>
          {children}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end gap-3">
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => songs && shuffleQueue(songs)}
          aria-label="Reproducir en aleatorio"
          className="rounded-full bg-white/10 p-3 text-accent transition hover:bg-white/15 active:scale-95 disabled:opacity-40"
        >
          <Shuffle className="h-5 w-5" />
        </button>
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => songs && playQueue(songs)}
          aria-label={playLabel}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-bg shadow-lg transition hover:bg-accent-hover active:scale-95 disabled:opacity-40"
        >
          <Play className="ml-0.5 h-6 w-6 fill-current" />
        </button>
      </div>
    </div>
  );
}
