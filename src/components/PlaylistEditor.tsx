import type { Playlist } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { useNotify } from '../state/NoticeContext';
import { usePlaylistEditor } from '../state/usePlaylistEditor';
import { Sheet } from './Sheet';
import { SortableSongs } from './SortableSongs';

const INPUT =
  'mt-1 w-full rounded-xl bg-surface-active px-3.5 py-2.5 text-base text-white focus:ring-1 focus:ring-accent focus:outline-none';

/** Name, visibility and order of a playlist. Nothing changes until it is saved. */
export function PlaylistEditor({ playlist }: { playlist: Playlist }) {
  const { closeOverlay, openConfirm } = useNavigation();
  const notify = useNotify();
  const editor = usePlaylistEditor(playlist);
  const { draft } = editor;

  const close = () => {
    if (!editor.isDirty) {
      closeOverlay('edit');
      return;
    }
    openConfirm({
      title: '¿Descartar los cambios?',
      message: 'Lo que has cambiado en la playlist no se guardará.',
      confirmLabel: 'Descartar',
      alsoClose: 'edit',
    });
  };
  const save = async () => {
    if (!(await editor.save())) return;
    notify('Playlist guardada');
    closeOverlay('edit');
  };

  return (
    <Sheet
      title="Editar playlist"
      onClose={close}
      actions={
        <button
          type="button"
          onClick={() => void save()}
          disabled={!editor.isDirty || !draft.name.trim() || editor.isSaving}
          className="rounded-full bg-accent px-4 py-1.5 text-sm font-bold text-bg disabled:opacity-40"
        >
          Guardar
        </button>
      }
    >
      {editor.error && (
        <p role="alert" className="px-2 pb-3 text-sm text-red-400">
          {editor.error}
        </p>
      )}
      <div className="space-y-3 px-2 pb-4">
        <label className="block text-xs text-muted">
          Nombre
          <input
            type="text"
            value={draft.name}
            onChange={(e) => editor.update({ name: e.target.value })}
            className={INPUT}
          />
        </label>
        <label className="block text-xs text-muted">
          Descripción
          <input
            type="text"
            value={draft.comment}
            onChange={(e) => editor.update({ comment: e.target.value })}
            className={INPUT}
          />
        </label>
        <label className="flex items-center justify-between gap-4 py-1">
          <span>
            <span className="block text-[15px]">Compartida</span>
            <span className="block text-xs text-muted">
              Todos los usuarios la ven. Solo tú puedes cambiarla.
            </span>
          </span>
          <input
            type="checkbox"
            checked={draft.public}
            onChange={(e) => editor.update({ public: e.target.checked })}
            className="h-5 w-5 shrink-0 accent-accent"
          />
        </label>
      </div>
      <SortableSongs
        songs={draft.songs}
        onMove={editor.move}
        onRemove={editor.remove}
        removeLabel="Quitar de la playlist"
      />
    </Sheet>
  );
}
