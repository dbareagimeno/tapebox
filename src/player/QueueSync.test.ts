// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RemoteQueue } from '../domain/remoteQueue';
import type { Song } from '../domain/types';
import { FakeAudio } from '../testing/fakeAudio';
import { PlayerEngine } from './PlayerEngine';
import { QueueSync } from './QueueSync';

const songs = (ids: string): Song[] => [...ids].map((id) => ({ id, title: id, duration: 100 }));
const remote = (ids: string, index = 0, position = 0): RemoteQueue => ({
  songs: songs(ids),
  index,
  position,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const settle = () => vi.advanceTimersByTimeAsync(0);

async function setup(saved: RemoteQueue | null, local = '') {
  const audio = new FakeAudio();
  const engine = new PlayerEngine();
  engine.attach(audio.element);
  engine.connect({
    streamUrl: (song) => song.id,
    coverUrl: () => null,
    quality: () => 'original',
    prepare: () => undefined,
    scrobble: () => undefined,
  });
  if (local) {
    engine.playQueue(songs(local));
    engine.pause();
  }
  const server = { saved };
  const storage = {
    load: vi.fn(async () => server.saved),
    save: vi.fn(async (queue: RemoteQueue) => {
      server.saved = queue;
    }),
  };
  const offers: (string | null)[] = [];
  const sync = new QueueSync(engine, storage, (offer) => {
    offers.push(offer?.songs.map((song) => song.id).join('') ?? null);
  });
  const stop = sync.start();
  await settle();
  return { audio, engine, server, storage, sync, stop, lastOffer: () => offers.at(-1) ?? null };
}

const showPage = async (state: 'visible' | 'hidden') => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
  await settle();
};

it('opening the app never overwrites what another device is playing', async () => {
  const t = await setup(remote('xyz', 1), 'abc');
  await vi.advanceTimersByTimeAsync(120_000);
  await showPage('hidden');
  expect(t.storage.save).not.toHaveBeenCalled();
  expect(t.lastOffer()).toBe('xyz');
  expect(t.engine.currentSong?.id).toBe('a');
});

it('saves what plays here, and its position every half a minute', async () => {
  const t = await setup(null);
  t.engine.playQueue(songs('ab'));
  await vi.advanceTimersByTimeAsync(2000);
  expect(t.server.saved).toMatchObject({ index: 0, position: 0 });
  t.audio.playTo(20);
  expect(t.storage.save).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + 31_000);
  t.audio.playTo(50);
  expect(t.server.saved?.position).toBe(50);
  t.engine.pause();
  await showPage('hidden');
  expect(t.storage.save).toHaveBeenCalledTimes(3);
});

it('forgets the offer when something plays here', async () => {
  const t = await setup(remote('xyz'));
  t.engine.playQueue(songs('a'));
  expect(t.lastOffer()).toBeNull();
  await vi.advanceTimersByTimeAsync(2000);
  await showPage('visible');
  expect(t.lastOffer()).toBeNull();
});

it('offers it again on coming back only if it changed', async () => {
  const t = await setup(remote('xyz'));
  t.sync.dismiss(remote('xyz'));
  await showPage('visible');
  expect(t.lastOffer()).toBeNull();
  t.server.saved = remote('xyz', 2);
  await showPage('visible');
  expect(t.lastOffer()).toBe('xyz');
});

it('moves to the saved position when the queue is the same', async () => {
  const t = await setup(remote('', 0));
  expect(t.lastOffer()).toBeNull();
  const engine = new PlayerEngine();
  engine.state.set({ queue: { items: songs('ab'), order: [0, 1], pos: 1, shuffle: false } });
  const load = async () => remote('ab', 1, 42);
  new QueueSync(engine, { load, save: async () => undefined }, () => undefined).start();
  await settle();
  expect(engine.progress.get().currentTime).toBe(42);
});

it('ignores an answer that arrives after the user did something', async () => {
  const t = await setup(null);
  let answer!: (queue: RemoteQueue) => void;
  t.storage.load.mockReturnValueOnce(new Promise<RemoteQueue>((resolve) => (answer = resolve)));
  await showPage('visible');
  t.engine.playQueue(songs('a'));
  answer(remote('xyz'));
  await settle();
  expect(t.lastOffer()).toBeNull();
});

it('keeps working without a connection, and saves later', async () => {
  const t = await setup(null);
  t.storage.save.mockRejectedValueOnce(new Error('offline'));
  t.storage.load.mockRejectedValue(new Error('offline'));
  t.engine.playQueue(songs('ab'));
  await vi.advanceTimersByTimeAsync(2000);
  expect(t.server.saved).toBeNull();
  await showPage('hidden');
  expect(t.server.saved).not.toBeNull();
  await showPage('visible');
  expect(t.lastOffer()).toBeNull();
});

it('does not erase the saved queue on logout', async () => {
  const t = await setup(null);
  t.engine.playQueue(songs('ab'));
  await vi.advanceTimersByTimeAsync(2000);
  t.stop();
  t.engine.connect(null);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(t.server.saved?.songs).toHaveLength(2);
  expect(t.engine.currentSong).toBeNull();
});

it('saves right away what happens with the screen locked', async () => {
  const t = await setup(null);
  t.engine.playQueue(songs('ab'));
  await vi.advanceTimersByTimeAsync(2000);
  t.audio.playTo(20);
  await showPage('hidden');
  expect(t.server.saved?.position).toBe(20);
  t.audio.playTo(25);
  // The phone freezes the page once the music stops, so no timer runs
  t.engine.pause();
  await settle();
  expect(t.server.saved?.position).toBe(25);
  t.engine.resume();
  t.engine.next();
  await settle();
  expect(t.server.saved).toMatchObject({ index: 1, position: 0 });
});

it('does not overwrite another device with what could not be saved hours ago', async () => {
  const t = await setup(null);
  t.storage.save.mockRejectedValue(new Error('offline'));
  t.engine.playQueue(songs('ab'));
  t.engine.pause();
  await vi.advanceTimersByTimeAsync(2000);
  await showPage('hidden');
  t.storage.save.mockClear();
  t.server.saved = remote('xyz');
  vi.setSystemTime(Date.now() + 3 * 3_600_000);
  await showPage('visible');
  await showPage('hidden');
  expect(t.storage.save).not.toHaveBeenCalled();
  expect(t.lastOffer()).toBe('xyz');
});

it('discards a save that was frozen halfway', async () => {
  const t = await setup(null);
  t.engine.playQueue(songs('ab'));
  t.engine.pause();
  t.server.saved = remote('xyz');
  vi.setSystemTime(Date.now() + 3_600_000);
  await vi.advanceTimersByTimeAsync(2000);
  expect(t.storage.save).not.toHaveBeenCalled();
  expect(t.lastOffer()).toBe('xyz');
});
