import { getArtist, getArtistSongs } from '../api/library';
import { AlbumCard, GRID } from '../components/Cards';
import { DetailHeader } from '../components/DetailHeader';
import { DetailStatus } from '../components/LoadStatus';
import { byReleaseYear } from '../domain/artists';
import { albumsLabel, songsLabel } from '../domain/format';
import { useNavigation } from '../state/NavigationContext';
import { useLoad } from '../state/useLoad';

export function ArtistView({ id }: { id: string }) {
  const { goBack } = useNavigation();
  const { data: artist, failed, reload } = useLoad(`artist:${id}`, (s) => getArtist(s, id));
  // Loaded beforehand: browsers only allow sound right after the tap
  const { data: songs } = useLoad(`artist-songs:${id}`, (s) => getArtistSongs(s, id));

  if (!artist) return <DetailStatus failed={failed} onRetry={reload} onBack={goBack} />;

  const albums = byReleaseYear(artist.album ?? []);

  return (
    <div className="mx-auto max-w-5xl pb-8">
      <DetailHeader
        coverArt={artist.coverArt}
        title={artist.name}
        roundCover
        songs={songs}
        playLabel="Reproducir artista"
      >
        <p className="mt-1 text-xs text-muted">
          {[albumsLabel(albums.length), songs && songsLabel(songs.length)]
            .filter(Boolean)
            .join(' • ')}
        </p>
      </DetailHeader>
      <section className="mt-2 px-4">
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
    </div>
  );
}
