import type { Song } from '../types';
import { shuffleArray } from './format';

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
  return q.order.map((i) => q.items[i]);
}

export function currentOf(q: QueueState): Song | null {
  return q.items[q.order[q.pos]] ?? null;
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

export function append(q: QueueState, song: Song): QueueState {
  return { ...q, items: [...q.items, song], order: [...q.order, q.items.length] };
}

export function insertNext(q: QueueState, song: Song): QueueState {
  const at = q.order[q.pos] + 1;
  const items = [...q.items];
  items.splice(at, 0, song);
  const order = q.order.map((i) => (i >= at ? i + 1 : i));
  order.splice(q.pos + 1, 0, at);
  return { ...q, items, order };
}

export function removeAt(q: QueueState, pos: number): QueueState {
  if (pos < 0 || pos >= q.order.length) return q;
  const removed = q.order[pos];
  const items = q.items.filter((_, i) => i !== removed);
  if (items.length === 0) return { ...EMPTY_QUEUE, shuffle: q.shuffle };
  const order = q.order
    .filter((_, i) => i !== pos)
    .map((i) => (i > removed ? i - 1 : i));
  const nextPos = pos < q.pos ? q.pos - 1 : Math.min(q.pos, order.length - 1);
  return { ...q, items, order, pos: nextPos };
}

export function setShuffle(q: QueueState, shuffle: boolean): QueueState {
  if (q.pos < 0) return { ...q, shuffle };
  const current = q.order[q.pos];
  const inOrder = q.items.map((_, i) => i);
  if (!shuffle) return { ...q, order: inOrder, pos: current, shuffle };
  const rest = shuffleArray(inOrder.filter((i) => i !== current));
  return { ...q, order: [current, ...rest], pos: 0, shuffle };
}

/** Validates persisted data; also accepts the v0.1.0 format (`queue` + `currentIndex`). */
export function restoreQueue(raw: unknown): QueueState {
  if (!raw || typeof raw !== 'object') return EMPTY_QUEUE;
  const data = raw as Partial<QueueState> & { queue?: Song[]; currentIndex?: number };
  if (Array.isArray(data.queue)) return startQueue(data.queue, data.currentIndex ?? 0);

  const { items, order, pos } = data;
  if (!Array.isArray(items) || items.length === 0 || !Array.isArray(order)) return EMPTY_QUEUE;
  const isPermutation =
    order.length === items.length &&
    new Set(order).size === order.length &&
    order.every((i) => Number.isInteger(i) && i >= 0 && i < items.length);
  if (!isPermutation || !Number.isInteger(pos) || pos! < 0 || pos! >= order.length) {
    return startQueue(items, 0);
  }
  return { items, order, pos: pos!, shuffle: Boolean(data.shuffle) };
}
