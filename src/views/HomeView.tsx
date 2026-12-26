import type { ReactNode } from 'react';
import { getAlbumList } from '../api/library';
import { getPlaylists } from '../api/playlists';
import { AlbumCard, PlaylistCard, SHELF } from '../components/Cards';
import { CoverArt } from '../components/CoverArt';
import { LoadError } from '../components/LoadStatus';
import { greetingByHour } from '../domain/format';
import type { Album, Session } from '../domain/types';
import { useAuth } from '../state/AuthContext';
import { useNavigation } from '../state/NavigationContext';
import { useLoad } from '../state/useLoad';

async function loadHome(session: Session) {
  const [newest, recent, frequent, playlists] = await Promise.all([
    getAlbumList(session, 'newest', 20),
    getAlbumList(session, 'recent', 12),
    getAlbumList(session, 'frequent', 12),
    getPlaylists(session),
  ]);
  return { newest, recent, frequent, playlists };
}

function Header() {
  const { session } = useAuth();
  const { openOverlay } = useNavigation();
  const name = session?.name ?? '';
  return (
    <header className="flex items-center justify-between pt-1">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {greetingByHour(new Date().getHours())}
        </h1>
        <p className="mt-0.5 text-xs text-muted">{name}</p>
      </div>
      <button
        type="button"
        onClick={() => openOverlay('settings')}
        aria-label="Ajustes"
        className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-sm font-bold text-bg uppercase"
      >
        {name.slice(0, 1)}
      </button>
    </header>
  );
}

function Shelf({ title, children }: { title: string; children: ReactNode[] }) {
  if (children.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold tracking-tight">{title}</h2>
      <div className={SHELF}>{children}</div>
    </section>
  );
}

function QuickAccess({ albums }: { albums: Album[] }) {
  const { navigate } = useNavigation();
  return (
    <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
      {albums.map((album) => (
        <button
          key={album.id}
          type="button"
          onClick={() => navigate({ view: 'album', id: album.id })}
          className="flex items-center gap-2.5 overflow-hidden rounded-lg bg-surface-hover text-left transition-colors hover:bg-surface-active"
        >
          <CoverArt
            id={album.coverArt}
            alt=""
            size={160}
            rounded="rounded-none"
            className="h-14 w-14 shrink-0"
          />
          <span className="line-clamp-2 pr-2.5 text-[13px] leading-tight font-semibold">
            {album.name}
          </span>
        </button>
      ))}
    </section>
  );
}

function Shelves({ data }: { data: Awaited<ReturnType<typeof loadHome>> }) {
  const { newest, recent, frequent, playlists } = data;
  if (newest.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted">
        Tu colección está vacía. Añade música en Navidrome y recarga.
      </p>
    );
  }
  return (
    <>
      <QuickAccess albums={(recent.length > 0 ? recent : newest).slice(0, 6)} />
      <Shelf title="Añadidos recientemente">
        {newest.map((album) => (
          <AlbumCard key={album.id} album={album} />
        ))}
      </Shelf>
      <Shelf title="Más escuchados">
        {frequent.map((album) => (
          <AlbumCard key={album.id} album={album} />
        ))}
      </Shelf>
      <Shelf title="Playlists">
        {playlists.map((playlist) => (
          <PlaylistCard key={playlist.id} playlist={playlist} />
        ))}
      </Shelf>
    </>
  );
}

function Skeleton() {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {['a', 'b', 'c', 'd'].map((key) => (
        <div key={key} className="h-14 animate-pulse rounded-lg bg-white/5" />
      ))}
    </div>
  );
}

export function HomeView() {
  const { data, failed, reload } = useLoad('home', loadHome);
  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 pt-4 pb-8">
      <Header />
      {data && <Shelves data={data} />}
      {!data && (failed ? <LoadError onRetry={reload} /> : <Skeleton />)}
    </div>
  );
}
