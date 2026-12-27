import { Disc3, Heart, ListMusic, ListPlus, ListStart, Radio, Trash2, User } from 'lucide-react';
import {
  getAlbum,
  getArtistRadio,
  getArtistSongs,
  getSongRadio,
  type Starrable,
} from '../api/library';
import type { Album, Artist, Song } from '../domain/types';
import { useNavigation, type MenuTarget } from '../state/NavigationContext';
import { useFavorites } from '../state/FavoritesContext';
import { useNotify } from '../state/NoticeContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { useLoad } from '../state/useLoad';
import { CoverArt } from './CoverArt';
import { MenuItem } from './MenuItem';
import { Sheet } from './Sheet';
import { useSongActions } from './useSongActions';

interface Loaded {
  /** undefined while loading. */
  songs: Song[] | undefined;
  failed: boolean;
}

interface MenuContentProps {
  kind: Starrable;
  id: string;
  title: string;
  subtitle: string;
  coverArt: string | undefined;
  round?: boolean;
  /** What the queue actions use. */
  songs: Loaded;
  /** Prepared when the menu opens: sound can only start right after the tap. */
  radio?: Loaded;
  albumId?: string;
  artistId?: string;
  onRemove?: () => void;
}

function radioLabel(radio: Loaded): string {
  if (radio.songs) return 'Iniciar radio';
  return radio.failed ? 'Radio no disponible' : 'Preparando radio…';
}

function MenuHeader({ title, subtitle, coverArt, round = false }: MenuContentProps) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <CoverArt
        id={coverArt}
        alt=""
        size={120}
        rounded={round ? 'rounded-full' : 'rounded-md'}
        className="h-12 w-12 shrink-0"
      />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold">{title}</p>
        <p className="truncate text-xs text-muted">{subtitle}</p>
      </div>
    </div>
  );
}

function MenuContent(props: MenuContentProps) {
  const { kind, id, title, songs: loaded, radio, albumId, artistId, onRemove } = props;
  const { closeOverlay, navigate, openPicker } = useNavigation();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { playQueue } = usePlayerEngine();
  const notify = useNotify();
  const { playNext, addToQueue } = useSongActions();
  const { songs } = loaded;
  const favorite = isFavorite(kind, id);
  const isDisabled = !songs?.length;
  const close = () => closeOverlay('menu');
  const withSongs = (action: (list: Song[]) => void) => () => {
    if (songs) action(songs);
    close();
  };

  return (
    <Sheet title={title} header={<MenuHeader {...props} />} onClose={close}>
      {loaded.failed && (
        <p role="alert" className="px-2 py-2 text-sm text-red-400">
          No se pudieron cargar las canciones.
        </p>
      )}
      <MenuItem
        icon={Heart}
        active={favorite}
        onClick={() => {
          void toggleFavorite(kind, id);
          close();
        }}
      >
        {favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
      </MenuItem>
      {radio && (
        <MenuItem
          icon={Radio}
          disabled={!radio.songs?.length}
          onClick={() => {
            if (radio.songs) playQueue(radio.songs);
            notify(`Radio de «${title}»`);
            close();
          }}
        >
          {radioLabel(radio)}
        </MenuItem>
      )}
      <MenuItem icon={ListStart} disabled={isDisabled} onClick={withSongs(playNext)}>
        Reproducir a continuación
      </MenuItem>
      <MenuItem icon={ListPlus} disabled={isDisabled} onClick={withSongs(addToQueue)}>
        Añadir a la cola
      </MenuItem>
      <MenuItem
        icon={ListMusic}
        disabled={isDisabled}
        onClick={() => {
          if (songs) openPicker(songs); // takes the place of this menu
        }}
      >
        Añadir a una playlist
      </MenuItem>
      {albumId && (
        <MenuItem icon={Disc3} onClick={() => navigate({ view: 'album', id: albumId })}>
          Ir al álbum
        </MenuItem>
      )}
      {artistId && (
        <MenuItem icon={User} onClick={() => navigate({ view: 'artist', id: artistId })}>
          Ir al artista
        </MenuItem>
      )}
      {onRemove && (
        <MenuItem
          icon={Trash2}
          danger
          onClick={() => {
            onRemove();
            close();
          }}
        >
          Quitar de esta playlist
        </MenuItem>
      )}
    </Sheet>
  );
}

const unknownArtist = (name: string | undefined) => name ?? 'Artista desconocido';

function SongMenu({ song, onRemove }: { song: Song; onRemove?: () => void }) {
  const radio = useLoad(`radio:song:${song.id}`, (s) => getSongRadio(s, song), {
    keep: true,
  });
  return (
    <MenuContent
      kind="song"
      id={song.id}
      title={song.title}
      subtitle={unknownArtist(song.artist)}
      coverArt={song.coverArt}
      songs={{ songs: [song], failed: false }}
      radio={{ songs: radio.data, failed: radio.failed }}
      albumId={song.albumId}
      artistId={song.artistId}
      onRemove={onRemove}
    />
  );
}

function AlbumMenu({ album }: { album: Album }) {
  const { data, failed } = useLoad(`album:${album.id}`, (s) => getAlbum(s, album.id));
  return (
    <MenuContent
      kind="album"
      id={album.id}
      title={album.name}
      subtitle={unknownArtist(album.artist)}
      coverArt={album.coverArt}
      songs={{ songs: data?.song, failed }}
      albumId={album.id}
      artistId={album.artistId}
    />
  );
}

function ArtistMenu({ artist }: { artist: Artist }) {
  const songs = useLoad(`artist-songs:${artist.id}`, (s) => getArtistSongs(s, artist.id), {
    keep: true,
  });
  const radio = useLoad(`radio:artist:${artist.id}`, (s) => getArtistRadio(s, artist.id), {
    keep: true,
  });
  return (
    <MenuContent
      kind="artist"
      id={artist.id}
      title={artist.name}
      subtitle="Artista"
      coverArt={artist.coverArt}
      round
      songs={{ songs: songs.data, failed: songs.failed }}
      radio={{ songs: radio.data, failed: radio.failed }}
    />
  );
}

/** Actions for a song, an album or an artist. */
export function ItemMenu({ target }: { target: MenuTarget }) {
  switch (target.kind) {
    case 'song':
      return <SongMenu song={target.song} onRemove={target.onRemove} />;
    case 'album':
      return <AlbumMenu album={target.album} />;
    case 'artist':
      return <ArtistMenu artist={target.artist} />;
  }
}
