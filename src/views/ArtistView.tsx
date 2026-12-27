import { useState } from 'react';
import { MoreVertical } from 'lucide-react';
import { getArtist, getArtistInfo, getArtistSongs, getTopSongs } from '../api/library';
import { AlbumCard, ArtistCard, GRID, SHELF } from '../components/Cards';
import { DetailHeader } from '../components/DetailHeader';
import { FavoriteButton } from '../components/FavoriteButton';
import { DetailStatus } from '../components/LoadStatus';
import { SongList } from '../components/SongList';
import { byReleaseYear } from '../domain/artists';
import { albumsLabel, songsLabel } from '../domain/format';
import type { Artist } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { useLoad } from '../state/useLoad';

const FEW_SONGS = 5;

/** Only if the server knows them, which takes an outside source such as Last.fm. */
function TopSongs({ artist }: { artist: Artist }) {
  const { playQueue } = usePlayerEngine();
  const [showsAll, setShowsAll] = useState(false);
  const { data: songs = [] } = useLoad(
    `top-songs:${artist.id}`,
    (s) => getTopSongs(s, artist.name),
    {
      keep: true,
    },
  );
  if (songs.length === 0) return null;
  return (
    <section>
      <h2 className="px-4 text-lg font-bold">Canciones populares</h2>
      <SongList
        songs={showsAll ? songs : songs.slice(0, FEW_SONGS)}
        onPlay={(index) => playQueue(songs, index)}
      />
      {songs.length > FEW_SONGS && (
        <button
          type="button"
          onClick={() => setShowsAll(!showsAll)}
          className="px-4 py-2 text-sm font-semibold text-muted hover:text-white"
        >
          {showsAll ? 'Ver menos' : 'Ver más'}
        </button>
      )}
    </section>
  );
}

function SimilarArtists({ id }: { id: string }) {
  const { data } = useLoad(`artist-info:${id}`, (s) => getArtistInfo(s, id), { keep: true });
  if (!data || data.similarArtists.length === 0) return null;
  return (
    <section className="px-4">
      <h2 className="mb-3 text-lg font-bold">Artistas similares</h2>
      <div className={SHELF}>
        {data.similarArtists.map((artist) => (
          <ArtistCard key={artist.id} artist={artist} />
        ))}
      </div>
    </section>
  );
}

export function ArtistView({ id }: { id: string }) {
  const { goBack, openMenu } = useNavigation();
  const { data: artist, failed, reload } = useLoad(`artist:${id}`, (s) => getArtist(s, id));
  // Loaded beforehand: browsers only allow sound right after the tap
  const { data: songs } = useLoad(`artist-songs:${id}`, (s) => getArtistSongs(s, id), {
    keep: true,
  });

  if (!artist) return <DetailStatus failed={failed} onRetry={reload} onBack={goBack} />;

  const albums = byReleaseYear(artist.album ?? []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <DetailHeader
        coverArt={artist.coverArt}
        title={artist.name}
        roundCover
        songs={songs}
        playLabel="Reproducir artista"
        actions={
          <>
            <FavoriteButton kind="artist" id={artist.id} iconClass="w-6 h-6" />
            <button
              type="button"
              onClick={() => openMenu({ kind: 'artist', artist })}
              aria-label="Más opciones del artista"
              className="-mr-2 p-2 text-muted hover:text-white"
            >
              <MoreVertical className="h-6 w-6" />
            </button>
          </>
        }
      >
        <p className="mt-1 text-xs text-muted">
          {[albumsLabel(albums.length), songs && songsLabel(songs.length)]
            .filter(Boolean)
            .join(' • ')}
        </p>
      </DetailHeader>
      <TopSongs artist={artist} />
      <section className="px-4">
        <h2 className="mb-3 text-lg font-bold">Discografía</h2>
        <div className={GRID}>
          {albums.map((album) => (
            <AlbumCard
              key={album.id}
              album={album}
              subtitle={album.year ? String(album.year) : songsLabel(album.songCount)}
            />
          ))}
        </div>
      </section>
      <SimilarArtists id={id} />
    </div>
  );
}
