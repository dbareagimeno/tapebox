import type { ReactNode } from 'react';
import { MoreVertical } from 'lucide-react';
import { albumsLabel, songsLabel } from '../domain/format';
import type { Album, Artist, Playlist } from '../domain/types';
import { useAuth } from '../state/AuthContext';
import { useNavigation } from '../state/NavigationContext';
import { CoverArt } from './CoverArt';

export const GRID = 'grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5';
/** Scrolls sideways on phones and is a grid on larger screens. */
export const SHELF =
  'no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-4 md:px-0 lg:grid-cols-5 [&>*]:w-36 [&>*]:shrink-0 md:[&>*]:w-auto';

function Card({
  coverArt,
  title,
  subtitle,
  onClick,
  action,
}: {
  coverArt: string | undefined;
  title: string;
  subtitle: string;
  onClick: () => void;
  action?: ReactNode;
}) {
  return (
    <div className="group relative min-w-0">
      <button type="button" onClick={onClick} className="block w-full text-left">
        <CoverArt
          id={coverArt}
          alt=""
          size={400}
          rounded="rounded-lg"
          className="aspect-square w-full shadow-md shadow-black/40 transition-transform group-hover:scale-[1.02]"
        />
        <span className={`mt-2 block truncate text-sm font-semibold ${action ? 'pr-7' : ''}`}>
          {title}
        </span>
        <span className={`mt-0.5 block truncate text-xs text-muted ${action ? 'pr-7' : ''}`}>
          {subtitle}
        </span>
      </button>
      {action}
    </div>
  );
}

export function AlbumCard({
  album,
  subtitle = album.artist ?? 'Artista desconocido',
}: {
  album: Album;
  subtitle?: string;
}) {
  const { navigate, openMenu } = useNavigation();
  return (
    <Card
      coverArt={album.coverArt}
      title={album.name}
      subtitle={subtitle}
      onClick={() => navigate({ view: 'album', id: album.id })}
      action={
        <button
          type="button"
          onClick={() => openMenu({ kind: 'album', album })}
          aria-label={`Más opciones de ${album.name}`}
          className="absolute -right-1.5 bottom-0 p-2 text-muted hover:text-white"
        >
          <MoreVertical className="h-[18px] w-[18px]" />
        </button>
      }
    />
  );
}

/** Songs, and who made it if it is someone else's. */
function usePlaylistSubtitle(playlist: Playlist): string {
  const { session } = useAuth();
  const { owner, songCount } = playlist;
  const isOwn = !owner || owner === session?.username;
  if (!isOwn) return `${songsLabel(songCount)} • de ${owner}`;
  return playlist.public ? `${songsLabel(songCount)} • compartida` : songsLabel(songCount);
}

export function PlaylistCard({ playlist }: { playlist: Playlist }) {
  const { navigate } = useNavigation();
  return (
    <Card
      coverArt={playlist.coverArt}
      title={playlist.name}
      subtitle={usePlaylistSubtitle(playlist)}
      onClick={() => navigate({ view: 'playlist', id: playlist.id })}
    />
  );
}

function MediaRow({
  coverArt,
  title,
  subtitle,
  round = false,
  onClick,
}: {
  coverArt: string | undefined;
  title: string;
  subtitle: string;
  round?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3.5 rounded-xl px-2 py-2 text-left hover:bg-white/5 active:bg-white/10"
    >
      <CoverArt
        id={coverArt}
        alt=""
        size={160}
        rounded={round ? 'rounded-full' : 'rounded-lg'}
        className="h-14 w-14 shrink-0"
      />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted">{subtitle}</span>
      </span>
    </button>
  );
}

export function ArtistRow({ artist }: { artist: Artist }) {
  const { navigate } = useNavigation();
  return (
    <MediaRow
      coverArt={artist.coverArt}
      title={artist.name}
      subtitle={artist.albumCount ? albumsLabel(artist.albumCount) : 'Artista'}
      round
      onClick={() => navigate({ view: 'artist', id: artist.id })}
    />
  );
}

export function PlaylistRow({ playlist }: { playlist: Playlist }) {
  const { navigate } = useNavigation();
  return (
    <MediaRow
      coverArt={playlist.coverArt}
      title={playlist.name}
      subtitle={usePlaylistSubtitle(playlist)}
      onClick={() => navigate({ view: 'playlist', id: playlist.id })}
    />
  );
}
