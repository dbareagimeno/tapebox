import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import {
  append,
  currentOf,
  insertNext,
  moveTo,
  queueSongs,
  removeAt,
  reorder,
  restoreQueue,
  setShuffle,
  startQueue,
  type QueueState,
} from './queue';
import type { Song } from './types';

const song = fc.constantFrom(...'abcdef').map((id): Song => ({ id, title: id, duration: 100 }));
const songs = fc.array(song, { minLength: 1, maxLength: 6 });
const position = fc.nat({ max: 20 });

type Step = (q: QueueState) => QueueState;
const clamp = (q: QueueState, n: number) => n % Math.max(1, q.order.length);

const step: fc.Arbitrary<Step> = fc.oneof(
  songs.map(
    (list): Step =>
      (q) =>
        append(q, list),
  ),
  songs.map(
    (list): Step =>
      (q) =>
        insertNext(q, list),
  ),
  position.map(
    (n): Step =>
      (q) =>
        removeAt(q, clamp(q, n)),
  ),
  position.map(
    (n): Step =>
      (q) =>
        q.items.length > 0 ? moveTo(q, clamp(q, n)) : q,
  ),
  fc.tuple(position, position).map(
    ([a, b]): Step =>
      (q) =>
        reorder(q, clamp(q, a), clamp(q, b)),
  ),
  fc.boolean().map(
    (on): Step =>
      (q) =>
        setShuffle(q, on),
  ),
);
const anyQueue = fc
  .tuple(songs, fc.array(step, { maxLength: 15 }))
  .map(([list, steps]) => steps.reduce((q, apply) => apply(q), startQueue(list, 0)));

const ids = (list: Song[]) => list.map((s) => s.id).join('');
const sortedIds = (list: Song[]) => ids(list).split('').sort().join('');

it('stays consistent whatever the user does', async () => {
  await fc.assert(
    fc.property(anyQueue, (q) => {
      expect([...q.order].sort((a, b) => a - b)).toEqual(q.items.map((_, i) => i));
      if (q.items.length === 0) {
        expect(q.pos).toBe(-1);
        return;
      }
      expect(currentOf(q)).not.toBeNull();
      // Without shuffle, what plays is the original order
      if (!q.shuffle) expect(q.order).toEqual(q.items.map((_, i) => i));
    }),
  );
});

it('moves songs without changing which one is playing or losing any', async () => {
  await fc.assert(
    fc.property(anyQueue, position, position, (q, a, b) => {
      const [from, to] = [clamp(q, a), clamp(q, b)];
      const moved = reorder(q, from, to);
      expect(currentOf(moved)).toBe(currentOf(q));
      expect(sortedIds(queueSongs(moved))).toBe(sortedIds(queueSongs(q)));
      expect(queueSongs(moved)[to]).toBe(queueSongs(q)[from]);
    }),
  );
});

it('keeps a manual order after turning shuffle on and off', async () => {
  await fc.assert(
    fc.property(songs, position, position, (list, a, b) => {
      const start = startQueue(list, 0);
      const moved = reorder(start, clamp(start, a), clamp(start, b));
      const again = setShuffle(setShuffle(moved, true), false);
      expect(ids(queueSongs(again))).toBe(ids(queueSongs(moved)));
      expect(currentOf(again)).toBe(currentOf(moved));
    }),
  );
});

it('plays what was added next, right after the current song and in order', async () => {
  await fc.assert(
    fc.property(anyQueue, songs, (q, list) => {
      fc.pre(q.items.length > 0);
      const next = insertNext(q, list);
      expect(queueSongs(next).slice(next.pos + 1, next.pos + 1 + list.length)).toEqual(list);
    }),
  );
});

it('survives being saved, and never trusts broken data', async () => {
  await fc.assert(
    fc.property(anyQueue, (q) => {
      if (q.items.length === 0) return;
      expect(restoreQueue(JSON.parse(JSON.stringify(q)))).toEqual(q);
    }),
  );
  await fc.assert(
    fc.property(fc.array(song), fc.array(fc.integer()), fc.integer(), (items, order, pos) => {
      const q = restoreQueue({ items, order, pos });
      expect(q.items.length === 0 || currentOf(q) !== null).toBe(true);
    }),
  );
});
