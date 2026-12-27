import { useState } from 'react';
import { Plus } from 'lucide-react';
import { createPlaylist, getPlaylists } from '../../api/playlists';
import { PlaylistRow } from '../../components/Cards';
import { FilterInput } from '../../components/FilterInput';
import { LoadStatus } from '../../components/LoadStatus';
import { NameForm } from '../../components/NameForm';
import { matchesText } from '../../domain/text';
import { useAuth } from '../../state/AuthContext';
import { useNavigation } from '../../state/NavigationContext';
import { useNotify } from '../../state/NoticeContext';
import { invalidate, useLoad } from '../../state/useLoad';
import { useRemembered } from '../../state/useRemembered';

export function PlaylistsTab() {
  const { session } = useAuth();
  const { navigate } = useNavigation();
  const notify = useNotify();
  const { data: playlists, failed, reload } = useLoad('playlists', getPlaylists);
  const [text, setText] = useRemembered('playlists.text', '');
  const [isCreating, setIsCreating] = useState(false);

  const create = async (name: string) => {
    if (!session) return;
    try {
      const { id } = await createPlaylist(session, name);
      invalidate('playlists', 'home');
      navigate({ view: 'playlist', id });
    } catch {
      notify('No se pudo crear la playlist.');
    }
  };

  const canFilter = playlists !== undefined && playlists.length > 1;
  const shown = canFilter
    ? playlists.filter(({ name, owner }) => matchesText(text, name, owner))
    : playlists;
  return (
    <div className="space-y-1.5">
      {canFilter && (
        <div className="flex pb-2">
          <FilterInput label="Filtrar playlists" value={text} onChange={setText} />
        </div>
      )}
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
      {shown ? (
        shown.map((playlist) => <PlaylistRow key={playlist.id} playlist={playlist} />)
      ) : (
        <LoadStatus failed={failed} onRetry={reload} />
      )}
      {canFilter && shown?.length === 0 && (
        <p className="py-12 text-center text-sm text-muted">Ninguna playlist con ese nombre.</p>
      )}
    </div>
  );
}
