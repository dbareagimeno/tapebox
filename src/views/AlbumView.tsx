import { ArrowLeft, Play, Shuffle } from 'lucide-react';
import { getAlbum } from '../api/subsonic';
import { CoverArt } from '../components/CoverArt';
import { DetailStatus } from '../components/LoadStatus';
import { SongRow } from '../components/SongRow';
import { usePlayer } from '../context/PlayerContext';
import { useLoad } from '../hooks/useLoad';
import type { Route, Song } from '../types';
import { formatTotalDuration } from '../utils/format';

interface AlbumViewProps {
  id: string;
  onBack: () => void;
  onNavigate: (route: Route) => void;
  onOpenSongMenu: (song: Song) => void;
}

export function AlbumView({
  id,
  onBack,
  onNavigate,
  onOpenSongMenu,
}: AlbumViewProps) {
  const { playQueue, shuffleQueue } = usePlayer();
  const { data: album, failed, reload } = useLoad(`album:${id}`, (s) => getAlbum(s, id));

  if (!album) return <DetailStatus failed={failed} onRetry={reload} onBack={onBack} />;

  const songs = album.song ?? [];

  return (
    <div className="pb-8 max-w-4xl mx-auto">
      <div className="bg-gradient-to-b from-[#2b302d] via-[#171918] to-[#0a0a0a] px-4 pt-3 pb-5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          className="p-2 -ml-2 rounded-full text-white/90 hover:bg-white/10"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end gap-5 mt-2">
          <CoverArt
            id={album.coverArt}
            alt={album.name}
            size={600}
            rounded="rounded-lg"
            className="w-52 h-52 sm:w-48 sm:h-48 mx-auto sm:mx-0 shadow-2xl shadow-black/60 shrink-0"
          />

          <div className="min-w-0 flex-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
              {album.name}
            </h1>
            <button
              type="button"
              onClick={() => {
                if (album.artistId) onNavigate({ view: 'artist', id: album.artistId });
              }}
              className="text-sm font-semibold text-white/90 hover:underline mt-1.5 inline-block"
            >
              {album.artist || 'Artista desconocido'}
            </button>
            <p className="text-xs text-[#a7a7a7] mt-1">
              {[
                album.year,
                `${album.songCount} ${album.songCount === 1 ? 'pista' : 'pistas'}`,
                formatTotalDuration(album.duration),
              ]
                .filter(Boolean)
                .join(' • ')}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-5">
          <button
            type="button"
            onClick={() => shuffleQueue(songs)}
            aria-label="Reproducir en aleatorio"
            className="p-3 rounded-full bg-white/10 hover:bg-white/15 text-[#1ed760] active:scale-95 transition"
          >
            <Shuffle className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => playQueue(songs)}
            aria-label="Reproducir álbum"
            className="w-14 h-14 rounded-full bg-[#1ed760] hover:bg-[#3be477] text-[#0a0a0a] flex items-center justify-center shadow-lg active:scale-95 transition"
          >
            <Play className="w-6 h-6 fill-current ml-0.5" />
          </button>
        </div>
      </div>

      <div className="mt-1">
        {songs.map((song, idx) => (
          <SongRow
            key={song.id}
            song={song}
            index={idx}
            showCover={false}
            showTrackNumber
            onPlay={() => playQueue(songs, idx)}
            onOpenMenu={onOpenSongMenu}
          />
        ))}
      </div>
    </div>
  );
}
