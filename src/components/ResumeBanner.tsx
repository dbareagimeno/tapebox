import { Play, X } from 'lucide-react';
import type { RemoteQueue } from '../domain/remoteQueue';
import { CoverArt } from './CoverArt';

interface ResumeBannerProps {
  offer: RemoteQueue;
  onAccept: () => void;
  onDismiss: () => void;
}

/** Offers to continue what was playing on another device. */
export function ResumeBanner({ offer, onAccept, onDismiss }: ResumeBannerProps) {
  const song = offer.songs[offer.index];
  if (!song) return null;
  return (
    <section
      aria-label="Seguir escuchando"
      className="mx-4 mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-surface-hover p-2.5"
    >
      <CoverArt id={song.coverArt} alt="" size={120} className="h-11 w-11 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">Seguir donde lo dejaste en otro dispositivo</p>
        <p className="truncate text-sm font-semibold">{song.title}</p>
      </div>
      <button
        type="button"
        onClick={onAccept}
        aria-label={`Seguir con ${song.title}`}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-bg"
      >
        <Play className="ml-0.5 h-5 w-5 fill-current" />
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Descartar"
        className="shrink-0 p-1.5 text-muted hover:text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </section>
  );
}
