import { MoreVertical } from 'lucide-react';
import { getAlbum } from '../api/library';
import { DetailHeader } from '../components/DetailHeader';
import { FavoriteButton } from '../components/FavoriteButton';
import { DetailStatus } from '../components/LoadStatus';
import { SongList } from '../components/SongList';
import { formatTotalDuration, songsLabel } from '../domain/format';
import { discStarts } from '../domain/library';
import { useNavigation } from '../state/NavigationContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { useLoad } from '../state/useLoad';

export function AlbumView({ id }: { id: string }) {
  const { goBack, navigate, openMenu } = useNavigation();
  const { playQueue } = usePlayerEngine();
  const { data: album, failed, reload } = useLoad(`album:${id}`, (s) => getAlbum(s, id));

  if (!album) return <DetailStatus failed={failed} onRetry={reload} onBack={goBack} />;

  const songs = album.song ?? [];
  const discs = [...discStarts(songs)].map(([index, disc]) => [index, `Disco ${disc}`] as const);
  const { artistId } = album;
  const details = [album.year, songsLabel(album.songCount), formatTotalDuration(album.duration)];

  return (
    <div className="mx-auto max-w-4xl pb-8">
      <DetailHeader
        coverArt={album.coverArt}
        title={album.name}
        songs={songs}
        playLabel="Reproducir álbum"
        actions={
          <>
            <FavoriteButton kind="album" id={album.id} iconClass="w-6 h-6" />
            <button
              type="button"
              onClick={() => openMenu({ kind: 'album', album })}
              aria-label="Más opciones del álbum"
              className="-mr-2 p-2 text-muted hover:text-white"
            >
              <MoreVertical className="h-6 w-6" />
            </button>
          </>
        }
      >
        <button
          type="button"
          disabled={!artistId}
          onClick={() => artistId && navigate({ view: 'artist', id: artistId })}
          className="mt-1.5 inline-block text-sm font-semibold text-white/90 enabled:hover:underline"
        >
          {album.artist ?? 'Artista desconocido'}
        </button>
        <p className="mt-1 text-xs text-muted">{details.filter(Boolean).join(' • ')}</p>
      </DetailHeader>
      <SongList
        songs={songs}
        look="number"
        headings={new Map(discs)}
        onPlay={(index) => playQueue(songs, index)}
      />
    </div>
  );
}
