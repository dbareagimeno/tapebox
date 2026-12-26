import { describe, expect, it } from 'vitest';
import type { Song } from './types';
import {
  append,
  currentOf,
  insertNext,
  moveTo,
  queueSongs,
  removeAt,
  restoreQueue,
  setShuffle,
  startQueue,
  startShuffled,
  type QueueState,
} from './queue';

const song = (id: string): Song => ({ id, title: id, duration: 100 });
const songs = (ids: string) => [...ids].map(song);
const ids = (q: QueueState) =>
  queueSongs(q)
    .map((s) => s.id)
    .join('');
const sorted = (q: QueueState) => [...ids(q)].sort().join('');

describe('queue', () => {
  it('starts at the requested song', () => {
    const q = startQueue(songs('abc'), 1);
    expect(currentOf(q)?.id).toBe('b');
    expect(ids(q)).toBe('abc');
  });

  it('shuffles without always starting on the first song', () => {
    const first = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const q = startShuffled(songs('abc'));
      expect(sorted(q)).toBe('abc');
      first.add(currentOf(q)!.id);
    }
    expect(first.size).toBe(3);
  });

  it('keeps a "play next" song playing when shuffle is turned off', () => {
    let q = setShuffle(startQueue(songs('abcd'), 2), true);
    q = insertNext(q, songs('x'));
    q = moveTo(q, q.pos + 1);
    expect(currentOf(q)?.id).toBe('x');
    q = setShuffle(q, false);
    expect(currentOf(q)?.id).toBe('x');
    expect(ids(q)).toBe('abcxd');
  });

  it('does not resurrect removed songs when shuffle is turned off', () => {
    let q = setShuffle(startQueue(songs('abcd'), 0), true);
    const victim = queueSongs(q)[2]!.id;
    q = setShuffle(removeAt(q, 2), false);
    expect(ids(q)).toBe('abcd'.replace(victim, ''));
    expect(currentOf(q)?.id).toBe('a');
  });

  it('keeps duplicates when shuffling and returns to the right copy', () => {
    let q = setShuffle(startQueue(songs('aba'), 2), true);
    expect(sorted(q)).toBe('aab');
    q = setShuffle(q, false);
    expect(ids(q)).toBe('aba');
    expect(q.pos).toBe(2);
  });

  it('keeps the current song when removing around it', () => {
    const q = startQueue(songs('abcd'), 2);
    expect(currentOf(removeAt(q, 0))?.id).toBe('c');
    expect(currentOf(removeAt(q, 3))?.id).toBe('c');
  });

  it('moves on when the current song is removed', () => {
    expect(currentOf(removeAt(startQueue(songs('abc'), 1), 1))?.id).toBe('c');
    expect(currentOf(removeAt(startQueue(songs('abc'), 2), 2))?.id).toBe('b');
    expect(currentOf(removeAt(startQueue(songs('a'), 0), 0))).toBeNull();
  });

  it('appends at the end, also while shuffled', () => {
    const q = append(setShuffle(startQueue(songs('abc'), 0), true), songs('z'));
    expect(ids(q).endsWith('z')).toBe(true);
    expect(ids(setShuffle(q, false))).toBe('abcz');
  });

  it('restores its own format and the one from v0.1.0', () => {
    const q = setShuffle(startQueue(songs('abc'), 1), true);
    expect(restoreQueue(JSON.parse(JSON.stringify(q)))).toEqual(q);
    const old = restoreQueue({ queue: songs('abc'), originalQueue: [], currentIndex: 2 });
    expect(currentOf(old)?.id).toBe('c');
  });

  it('survives corrupt data', () => {
    expect(restoreQueue(null).pos).toBe(-1);
    expect(restoreQueue({ items: [] }).pos).toBe(-1);
    expect(restoreQueue({ queue: [], currentIndex: 3 }).pos).toBe(-1);
    expect(ids(restoreQueue({ items: songs('ab'), order: [0, 0], pos: 0 }))).toBe('ab');
    expect(restoreQueue({ items: songs('ab'), order: [1, 0], pos: 9 }).pos).toBe(0);
  });
});
