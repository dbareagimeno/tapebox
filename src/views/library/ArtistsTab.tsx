import { getArtists } from '../../api/library';
import { ArtistRow } from '../../components/Cards';
import { LoadStatus } from '../../components/LoadStatus';
import { useLoad } from '../../state/useLoad';

export function ArtistsTab() {
  const { data: artists, failed, reload } = useLoad('artists', getArtists);
  if (!artists) return <LoadStatus failed={failed} onRetry={reload} />;
  return (
    <div className="space-y-1.5">
      {artists.map((artist) => (
        <ArtistRow key={artist.id} artist={artist} />
      ))}
    </div>
  );
}
