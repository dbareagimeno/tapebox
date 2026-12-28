import { useState } from 'react';
import { Disc3 } from 'lucide-react';
import { coverArtUrl } from '../api/media';
import { useAuth } from '../state/AuthContext';

/**
 * Rows, cards and the player. Each size is another download, and another image
 * in memory, so there are only these.
 */
type CoverSize = 120 | 300 | 600;

interface CoverArtProps {
  id?: string;
  alt: string;
  size: CoverSize;
  className?: string;
  rounded?: string;
}

export function CoverArt({ id, alt, size, className = '', rounded = 'rounded-md' }: CoverArtProps) {
  const { session } = useAuth();
  const [failedId, setFailedId] = useState<string | null>(null);

  const src = session && id && failedId !== id ? coverArtUrl(session, id, size) : undefined;

  if (!src) {
    return (
      <div
        className={`flex items-center justify-center bg-surface-active text-muted ${rounded} ${className}`}
        {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
      >
        <Disc3 className="h-1/3 max-h-14 w-1/3 max-w-14 opacity-70" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedId(id ?? null)}
      className={`bg-surface-hover object-cover ${rounded} ${className}`}
    />
  );
}

/**
 * The colors of a cover, blurred, behind everything else. The parent needs
 * `relative isolate` so it stays behind its content.
 */
export function CoverBackdrop({ coverArt }: { coverArt: string | undefined }) {
  if (!coverArt) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* The small size, already loaded for the lists and the mini player */}
      {/* Twice the blur past each edge, where it would fade */}
      <div className="absolute -inset-12">
        <CoverArt
          id={coverArt}
          alt=""
          size={120}
          rounded="rounded-none"
          className="h-full w-full opacity-40 blur-xl"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-bg/60 to-bg" />
    </div>
  );
}
