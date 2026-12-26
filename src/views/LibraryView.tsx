import type { ComponentType } from 'react';
import { ExternalLink, LogOut } from 'lucide-react';
import type { LibraryTab } from '../domain/types';
import { useAuth } from '../state/AuthContext';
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

function LogoutButton() {
  const { logout } = useAuth();
  const { navigate } = useNavigation();
  return (
    <button
      type="button"
      onClick={() => {
        navigate({ view: 'home' });
        logout();
      }}
      aria-label="Cerrar sesión"
      className="rounded-full bg-white/5 p-2 text-muted hover:text-white"
    >
      <LogOut className="h-4 w-4" />
    </button>
  );
}

export function LibraryView({ tab = 'albums' }: { tab: LibraryTab | undefined }) {
  const { session } = useAuth();
  const { navigate } = useNavigation();
  const Content = TABS.find(({ id }) => id === tab)?.content ?? AlbumsTab;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 pb-8">
      <header className="mb-4 flex items-center justify-between pt-1">
        <h1 className="text-2xl font-bold tracking-tight">Tu biblioteca</h1>
        <div className="flex items-center gap-1.5">
          <a
            href="/app/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1.5 text-xs font-medium text-muted hover:text-white"
            title="Abrir interfaz original de Navidrome"
          >
            <span>Admin</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {session?.mode === 'password' && <LogoutButton />}
        </div>
      </header>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-4">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => navigate({ view: 'library', tab: id })}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === id
                ? 'bg-accent text-bg'
                : 'bg-surface-hover text-white hover:bg-surface-active'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <Content />
    </div>
  );
}
