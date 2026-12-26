import { useState } from 'react';
import { Disc3 } from 'lucide-react';
import { coverArtUrl } from '../api/subsonic';
import { useAuth } from '../context/AuthContext';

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
        className={`flex items-center justify-center bg-[#242424] text-[#6a6a6a] ${rounded} ${className}`}
        aria-label={alt}
      >
        <Disc3 className="w-1/3 h-1/3 max-w-14 max-h-14 opacity-70" />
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
      className={`object-cover bg-[#1c1c1c] ${rounded} ${className}`}
    />
  );
}
