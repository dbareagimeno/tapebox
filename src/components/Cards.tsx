import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { MoreVertical, Play } from 'lucide-react';
import { getAlbum } from '../api/library';
import { getPlaylist } from '../api/playlists';
import { albumsLabel, songsLabel } from '../domain/format';
import type { Album, Artist, Playlist, Session, Song } from '../domain/types';
import { useAuth } from '../state/AuthContext';
import { useNavigation } from '../state/NavigationContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { useLoad } from '../state/useLoad';
import { CoverArt } from './CoverArt';

export const GRID = 'grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5';
/** Scrolls sideways on phones and is a grid on larger screens. */
export const SHELF =
  'no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-4 md:px-0 lg:grid-cols-5 [&>*]:w-36 [&>*]:shrink-0 md:[&>*]:w-auto';

/** What an album or a playlist has, as the server sends it. */
interface WithSongs {
  song?: Song[];
  entry?: Song[];
}

interface Playable {
  /** Same as the view that shows it, so either one loads it for the other. */
  key: string;
  load: (session: Session) => Promise<WithSongs>;
  label: string;
}

/** Long enough to tell a card that is looked at from one the mouse passes over. */
const HOVER_MS = 120;

/** Whether the mouse has rested on something, or the keyboard is in it. */
function useAttention() {
  const [hasAttention, setHasAttention] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const isHovered = useRef(false);
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  const start = () => {
    stop();
    timer.current = window.setTimeout(() => setHasAttention(true), HOVER_MS);
  };
  const end = () => {
    stop();
    setHasAttention(false);
  };
  const handlers = {
    onMouseEnter: () => {
      isHovered.current = true;
      start();
    },
    onMouseLeave: ({ currentTarget }: MouseEvent) => {
      isHovered.current = false;
      if (!currentTarget.contains(document.activeElement)) end();
    },
    onFocus: start,
    onBlur: ({ currentTarget, relatedTarget }: FocusEvent) => {
      if (!isHovered.current && !currentTarget.contains(relatedTarget)) end();
    },
  };
  return { hasAttention, handlers };
}

/**
 * Plays without opening, on screens with a mouse. It only appears with the
 * songs already loaded, so the click can start the music right away.
 */
function QuickPlay({ playable: { key, load, label } }: { playable: Playable }) {
  const { playQueue } = usePlayerEngine();
  const { data } = useLoad(key, load, { keep: true });
  const songs = data?.song ?? data?.entry ?? [];
  if (songs.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
      <button
        type="button"
        onClick={() => playQueue(songs)}
        aria-label={label}
        className="pointer-events-auto absolute right-2 bottom-2 hidden h-11 w-11 translate-y-1 items-center justify-center rounded-full bg-accent text-bg opacity-0 shadow-lg shadow-black/50 transition group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105 focus-visible:translate-y-0 focus-visible:opacity-100 md:pointer-fine:flex"
      >
        <Play className="ml-0.5 h-5 w-5 fill-current" />
      </button>
    </div>
  );
}

interface CardProps {
  coverArt: string | undefined;
  title: string;
  subtitle: string;
  onClick: () => void;
  action?: ReactNode;
  playable?: Playable;
  round?: boolean;
}

function Card({ coverArt, title, subtitle, onClick, action, playable, round }: CardProps) {
  const { hasAttention, handlers } = useAttention();
  const pad = action ? 'pr-7' : '';
  return (
    <div className="group relative min-w-0" {...handlers}>
      <button type="button" onClick={onClick} className="block w-full text-left">
        <CoverArt
          id={coverArt}
          alt=""
          size={300}
          rounded={round ? 'rounded-full' : 'rounded-lg'}
          className="aspect-square w-full shadow-md shadow-black/40 transition-transform group-hover:scale-[1.02]"
        />
        <span className={`mt-2 block truncate text-sm font-semibold ${pad}`}>{title}</span>
        <span className={`mt-0.5 block truncate text-xs text-muted ${pad}`}>{subtitle}</span>
      </button>
      {playable && hasAttention && <QuickPlay playable={playable} />}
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
      playable={{
        key: `album:${album.id}`,
        load: (session) => getAlbum(session, album.id),
        label: `Reproducir ${album.name}`,
      }}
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
      playable={{
        key: `playlist:${playlist.id}`,
        load: (session) => getPlaylist(session, playlist.id),
        label: `Reproducir ${playlist.name}`,
      }}
    />
  );
}

export function ArtistCard({ artist }: { artist: Artist }) {
  const { navigate } = useNavigation();
  return (
    <Card
      coverArt={artist.coverArt}
      title={artist.name}
      subtitle={artist.albumCount ? albumsLabel(artist.albumCount) : 'Artista'}
      round
      onClick={() => navigate({ view: 'artist', id: artist.id })}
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
        size={120}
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
