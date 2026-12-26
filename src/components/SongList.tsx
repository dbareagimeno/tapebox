import { useState } from 'react';
import { CheckCheck, ListChecks, ListMusic, ListPlus, ListStart, X } from 'lucide-react';
import { uniqueKeys } from '../domain/array';
import type { Song } from '../domain/types';
import { useNavigation } from '../state/NavigationContext';
import { SongRow, type SongRowStyle } from './SongRow';
import { useSongActions } from './useSongActions';

interface SongListProps {
  songs: Song[];
  look?: SongRowStyle;
  onPlay: (index: number) => void;
  /** Adds "remove from this playlist" to the menu of each song. */
  onRemove?: (index: number) => void;
}

interface SelectionBarProps {
  songs: Song[];
  onSelectAll: () => void;
  onDone: () => void;
}

function SelectionBar({ songs, onSelectAll, onDone }: SelectionBarProps) {
  const { openPicker } = useNavigation();
  const { playNext, addToQueue } = useSongActions();
  const actions = [
    { label: 'Reproducir a continuación', icon: ListStart, run: playNext },
    { label: 'Añadir a la cola', icon: ListPlus, run: addToQueue },
    { label: 'Añadir a una playlist', icon: ListMusic, run: openPicker },
  ];
  const button = 'p-2 text-white/90 hover:text-white disabled:opacity-30';

  return (
    <div
      role="toolbar"
      aria-label="Canciones seleccionadas"
      className="sticky top-[env(safe-area-inset-top,0px)] z-20 flex items-center gap-1 bg-surface-active px-3 py-1.5 shadow-lg"
    >
      <button type="button" onClick={onDone} aria-label="Cancelar selección" className={button}>
        <X className="h-5 w-5" />
      </button>
      <span className="flex-1 text-sm font-semibold" aria-live="polite">
        {songs.length === 1 ? '1 seleccionada' : `${songs.length} seleccionadas`}
      </span>
      <button type="button" onClick={onSelectAll} aria-label="Seleccionar todas" className={button}>
        <CheckCheck className="h-5 w-5" />
      </button>
      {actions.map(({ label, icon: Icon, run }) => (
        <button
          key={label}
          type="button"
          aria-label={`${label} (selección)`}
          disabled={songs.length === 0}
          onClick={() => {
            run(songs);
            onDone();
          }}
          className={button}
        >
          <Icon className="h-5 w-5" />
        </button>
      ))}
    </div>
  );
}

/** Songs with their menu, where several can be selected to act on all of them. */
export function SongList({ songs, look = 'cover', onPlay, onRemove }: SongListProps) {
  const { openMenu } = useNavigation();
  // By position, as a playlist can have the same song twice. null: not selecting.
  const [selection, setSelection] = useState<ReadonlySet<number> | null>(null);
  const keys = uniqueKeys(songs);

  const toggle = (index: number) =>
    setSelection((previous) => {
      const next = new Set(previous);
      if (!next.delete(index)) next.add(index);
      return next;
    });

  return (
    <div>
      {selection ? (
        <SelectionBar
          songs={songs.filter((_, index) => selection.has(index))}
          onSelectAll={() => setSelection(new Set(songs.keys()))}
          onDone={() => setSelection(null)}
        />
      ) : (
        songs.length > 1 && (
          <div className="flex justify-end px-4">
            <button
              type="button"
              onClick={() => setSelection(new Set())}
              className="flex items-center gap-1.5 py-1.5 text-xs font-semibold text-muted hover:text-white"
            >
              <ListChecks className="h-4 w-4" />
              Seleccionar
            </button>
          </div>
        )
      )}
      {songs.map((song, index) => (
        <SongRow
          key={keys[index]}
          song={song}
          index={index}
          look={look}
          selected={selection?.has(index) ?? null}
          onClick={() => (selection ? toggle(index) : onPlay(index))}
          onOpenMenu={() =>
            openMenu({
              kind: 'song',
              song,
              ...(onRemove && { onRemove: () => onRemove(index) }),
            })
          }
        />
      ))}
    </div>
  );
}
