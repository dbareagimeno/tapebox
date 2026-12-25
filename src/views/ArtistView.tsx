import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { getArtist } from '../api/subsonic';
import { CoverArt } from '../components/CoverArt';
import { useAuth } from '../context/AuthContext';
import type { Artist, Route } from '../types';

interface ArtistViewProps {
  id: string;
  onBack: () => void;
  onNavigate: (route: Route) => void;
}

export function ArtistView({ id, onBack, onNavigate }: ArtistViewProps) {
  const { session } = useAuth();
  const [artist, setArtist] = useState<Artist | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    getArtist(session, id)
      .then((a) => {
        if (active) setArtist(a);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session, id]);

  if (loading) {
    return (
      <div className="px-4 pt-4">
        <button type="button" onClick={onBack} aria-label="Volver" className="p-2 -ml-2">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="h-44 rounded-xl bg-white/5 animate-pulse mt-4" />
      </div>
    );
  }

  if (!artist) {
    return <p className="px-4 pt-6 text-center text-[#a7a7a7]">No se encontró el artista.</p>;
  }

  const albums = artist.album ?? [];

  return (
    <div className="pb-8 max-w-5xl mx-auto">
      <div className="bg-gradient-to-b from-[#2b302d] via-[#151716] to-[#0a0a0a] px-4 pt-3 pb-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          className="p-2 -ml-2 rounded-full text-white/90 hover:bg-white/10"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-4 mt-3">
          <CoverArt
            id={artist.coverArt}
            alt={artist.name}
            size={400}
            rounded="rounded-full"
            className="w-24 h-24 shrink-0 shadow-xl shadow-black/50"
          />
          <div>
            <p className="text-xs uppercase tracking-wider text-[#a7a7a7] font-semibold">
              Artista
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              {artist.name}
            </h1>
            <p className="text-xs text-[#a7a7a7] mt-1">
              {albums.length} {albums.length === 1 ? 'álbum' : 'álbumes'}
            </p>
          </div>
        </div>
      </div>

      <section className="px-4 mt-2">
        <h2 className="text-lg font-bold mb-3">Discografía</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
          {albums.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => onNavigate({ view: 'album', id: album.id })}
              className="text-left group"
            >
              <CoverArt
                id={album.coverArt}
                alt={album.name}
                size={400}
                rounded="rounded-lg"
                className="w-full aspect-square group-hover:scale-[1.02] transition-transform"
              />
              <p className="text-sm font-semibold truncate mt-2">{album.name}</p>
              <p className="text-xs text-[#a7a7a7] mt-0.5">
                {album.year || `${album.songCount} pistas`}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
