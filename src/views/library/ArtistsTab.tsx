import { getArtists } from '../../api/library';
import { ArtistRow } from '../../components/Cards';
import { LoadStatus } from '../../components/LoadStatus';
import { useLoad } from '../../state/useLoad';

export function ArtistsTab() {
  const { data: artists, failed, reload } = useLoad('artists', getArtists);
  if (!artists) return <LoadStatus failed={failed} onRetry={reload} />;
  if (artists.length === 0) {
    return <p className="py-12 text-center text-sm text-muted">Aún no hay artistas.</p>;
  }
  return (
    <div className="space-y-1.5">
      {artists.map((artist) => (
        <ArtistRow key={artist.id} artist={artist} />
      ))}
    </div>
  );
}
