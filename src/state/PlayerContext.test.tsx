// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Session, Song } from '../domain/types';
import { PlayerProvider, usePlaybackProgress, usePlayer } from './PlayerContext';

const auth = vi.hoisted(() => ({ session: null as Session | null }));
vi.mock('./AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../api/media', () => ({
  coverArtUrl: () => '/cover',
  prepareStream: async () => {},
  scrobble: vi.fn(async () => {}),
  streamUrl: (_: Session, id: string) => `/stream/${id}`,
}));
import { scrobble } from '../api/media';
import { SettingsProvider } from './SettingsContext';

const SESSION: Session = {
  username: 'alice',
  name: 'Alice',
  subsonicSalt: 's',
  subsonicToken: 't',
  isAdmin: false,
  mode: 'password',
};
const songs = (ids: string): Song[] => [...ids].map((id) => ({ id, title: id, duration: 100 }));

// jsdom has no media playback: this fake keeps just the state the player reads.
const media = { paused: true, ended: false, time: 0, error: null as object | null };
let playError: DOMException | null = null;

function fakeProperty(name: string, descriptor: PropertyDescriptor) {
  Object.defineProperty(HTMLMediaElement.prototype, name, { configurable: true, ...descriptor });
}

beforeEach(() => {
  Object.assign(media, { paused: true, ended: false, time: 0, error: null });
  playError = null;
  auth.session = SESSION;
  // Recent Node versions define their own (disabled) localStorage over jsdom's
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => stored.set(k, v),
  });
  vi.clearAllMocks();
  fakeProperty('paused', { get: () => media.paused });
  fakeProperty('ended', { get: () => media.ended });
  fakeProperty('error', { get: () => media.error });
  fakeProperty('readyState', { get: () => 4 });
  fakeProperty('duration', { get: () => 100 });
  fakeProperty('currentTime', {
    get: () => media.time,
    set: (t: number) => {
      media.time = t;
    },
  });
  fakeProperty('load', {
    value: () => Object.assign(media, { paused: true, ended: false, time: 0, error: null }),
  });
  fakeProperty('play', {
    value(this: HTMLMediaElement) {
      if (playError) return Promise.reject(playError);
      Object.assign(media, { paused: false, ended: false });
      this.dispatchEvent(new Event('play'));
      return Promise.resolve();
    },
  });
  fakeProperty('pause', {
    value(this: HTMLMediaElement) {
      if (media.paused) return;
      media.paused = true;
      this.dispatchEvent(new Event('pause'));
    },
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  const view = renderHook(() => ({ ...usePlayer(), ...usePlaybackProgress() }), {
    wrapper: ({ children }) => (
      <SettingsProvider>
        <PlayerProvider>{children}</PlayerProvider>
      </SettingsProvider>
    ),
  });
  const audio = document.querySelector('audio')!;
  return {
    ...view,
    player: () => view.result.current,
    /** What the element is loaded with, as opposed to what the UI shows. */
    loaded: () => audio.getAttribute('src')?.split('/').pop(),
    fire: (name: string) => act(() => void audio.dispatchEvent(new Event(name))),
    playTo(time: number) {
      media.time = time;
      this.fire('timeupdate');
    },
    fail() {
      // Same order as Chrome: `error`, then a `pause` nobody asked for
      Object.assign(media, { error: { code: 2 }, paused: true });
      this.fire('error');
      this.fire('pause');
    },
  };
}

it('plays the next song when the current one is removed', () => {
  const t = setup();
  act(() => t.player().playQueue(songs('abc'), 1));
  act(() => t.player().removeFromQueue(1));
  expect(t.player().currentSong?.id).toBe('c');
  expect(t.loaded()).toBe('c');
  expect(media.paused).toBe(false);
});

it('stays paused when the current song is removed while paused', () => {
  const t = setup();
  act(() => t.player().playQueue(songs('abc'), 1));
  act(() => t.player().togglePlay());
  act(() => t.player().removeFromQueue(1));
  expect(media.paused).toBe(true);
  expect(t.loaded()).toBeUndefined();
  act(() => t.player().togglePlay());
  expect(t.loaded()).toBe('c');
});

it('advances on `ended`, even several times before React renders', () => {
  const t = setup();
  act(() => t.player().playQueue(songs('abc')));
  act(() => {
    document.querySelector('audio')!.dispatchEvent(new Event('ended'));
    document.querySelector('audio')!.dispatchEvent(new Event('ended'));
  });
  expect(t.player().currentSong?.id).toBe('c');
  expect(t.loaded()).toBe('c');
  t.fire('ended');
  expect(t.player().isPlaying).toBe(false);
});

it('restarts when the same song is played again', () => {
  const t = setup();
  act(() => t.player().playQueue(songs('ab')));
  t.playTo(60);
  act(() => t.player().playQueue(songs('ab')));
  expect(media.time).toBe(0);
});

it('scrobbles every pass of repeat-one', () => {
  const t = setup();
  act(() => t.player().playQueue(songs('a')));
  act(() => t.player().cycleRepeat());
  act(() => t.player().cycleRepeat());
  t.playTo(60);
  t.fire('ended');
  t.playTo(60);
  const submissions = vi.mocked(scrobble).mock.calls.filter(([, , submission]) => submission);
  expect(submissions).toHaveLength(2);
});

it('resumes where it was after a network drop, and gives up eventually', () => {
  vi.useFakeTimers();
  const t = setup();
  act(() => t.player().playQueue(songs('ab')));
  t.playTo(42);
  t.fail();
  act(() => void vi.advanceTimersByTime(1200));
  t.fire('loadedmetadata');
  expect(media.time).toBe(42);
  expect(t.player().error).toBeNull();

  t.fail();
  act(() => void vi.advanceTimersByTime(4000));
  t.fail();
  act(() => void vi.advanceTimersByTime(10_000));
  t.fail();
  expect(t.player().error).toMatch(/No se pudo reproducir/);

  // The play button must work again, from the same position
  act(() => t.player().togglePlay());
  t.fire('loadedmetadata');
  expect(media.time).toBe(42);
  expect(media.paused).toBe(false);
});

it('restores the retry allowance after playing normally', () => {
  vi.useFakeTimers();
  const t = setup();
  act(() => t.player().playQueue(songs('a')));
  for (let position = 10; position <= 60; position += 10) {
    t.playTo(position);
    t.fail();
    act(() => void vi.advanceTimersByTime(1200));
    t.fire('loadedmetadata');
  }
  expect(t.player().error).toBeNull();
  expect(media.paused).toBe(false);
});

it('does not start by itself if paused or skipped while waiting to retry', () => {
  vi.useFakeTimers();
  const t = setup();
  act(() => t.player().playQueue(songs('ab')));
  t.playTo(42);
  t.fail();
  expect(t.player().isBuffering).toBe(true);
  act(() => t.player().togglePlay());
  act(() => void vi.advanceTimersByTime(20_000));
  expect(media.paused).toBe(true);

  act(() => t.player().togglePlay());
  t.fail();
  act(() => t.player().next());
  act(() => void vi.advanceTimersByTime(20_000));
  t.fire('loadedmetadata');
  expect(t.loaded()).toBe('b');
  expect(media.time).toBe(0);
});

it('follows pauses and resumes made by the system, such as a phone call', () => {
  vi.useFakeTimers();
  const t = setup();
  const audio = document.querySelector('audio')!;
  act(() => t.player().playQueue(songs('a')));
  t.playTo(30);
  act(() => audio.pause());
  expect(t.player().isPlaying).toBe(false);
  act(() => void audio.play());

  t.fail();
  act(() => void vi.advanceTimersByTime(1200));
  t.fire('loadedmetadata');
  expect(media.paused).toBe(false);
  expect(media.time).toBe(30);

  act(() => audio.pause());
  act(() => void audio.play());
  act(() => t.player().togglePlay());
  expect(media.paused).toBe(true);
});

it('asks for a tap only when the browser blocks autoplay', async () => {
  const t = setup();
  playError = new DOMException('', 'NotSupportedError');
  await act(async () => t.player().playQueue(songs('a')));
  expect(t.player().error).toBeNull();
  playError = new DOMException('', 'NotAllowedError');
  await act(async () => t.player().playQueue(songs('b')));
  expect(t.player().error).toMatch(/Toca reproducir/);
});

it('stops and forgets the queue on logout', () => {
  const t = setup();
  act(() => t.player().playQueue(songs('ab')));
  auth.session = null;
  t.rerender();
  expect(media.paused).toBe(true);
  expect(t.loaded()).toBeUndefined();
  expect(t.player().queue).toEqual([]);
  expect(localStorage.getItem('tapebox.player-state')).not.toContain('"title"');
});
