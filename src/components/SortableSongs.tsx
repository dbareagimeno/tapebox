import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
import { uniqueKeys } from '../domain/array';
import type { Song } from '../domain/types';
import { CoverArt } from './CoverArt';

interface SortableSongsProps {
  songs: Song[];
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  removeLabel: string;
  onPick?: (index: number) => void;
}

const onlyVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

function SongSummary({ song }: { song: Song }) {
  return (
    <>
      <CoverArt id={song.coverArt} alt="" size={120} className="h-10 w-10 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{song.title}</span>
        <span className="block truncate text-xs text-muted">
          {song.artist ?? 'Artista desconocido'}
        </span>
      </span>
    </>
  );
}

interface RowProps {
  id: string;
  song: Song;
  onRemove: () => void;
  removeLabel: string;
  onPick: (() => void) | undefined;
}

function SortableRow({ id, song, onRemove, removeLabel, onPick }: RowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const summary = 'flex min-w-0 flex-1 items-center gap-3 text-left';
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-center gap-1 rounded-xl py-1.5 ${
        isDragging ? 'relative z-10 bg-surface-active shadow-lg' : ''
      }`}
    >
      {/* `touch-none`: dragging the handle must not scroll the list */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Mover ${song.title}`}
        className="shrink-0 cursor-grab touch-none p-2 text-muted hover:text-white active:cursor-grabbing"
      >
        <GripVertical className="h-5 w-5" />
      </button>
      {onPick ? (
        <button type="button" onClick={onPick} className={summary}>
          <SongSummary song={song} />
        </button>
      ) : (
        <div className={summary}>
          <SongSummary song={song} />
        </div>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${removeLabel}: ${song.title}`}
        className="shrink-0 p-2 text-muted hover:text-red-400"
      >
        <X className="h-4 w-4" />
      </button>
    </li>
  );
}

/** Songs that can be reordered by dragging their handle, or with the keyboard. */
export function SortableSongs({
  songs,
  onMove,
  onRemove,
  removeLabel,
  onPick,
}: SortableSongsProps) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const keys = uniqueKeys(songs);
  const titleOf = (key: string | number) => songs[keys.indexOf(String(key))]?.title ?? '';
  const placeOf = (key: string | number) => `${keys.indexOf(String(key)) + 1} de ${keys.length}`;

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Has cogido ${titleOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${titleOf(active.id)}: posición ${placeOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `${titleOf(active.id)} queda en la posición ${placeOf(over.id)}.` : undefined,
    onDragCancel: ({ active }) => `${titleOf(active.id)} vuelve a su sitio.`,
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) {
      onMove(keys.indexOf(String(active.id)), keys.indexOf(String(over.id)));
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[onlyVertical]}
      onDragEnd={handleDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'Pulsa espacio para coger la canción, muévela con las flechas y pulsa espacio otra vez para soltarla. Escape cancela.',
        },
      }}
    >
      <SortableContext items={keys} strategy={verticalListSortingStrategy}>
        <ul>
          {songs.map((song, index) => {
            const key = keys[index] ?? song.id;
            return (
              <SortableRow
                key={key}
                id={key}
                song={song}
                onRemove={() => onRemove(index)}
                removeLabel={removeLabel}
                onPick={onPick && (() => onPick(index))}
              />
            );
          })}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
