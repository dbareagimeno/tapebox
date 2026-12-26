import { useCallback, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BottomNav, DesktopSidebar } from './components/BottomNav';
import { LoadError } from './components/LoadStatus';
import { LoginView } from './components/LoginView';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { QueueSheet } from './components/QueueSheet';
import { SongActionSheet } from './components/SongActionSheet';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { useRouter } from './hooks/useRouter';
import type { Song } from './types';
import { AlbumView } from './views/AlbumView';
import { ArtistView } from './views/ArtistView';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { PlaylistView } from './views/PlaylistView';
import { SearchView } from './views/SearchView';

function Shell() {
  const { session, loading, unreachable } = useAuth();
  const { currentSong } = usePlayer();
  const {
    route,
    overlays,
    navigate,
    goBack,
    openOverlay,
    closeOverlay,
    closeAllOverlays,
  } = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [menu, setMenu] = useState<{ song: Song; onRemove?: () => void } | null>(null);

  const openMenu = useCallback(
    (song: Song, onRemove?: () => void) => {
      setMenu({ song, onRemove });
      openOverlay('menu');
    },
    [openOverlay],
  );
  const closeMenu = useCallback(() => closeOverlay('menu'), [closeOverlay]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#0a0a0a] flex items-center justify-center text-[#1ed760]">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!session && unreachable) {
    // A full reload also lets an auth proxy ask for its own login again
    return (
      <div className="min-h-dvh bg-[#0a0a0a] flex items-center justify-center px-6">
        <LoadError onRetry={() => window.location.reload()} />
      </div>
    );
  }

  if (!session) {
    return <LoginView />;
  }

  // Reserve room for fixed bottom nav + floating mini-player on mobile,
  // and fixed bottom bar on desktop.
  const mainBottomPad = currentSong ? 'pb-40 md:pb-24' : 'pb-20 md:pb-8';

  return (
    <div className="min-h-dvh bg-[#0a0a0a] text-white flex">
      <DesktopSidebar route={route} onNavigate={navigate} />

      <main className={`flex-1 min-w-0 safe-top ${mainBottomPad}`}>
        {route.view === 'home' && <HomeView onNavigate={navigate} />}
        {route.view === 'search' && (
          <SearchView
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onNavigate={navigate}
            onOpenSongMenu={openMenu}
          />
        )}
        {route.view === 'library' && (
          <LibraryView
            tab={route.tab}
            onNavigate={navigate}
            onOpenSongMenu={openMenu}
          />
        )}
        {route.view === 'album' && (
          <AlbumView
            id={route.id}
            onBack={goBack}
            onNavigate={navigate}
            onOpenSongMenu={openMenu}
          />
        )}
        {route.view === 'artist' && (
          <ArtistView id={route.id} onBack={goBack} onNavigate={navigate} />
        )}
        {route.view === 'playlist' && (
          <PlaylistView
            id={route.id}
            onBack={goBack}
            onOpenSongMenu={openMenu}
          />
        )}
      </main>

      <MiniPlayer
        onOpenPlayer={() => openOverlay('player')}
        onOpenQueue={() => openOverlay('queue')}
      />
      <BottomNav route={route} onNavigate={navigate} />

      <NowPlayingSheet
        open={overlays.includes('player')}
        onClose={() => closeOverlay('player')}
        onOpenQueue={() => openOverlay('queue')}
        onNavigate={navigate}
        onOpenSongMenu={openMenu}
      />
      <QueueSheet
        open={overlays.includes('queue')}
        onClose={() => closeOverlay('queue')}
        onCleared={closeAllOverlays}
      />
      <SongActionSheet
        song={overlays.includes('menu') ? (menu?.song ?? null) : null}
        onClose={closeMenu}
        onNavigate={navigate}
        onRemoveFromPlaylist={menu?.onRemove}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PlayerProvider>
        <Shell />
      </PlayerProvider>
    </AuthProvider>
  );
}
