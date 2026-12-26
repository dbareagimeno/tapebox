import { useState } from 'react';
import { Disc3 } from 'lucide-react';
import { coverArtUrl } from '../api/media';
import { useAuth } from '../state/AuthContext';

interface CoverArtProps {
  id?: string;
  alt: string;
  size?: number;
  className?: string;
  rounded?: string;
}

export function CoverArt({
  id,
  alt,
  size = 500,
  className = '',
  rounded = 'rounded-md',
}: CoverArtProps) {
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
