import { useState } from 'react';
import { Plus } from 'lucide-react';
import { createPlaylist, getPlaylists } from '../../api/playlists';
import { PlaylistRow } from '../../components/Cards';
import { LoadStatus } from '../../components/LoadStatus';
import { NameForm } from '../../components/NameForm';
import { useAuth } from '../../state/AuthContext';
import { useNavigation } from '../../state/NavigationContext';
import { useNotify } from '../../state/NoticeContext';
import { useLoad } from '../../state/useLoad';

export function PlaylistsTab() {
  const { session } = useAuth();
  const { navigate } = useNavigation();
  const notify = useNotify();
  const { data: playlists, failed, reload } = useLoad('playlists', getPlaylists);
  const [isCreating, setIsCreating] = useState(false);

  const create = async (name: string) => {
    if (!session) return;
    try {
      const { id } = await createPlaylist(session, name);
      navigate({ view: 'playlist', id });
    } catch {
      notify('No se pudo crear la playlist.');
    }
  };

  return (
    <div className="space-y-1.5">
      {isCreating ? (
        <NameForm placeholder="Nombre de la playlist" onSubmit={create} />
      ) : (
        <button
          type="button"
          onClick={() => setIsCreating(true)}
          className="flex w-full items-center gap-3.5 rounded-xl px-2 py-2 text-left text-[15px] font-semibold hover:bg-white/5"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-surface-active">
            <Plus className="h-6 w-6" />
          </span>
          Nueva playlist
        </button>
      )}
      {playlists ? (
        playlists.map((playlist) => <PlaylistRow key={playlist.id} playlist={playlist} />)
      ) : (
        <LoadStatus failed={failed} onRetry={reload} />
      )}
    </div>
  );
}
