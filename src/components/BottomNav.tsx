import { Heart, Home, Library, ListMusic, ListPlus, Music2, Search, Settings } from 'lucide-react';
import { getPlaylists } from '../api/playlists';
import type { Route } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { usePlayer } from '../state/PlayerContext';
import { useLoad } from '../state/useLoad';

type TabId = 'home' | 'search' | 'library' | 'requests' | 'favorites' | 'playlists';

interface Item {
  id: TabId;
  label: string;
  icon: typeof Home;
  route: Route;
}

const ITEMS: Item[] = [
  { id: 'home', label: 'Inicio', icon: Home, route: { view: 'home' } },
  { id: 'search', label: 'Buscar', icon: Search, route: { view: 'search' } },
  {
    id: 'library',
    label: 'Biblioteca',
    icon: Library,
    route: { view: 'library', tab: 'albums' },
  },
  { id: 'requests', label: 'Pedir', icon: ListPlus, route: { view: 'requests' } },
];

/** Shortcuts to parts of the library, where there is room for them. */
const DESKTOP_ITEMS: Item[] = [
  ...ITEMS,
  {
    id: 'favorites',
    label: 'Favoritos',
    icon: Heart,
    route: { view: 'library', tab: 'favorites' },
  },
  {
    id: 'playlists',
    label: 'Playlists',
    icon: ListMusic,
    route: { view: 'library', tab: 'playlists' },
  },
];

/** Albums, artists and playlists are part of the library. */
function useActiveTab(): TabId {
  const { route } = useNavigation();
  if (route.view === 'home' || route.view === 'search' || route.view === 'requests') {
    return route.view;
  }
  return 'library';
}

/** The same, but with favorites and playlists apart. */
function useActiveDesktopTab(): TabId {
  const { route } = useNavigation();
  const tab = useActiveTab();
  if (route.view === 'playlist') return 'playlists';
  if (route.view !== 'library') return tab;
  return route.tab === 'favorites' || route.tab === 'playlists' ? route.tab : 'library';
}

export function BottomNav() {
  const { navigate } = useNavigation();
  const activeTab = useActiveTab();
  return (
    <nav
      aria-label="Navegación principal"
      className="safe-bottom fixed right-0 bottom-0 left-0 z-30 border-t border-white/5 bg-bg/95 md:hidden"
    >
      <div className="flex h-16 items-center justify-around">
        {ITEMS.map(({ id, label, icon: Icon, route }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => navigate(route)}
              className={`flex h-full flex-1 flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-white' : 'text-muted'
              }`}
            >
              <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.8} />
              <span className="text-[11px] font-medium">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** The playlists, one click away from anywhere. */
function PlaylistShortcuts() {
  const { route, navigate } = useNavigation();
  const { data: playlists } = useLoad('playlists', getPlaylists);
  if (!playlists?.length) return null;
  return (
    <ul aria-label="Tus playlists" className="space-y-0.5">
      {playlists.map((playlist) => {
        const active = route.view === 'playlist' && route.id === playlist.id;
        return (
          <li key={playlist.id}>
            <button
              type="button"
              onClick={() => navigate({ view: 'playlist', id: playlist.id })}
              aria-current={active ? 'page' : undefined}
              className={`block w-full truncate rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
                active ? 'text-white' : 'text-muted hover:text-white'
              }`}
            >
              {playlist.name}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function DesktopSidebar() {
  const { navigate, openOverlay } = useNavigation();
  const { currentSong } = usePlayer();
  const activeTab = useActiveDesktopTab();
  const item = 'flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-sm font-semibold';
  return (
    <aside
      className={`sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-white/5 bg-black/40 p-4 md:flex ${
        currentSong ? 'pb-24' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => navigate({ view: 'home' })}
        className="flex items-center gap-2.5 px-2 pt-1 text-left"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent">
          <Music2 className="h-4 w-4 text-bg" strokeWidth={2.6} />
        </span>
        <span className="text-lg font-bold tracking-tight">Tapebox</span>
      </button>
      <nav aria-label="Navegación principal" className="space-y-1">
        {DESKTOP_ITEMS.map(({ id, label, icon: Icon, route }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => navigate(route)}
              className={`${item} transition-colors ${
                active ? 'bg-white/10 text-white' : 'text-muted hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      <div className="no-scrollbar -mx-1 min-h-0 flex-1 overflow-y-auto border-t border-white/5 px-1 pt-4">
        <PlaylistShortcuts />
      </div>
      <button
        type="button"
        onClick={() => openOverlay('settings')}
        className={`${item} text-muted transition-colors hover:bg-white/5 hover:text-white`}
      >
        <Settings className="h-5 w-5" />
        <span>Ajustes</span>
      </button>
    </aside>
  );
}
