import { Heart, MoreVertical } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import type { Song } from '../types';
import { formatTime } from '../utils/format';
import { CoverArt } from './CoverArt';

interface SongRowProps {
  song: Song;
  index?: number;
  showCover?: boolean;
  showTrackNumber?: boolean;
  onPlay: () => void;
  onOpenMenu: (song: Song) => void;
}

export function SongRow({
  song,
  index,
  showCover = true,
  showTrackNumber = false,
  onPlay,
  onOpenMenu,
}: SongRowProps) {
  const { currentSong, isPlaying, isSongStarred, toggleStarSong } = usePlayer();
  const active = currentSong?.id === song.id;
  const starred = isSongStarred(song);

  return (
    <div className="flex items-center gap-3 px-4 py-2.5 active:bg-white/10 hover:bg-white/5 transition-colors rounded-lg">
      <button
        type="button"
        onClick={onPlay}
        className="flex items-center gap-3 flex-1 min-w-0 text-left"
      >
        {showTrackNumber ? (
          <div className="w-6 text-center text-sm tabular-nums shrink-0">
            {active && isPlaying ? (
              <span className="inline-flex items-end gap-[2px] h-3.5 justify-center">
                <span className="w-[3px] h-2 bg-[#1ed760] rounded-full animate-pulse" />
                <span className="w-[3px] h-3.5 bg-[#1ed760] rounded-full animate-pulse [animation-delay:150ms]" />
                <span className="w-[3px] h-2.5 bg-[#1ed760] rounded-full animate-pulse [animation-delay:300ms]" />
              </span>
            ) : (
              <span className={active ? 'text-[#1ed760] font-semibold' : 'text-[#a7a7a7]'}>
                {song.track ?? (index !== undefined ? index + 1 : '•')}
              </span>
            )}
          </div>
        ) : showCover ? (
          <CoverArt
            id={song.coverArt}
            alt={song.title}
            size={120}
            className="w-12 h-12 shrink-0"
          />
        ) : null}

        <div className="min-w-0 flex-1">
          <p
            className={`text-[15px] font-medium truncate leading-snug ${
              active ? 'text-[#1ed760]' : 'text-white'
            }`}
          >
            {song.title}
          </p>
          <p className="text-[13px] text-[#a7a7a7] truncate leading-snug mt-0.5">
            {song.artist || 'Artista desconocido'}
            {song.album && showCover ? ` • ${song.album}` : ''}
          </p>
        </div>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void toggleStarSong(song);
        }}
        aria-label={starred ? 'Quitar de favoritos' : 'Añadir a favoritos'}
        className="p-2 shrink-0 text-[#a7a7a7] hover:text-white active:scale-90 transition"
      >
        <Heart
          className={`w-[18px] h-[18px] ${
            starred ? 'fill-[#1ed760] text-[#1ed760]' : ''
          }`}
        />
      </button>

      <span className="hidden sm:inline text-xs text-[#8a8a8a] tabular-nums w-10 text-right shrink-0">
        {formatTime(song.duration)}
      </span>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenMenu(song);
        }}
        aria-label="Más opciones"
        className="p-2 -mr-2 shrink-0 text-[#a7a7a7] hover:text-white active:scale-90 transition"
      >
        <MoreVertical className="w-[18px] h-[18px]" />
      </button>
    </div>
  );
}
