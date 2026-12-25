import { Home, Library, Music2, Search } from 'lucide-react';
import type { Route } from '../types';

interface BottomNavProps {
  route: Route;
  onNavigate: (route: Route) => void;
}

const ITEMS: Array<{
  id: 'home' | 'search' | 'library';
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'search', label: 'Buscar', icon: Search },
  { id: 'library', label: 'Biblioteca', icon: Library },
];

export function BottomNav({ route, onNavigate }: BottomNavProps) {
  const activeTab =
    route.view === 'home'
      ? 'home'
      : route.view === 'search'
        ? 'search'
        : 'library';

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-0 right-0 z-30 bg-[#0a0a0a]/95 backdrop-blur-md border-t border-white/5 safe-bottom md:hidden"
    >
      <div className="flex items-center justify-around h-16">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                onNavigate(
                  item.id === 'library'
                    ? { view: 'library', tab: 'albums' }
                    : { view: item.id },
                )
              }
              className={`flex flex-col items-center justify-center gap-1 flex-1 h-full transition-colors ${
                active ? 'text-white' : 'text-[#8a8a8a]'
              }`}
            >
              <Icon className="w-6 h-6" strokeWidth={active ? 2.4 : 1.8} />
              <span className="text-[11px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function DesktopSidebar({ route, onNavigate }: BottomNavProps) {
  const activeTab =
    route.view === 'home'
      ? 'home'
      : route.view === 'search'
        ? 'search'
        : 'library';

  return (
    <aside className="hidden md:flex flex-col w-60 shrink-0 bg-[#050505] border-r border-white/5 p-4 gap-6">
      <button
        type="button"
        onClick={() => onNavigate({ view: 'home' })}
        className="flex items-center gap-2.5 px-2 pt-1 text-left"
      >
        <div className="w-8 h-8 rounded-full bg-[#1ed760] flex items-center justify-center">
          <Music2 className="w-4 h-4 text-[#0a0a0a]" strokeWidth={2.6} />
        </div>
        <span className="text-lg font-bold tracking-tight">Tapebox</span>
      </button>

      <nav className="space-y-1">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                onNavigate(
                  item.id === 'library'
                    ? { view: 'library', tab: 'albums' }
                    : { view: item.id },
                )
              }
              className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? 'bg-white/10 text-white'
                  : 'text-[#a7a7a7] hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 2} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
