import type { ComponentType } from 'react';
import { AccountButton } from '../components/AccountButton';
import { Chips } from '../components/Chips';
import type { LibraryTab } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { AlbumsTab } from './library/AlbumsTab';
import { ArtistsTab } from './library/ArtistsTab';
import { FavoritesTab } from './library/FavoritesTab';
import { PlaylistsTab } from './library/PlaylistsTab';

const TABS: { id: LibraryTab; label: string; content: ComponentType }[] = [
  { id: 'albums', label: 'Álbumes', content: AlbumsTab },
  { id: 'artists', label: 'Artistas', content: ArtistsTab },
  { id: 'favorites', label: 'Favoritos', content: FavoritesTab },
  { id: 'playlists', label: 'Playlists', content: PlaylistsTab },
];

export function LibraryView({ tab = 'albums' }: { tab: LibraryTab | undefined }) {
  const { navigate } = useNavigation();
  const Content = TABS.find(({ id }) => id === tab)?.content ?? AlbumsTab;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 pb-8">
      <header className="mb-4 flex items-center justify-between pt-1">
        <h1 className="text-2xl font-bold tracking-tight">Tu biblioteca</h1>
        <AccountButton />
      </header>
      <Chips
        options={TABS}
        selected={tab}
        onSelect={(id) => navigate({ view: 'library', tab: id })}
      />
      <Content />
    </div>
  );
}
