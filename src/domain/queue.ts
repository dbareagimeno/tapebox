import { moveItem, shuffleArray } from './array';
import type { RepeatMode, Song } from './types';

/**
 * `items` keeps the original order; `order` holds the playback order as
 * indexes into `items`. Working with positions instead of song ids keeps
 * duplicates apart and makes turning shuffle off lossless.
 */
export interface QueueState {
  items: Song[];
  order: number[];
  pos: number;
  shuffle: boolean;
}

export const EMPTY_QUEUE: QueueState = { items: [], order: [], pos: -1, shuffle: false };

export function queueSongs(q: QueueState): Song[] {
  return q.order.flatMap((i) => q.items[i] ?? []);
}

export function currentOf(q: QueueState): Song | null {
  return songAt(q, q.pos);
}

export function songAt(q: QueueState, pos: number): Song | null {
  const index = q.order[pos];
  return index === undefined ? null : (q.items[index] ?? null);
}

export function startQueue(items: Song[], startIndex: number): QueueState {
  if (items.length === 0) return EMPTY_QUEUE;
  return {
    items,
    order: items.map((_, i) => i),
    pos: Math.max(0, Math.min(startIndex, items.length - 1)),
    shuffle: false,
  };
}

export function startShuffled(items: Song[]): QueueState {
  if (items.length === 0) return EMPTY_QUEUE;
  return { items, order: shuffleArray(items.map((_, i) => i)), pos: 0, shuffle: true };
}

export function moveTo(q: QueueState, pos: number): QueueState {
  return { ...q, pos };
}

export function append(q: QueueState, songs: Song[]): QueueState {
  if (q.items.length === 0) return { ...startQueue(songs, 0), shuffle: q.shuffle };
  return {
    ...q,
    items: [...q.items, ...songs],
    order: [...q.order, ...songs.map((_, i) => q.items.length + i)],
  };
}

export function insertNext(q: QueueState, songs: Song[]): QueueState {
  if (q.items.length === 0) return append(q, songs);
  const at = (q.order[q.pos] ?? -1) + 1;
  const items = [...q.items.slice(0, at), ...songs, ...q.items.slice(at)];
  const order = q.order.map((i) => (i >= at ? i + songs.length : i));
  order.splice(q.pos + 1, 0, ...songs.map((_, i) => at + i));
  return { ...q, items, order };
}

export function removeAt(q: QueueState, pos: number): QueueState {
  const removed = q.order[pos];
  if (removed === undefined) return q;
  const items = q.items.filter((_, i) => i !== removed);
  if (items.length === 0) return { ...EMPTY_QUEUE, shuffle: q.shuffle };
  const order = q.order.filter((_, i) => i !== pos).map((i) => (i > removed ? i - 1 : i));
  const nextPos = pos < q.pos ? q.pos - 1 : Math.min(q.pos, order.length - 1);
  return { ...q, items, order, pos: nextPos };
}

/** Moves a song within the playback order. The current song stays the same. */
export function reorder(q: QueueState, from: number, to: number): QueueState {
  const currentIndex = q.order[q.pos];
  const order = moveItem(q.order, from, to);
  const pos = currentIndex === undefined ? q.pos : order.indexOf(currentIndex);
  if (q.shuffle) return { ...q, order, pos };
  // Without shuffle the playback order is the original order: both change together
  return { ...q, items: moveItem(q.items, from, to), pos };
}

export function setShuffle(q: QueueState, shuffle: boolean): QueueState {
  const current = q.order[q.pos];
  if (current === undefined) return { ...q, shuffle };
  const inOrder = q.items.map((_, i) => i);
  if (!shuffle) return { ...q, order: inOrder, pos: current, shuffle };
  const rest = shuffleArray(inOrder.filter((i) => i !== current));
  return { ...q, order: [current, ...rest], pos: 0, shuffle };
}

/** Position to play when a song ends or is skipped, or null at the end of the queue. */
export function nextPosition(q: QueueState, repeat: RepeatMode): number | null {
  if (q.pos + 1 < q.order.length) return q.pos + 1;
  return repeat === 'all' && q.order.length > 0 ? 0 : null;
}

export function previousPosition(q: QueueState, repeat: RepeatMode): number | null {
  if (q.pos > 0) return q.pos - 1;
  return repeat === 'all' && q.order.length > 0 ? q.order.length - 1 : null;
}

function isPermutation(order: unknown, length: number): order is number[] {
  return (
    Array.isArray(order) &&
    order.length === length &&
    new Set(order).size === length &&
    order.every((i) => isIndex(i, length))
  );
}

const isIndex = (value: unknown, length: number): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) < length;

/** Validates persisted data; also accepts the v0.1.0 format (`queue` + `currentIndex`). */
export function restoreQueue(raw: unknown): QueueState {
  if (!raw || typeof raw !== 'object') return EMPTY_QUEUE;
  const data = raw as Partial<QueueState> & { queue?: Song[]; currentIndex?: number };
  if (Array.isArray(data.queue)) return startQueue(data.queue, data.currentIndex ?? 0);

  const { items, order, pos } = data;
  if (!Array.isArray(items) || !Array.isArray(order)) return EMPTY_QUEUE;
  if (!isPermutation(order, items.length) || !isIndex(pos, items.length)) {
    return startQueue(items, 0);
  }
  return { items, order, pos, shuffle: Boolean(data.shuffle) };
}
