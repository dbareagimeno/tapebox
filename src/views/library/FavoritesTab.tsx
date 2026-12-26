import { useEffect } from 'react';
import { Heart, Play } from 'lucide-react';
import { getStarred } from '../../api/library';
import { AlbumCard, SHELF } from '../../components/Cards';
import { LoadStatus } from '../../components/LoadStatus';
import { SongList } from '../../components/SongList';
import { songsLabel } from '../../domain/format';
import { useFavorites } from '../../state/FavoritesContext';
import { usePlayerEngine } from '../../state/PlayerContext';
import { useLoad } from '../../state/useLoad';

export function FavoritesTab() {
  const { playQueue } = usePlayerEngine();
  const { refreshFavorites } = useFavorites();
  const { data, failed, reload } = useLoad('favorites', getStarred);
  useEffect(() => {
    void refreshFavorites();
  }, [refreshFavorites]);

  if (!data) return <LoadStatus failed={failed} onRetry={reload} />;
  const { songs, albums } = data;

  if (songs.length + albums.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted">
        Pulsa el corazón en cualquier canción o álbum para guardarlo aquí.
      </p>
    );
  }
  return (
    <div className="space-y-6">
      {albums.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Álbumes</h2>
          <div className={SHELF}>
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}
      {songs.length > 0 && (
        <section>
          <div className="mb-1 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-accent">
                <Heart className="h-6 w-6 fill-white text-white" />
              </div>
              <div>
                <h2 className="text-base font-bold">Canciones favoritas</h2>
                <p className="text-xs text-muted">{songsLabel(songs.length)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => playQueue(songs)}
              aria-label="Reproducir favoritos"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-bg shadow-md transition active:scale-95"
            >
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </button>
          </div>
          <div className="-mx-4">
            <SongList songs={songs} onPlay={(index) => playQueue(songs, index)} />
          </div>
        </section>
      )}
    </div>
  );
}
