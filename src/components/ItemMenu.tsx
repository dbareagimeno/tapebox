import { Disc3, Heart, ListMusic, ListPlus, ListStart, Trash2, User } from 'lucide-react';
import { getAlbum } from '../api/library';
import type { Album, Song } from '../domain/types';
import { useNavigation, type MenuTarget } from '../state/NavigationContext';
import { useFavorites } from '../state/FavoritesContext';
import { useLoad } from '../state/useLoad';
import { CoverArt } from './CoverArt';
import { MenuItem } from './MenuItem';
import { Sheet } from './Sheet';
import { useSongActions } from './useSongActions';

interface MenuContentProps {
  kind: 'song' | 'album';
  item: Song | Album;
  title: string;
  /** undefined while loading. */
  songs: Song[] | undefined;
  failed?: boolean;
  albumId: string | undefined;
  onRemove: (() => void) | undefined;
}

function MenuContent({ kind, item, title, songs, failed, albumId, onRemove }: MenuContentProps) {
  const { closeOverlay, navigate, openPicker } = useNavigation();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { playNext, addToQueue } = useSongActions();
  const favorite = isFavorite(kind, item.id);
  const { artistId } = item;
  const isDisabled = !songs?.length;
  const close = () => closeOverlay('menu');
  const withSongs = (action: (list: Song[]) => void) => () => {
    if (songs) action(songs);
    close();
  };

  const header = (
    <div className="flex min-w-0 items-center gap-3">
      <CoverArt id={item.coverArt} alt="" size={120} className="h-12 w-12 shrink-0" />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold">{title}</p>
        <p className="truncate text-xs text-muted">{item.artist ?? 'Artista desconocido'}</p>
      </div>
    </div>
  );

  return (
    <Sheet title={title} header={header} onClose={close}>
      {failed && (
        <p role="alert" className="px-2 py-2 text-sm text-red-400">
          No se pudieron cargar las canciones.
        </p>
      )}
      <MenuItem
        icon={Heart}
        active={favorite}
        onClick={() => {
          void toggleFavorite(kind, item.id);
          close();
        }}
      >
        {favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
      </MenuItem>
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

function AlbumMenu({ album }: { album: Album }) {
  const { data, failed } = useLoad(`album:${album.id}`, (s) => getAlbum(s, album.id));
  return (
    <MenuContent
      kind="album"
      item={album}
      title={album.name}
      songs={data?.song}
      failed={failed}
      albumId={album.id}
      onRemove={undefined}
    />
  );
}

/** Actions for a song or an album. */
export function ItemMenu({ target }: { target: MenuTarget }) {
  if (target.kind === 'album') return <AlbumMenu album={target.album} />;
  const { song, onRemove } = target;
  return (
    <MenuContent
      kind="song"
      item={song}
      title={song.title}
      songs={[song]}
      albumId={song.albumId}
      onRemove={onRemove}
    />
  );
}
