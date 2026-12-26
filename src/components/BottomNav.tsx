import { Home, Library, Music2, Search } from 'lucide-react';
import type { Route } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';

type TabId = 'home' | 'search' | 'library';

const ITEMS: { id: TabId; label: string; icon: typeof Home; route: Route }[] = [
  { id: 'home', label: 'Inicio', icon: Home, route: { view: 'home' } },
  { id: 'search', label: 'Buscar', icon: Search, route: { view: 'search' } },
  {
    id: 'library',
    label: 'Biblioteca',
    icon: Library,
    route: { view: 'library', tab: 'albums' },
  },
];

/** Albums, artists and playlists are part of the library. */
function useActiveTab(): TabId {
  const { view } = useNavigation().route;
  return view === 'home' || view === 'search' ? view : 'library';
}

export function BottomNav() {
  const { navigate } = useNavigation();
  const activeTab = useActiveTab();
  return (
    <nav
      aria-label="Navegación principal"
      className="safe-bottom fixed right-0 bottom-0 left-0 z-30 border-t border-white/5 bg-bg/95 backdrop-blur-md md:hidden"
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

export function DesktopSidebar() {
  const { navigate } = useNavigation();
  const activeTab = useActiveTab();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-white/5 bg-black/40 p-4 md:flex">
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
        {ITEMS.map(({ id, label, icon: Icon, route }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => navigate(route)}
              className={`flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                active ? 'bg-white/10 text-white' : 'text-muted hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
