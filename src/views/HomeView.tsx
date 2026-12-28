import type { ReactNode } from 'react';
import { RefreshCw, Shuffle } from 'lucide-react';
import { getAlbumList, getRandomSongs } from '../api/library';
import { getPlaylists } from '../api/playlists';
import { AccountButton } from '../components/AccountButton';
import { AlbumCard, PlaylistCard, SHELF } from '../components/Cards';
import { CoverArt } from '../components/CoverArt';
import { LoadError } from '../components/LoadStatus';
import { greetingByHour } from '../domain/format';
import type { Album, Session } from '../domain/types';
import { useAuth } from '../state/AuthContext';
import { useNavigation } from '../state/NavigationContext';
import { usePlayerEngine } from '../state/PlayerContext';
import { invalidate, useLoad } from '../state/useLoad';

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
  return (
    <header className="flex items-center justify-between pt-1">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {greetingByHour(new Date().getHours())}
        </h1>
        <p className="mt-0.5 text-xs text-muted">{session?.name}</p>
      </div>
      <AccountButton />
    </header>
  );
}

/** Songs at random, loaded beforehand so they play right after the tap. */
function RandomMix() {
  const { playQueue } = usePlayerEngine();
  const { data: songs, failed } = useLoad('mix', (s) => getRandomSongs(s), { keep: true });
  if (songs?.length === 0) return null;
  const artists = [...new Set(songs?.map((song) => song.artist).filter(Boolean))];
  const another = () => invalidate('mix');

  return (
    <section className="flex items-center rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-950 pr-3">
      <button
        type="button"
        disabled={!songs}
        onClick={() => {
          if (songs) playQueue(songs);
          another(); // ready for the next tap
        }}
        className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl p-4 text-left transition enabled:hover:bg-white/5 enabled:active:scale-[0.99]"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-bg shadow-lg">
          <Shuffle className="h-5 w-5" />
        </span>
        <span className="min-w-0">
          <span className="block text-lg font-bold">Mezcla aleatoria</span>
          <span className="block truncate text-xs text-white/70">
            {songs ? `Con ${artists.slice(0, 4).join(', ') || 'toda tu colección'}` : 'Preparando…'}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={another}
        aria-label={failed ? 'Reintentar la mezcla' : 'Preparar otra mezcla'}
        className="shrink-0 rounded-full p-2.5 text-white/80 transition hover:bg-white/10 hover:text-white active:scale-90"
      >
        <RefreshCw className="h-5 w-5" />
      </button>
    </section>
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

/** Different on each visit, but the same when going back to the start. */
function Discover() {
  const { data: albums = [] } = useLoad('discover', (s) => getAlbumList(s, 'random', 12), {
    keep: true,
  });
  return (
    <Shelf title="Descubrir álbumes">
      {albums.map((album) => (
        <AlbumCard key={album.id} album={album} />
      ))}
    </Shelf>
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
            size={120}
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
      <RandomMix />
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
      <Discover />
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
