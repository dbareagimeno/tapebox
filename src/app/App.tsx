import { Loader2 } from 'lucide-react';
import { BottomNav, DesktopSidebar } from '../components/BottomNav';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ItemMenu } from '../components/ItemMenu';
import { LoadError } from '../components/LoadStatus';
import { LoginView } from '../components/LoginView';
import { MiniPlayer } from '../components/MiniPlayer';
import { NowPlayingSheet } from '../components/NowPlayingSheet';
import { PlaylistEditor } from '../components/PlaylistEditor';
import { PlaylistPicker } from '../components/PlaylistPicker';
import { QueueSheet } from '../components/QueueSheet';
import { ResumeBanner } from '../components/ResumeBanner';
import { SettingsSheet } from '../components/SettingsSheet';
import { SleepSheet } from '../components/SleepSheet';
import { Toast } from '../components/Toast';
import { AuthProvider, useAuth } from '../state/AuthContext';
import { FavoritesProvider } from '../state/FavoritesContext';
import { NavigationProvider, useNavigation } from '../state/NavigationContext';
import { NoticeProvider } from '../state/NoticeContext';
import { PlayerProvider, usePlayer } from '../state/PlayerContext';
import { SettingsProvider } from '../state/SettingsContext';
import { useKeyboardShortcuts } from '../state/useKeyboardShortcuts';
import { useRemoteQueue } from '../state/useRemoteQueue';
import { useSearch } from '../state/useSearch';
import { AlbumView } from '../views/AlbumView';
import { ArtistView } from '../views/ArtistView';
import { HomeView } from '../views/HomeView';
import { LibraryView } from '../views/LibraryView';
import { PlaylistView } from '../views/PlaylistView';
import { RequestsView } from '../views/RequestsView';
import { SearchView } from '../views/SearchView';

function CurrentView() {
  const { route } = useNavigation();
  // Here so it survives visiting a result and coming back
  const search = useSearch();
  switch (route.view) {
    case 'home':
      return <HomeView />;
    case 'search':
      return <SearchView search={search} />;
    case 'library':
      return <LibraryView tab={route.tab} />;
    case 'requests':
      return <RequestsView />;
    case 'album':
      return <AlbumView key={route.id} id={route.id} />;
    case 'artist':
      return <ArtistView key={route.id} id={route.id} />;
    case 'playlist':
      return <PlaylistView key={route.id} id={route.id} />;
  }
}

function Overlays() {
  const { overlays, subjects } = useNavigation();
  return overlays.map((overlay) => {
    switch (overlay) {
      case 'player':
        return <NowPlayingSheet key={overlay} />;
      case 'queue':
        return <QueueSheet key={overlay} />;
      case 'menu':
        return subjects.menu && <ItemMenu key={overlay} target={subjects.menu} />;
      case 'picker':
        return <PlaylistPicker key={overlay} songs={subjects.picker} />;
      case 'edit':
        return subjects.edit && <PlaylistEditor key={overlay} playlist={subjects.edit} />;
      case 'sleep':
        return <SleepSheet key={overlay} />;
      case 'settings':
        return <SettingsSheet key={overlay} />;
      case 'confirm':
        return subjects.confirm && <ConfirmDialog key={overlay} request={subjects.confirm} />;
    }
  });
}

/** Everything that needs a session. */
function Shell() {
  const { currentSong } = usePlayer();
  const { offer, accept, dismiss } = useRemoteQueue();
  useKeyboardShortcuts();
  // Room for the fixed bars at the bottom
  const bottomPad = currentSong ? 'pb-40 md:pb-24' : 'pb-20 md:pb-8';

  return (
    <div className="flex min-h-dvh bg-bg text-white">
      <DesktopSidebar />
      <main className={`safe-top min-w-0 flex-1 ${bottomPad}`}>
        {offer && <ResumeBanner offer={offer} onAccept={accept} onDismiss={dismiss} />}
        <CurrentView />
      </main>
      <MiniPlayer />
      <BottomNav />
      <Overlays />
      <Toast />
    </div>
  );
}

function Gate() {
  const { session, loading, unreachable } = useAuth();
  if (session) return <Shell />;
  if (!loading && !unreachable) return <LoginView />;
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-6 text-accent">
      {loading ? (
        <Loader2 className="h-8 w-8 animate-spin" />
      ) : (
        // A full reload also lets an auth proxy ask for its own login again
        <LoadError onRetry={() => window.location.reload()} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <NoticeProvider>
          <PlayerProvider>
            <FavoritesProvider>
              <NavigationProvider>
                <Gate />
              </NavigationProvider>
            </FavoritesProvider>
          </PlayerProvider>
        </NoticeProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}
