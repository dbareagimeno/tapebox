import { useCallback, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BottomNav, DesktopSidebar } from './components/BottomNav';
import { LoginView } from './components/LoginView';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { QueueSheet } from './components/QueueSheet';
import { SongActionSheet } from './components/SongActionSheet';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import type { Route, Song } from './types';
import { AlbumView } from './views/AlbumView';
import { ArtistView } from './views/ArtistView';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { PlaylistView } from './views/PlaylistView';
import { SearchView } from './views/SearchView';

function Shell() {
  const { session, loading } = useAuth();
  const { currentSong } = usePlayer();
  const [history, setHistory] = useState<Route[]>([{ view: 'home' }]);
  const [menuState, setMenuState] = useState<{
    song: Song;
    onRemove?: () => void;
  } | null>(null);

  const route = history[history.length - 1];

  const navigate = useCallback((next: Route) => {
    setHistory((prev) => {
      if (next.view === 'home' || next.view === 'search' || next.view === 'library') {
        return [next];
      }
      const last = prev[prev.length - 1];
      if (
        last.view === next.view &&
        'id' in last &&
        'id' in next &&
        last.id === next.id
      ) {
        return prev;
      }
      return [...prev, next];
    });
    window.scrollTo({ top: 0 });
  }, []);

  const goBack = useCallback(() => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ view: 'home' }]));
  }, []);

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#0a0a0a] flex items-center justify-center text-[#1ed760]">
        <Loader2 className="w-8 h-8 animate-spin" />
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
            onNavigate={navigate}
            onOpenSongMenu={(song) => setMenuState({ song })}
          />
        )}
        {route.view === 'library' && (
          <LibraryView
            initialTab={route.tab}
            onNavigate={navigate}
            onOpenSongMenu={(song) => setMenuState({ song })}
          />
        )}
        {route.view === 'album' && (
          <AlbumView
            id={route.id}
            onBack={goBack}
            onNavigate={navigate}
            onOpenSongMenu={(song) => setMenuState({ song })}
          />
        )}
        {route.view === 'artist' && (
          <ArtistView id={route.id} onBack={goBack} onNavigate={navigate} />
        )}
        {route.view === 'playlist' && (
          <PlaylistView
            id={route.id}
            onBack={goBack}
            onOpenSongMenu={(song, onRemove) => setMenuState({ song, onRemove })}
          />
        )}
      </main>

      <MiniPlayer />
      <BottomNav route={route} onNavigate={navigate} />

      <NowPlayingSheet
        onNavigate={navigate}
        onOpenSongMenu={(song) => setMenuState({ song })}
      />
      <QueueSheet />
      <SongActionSheet
        song={menuState?.song ?? null}
        onClose={() => setMenuState(null)}
        onNavigate={navigate}
        onRemoveFromPlaylist={menuState?.onRemove}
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
