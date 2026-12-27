// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StreamQuality } from '../domain/quality';
import type { Song } from '../domain/types';
import { FakeAudio } from '../testing/fakeAudio';
import { PlayerEngine, type PlayerServices } from './PlayerEngine';

const songs = (ids: string): Song[] => [...ids].map((id) => ({ id, title: id, duration: 100 }));

beforeEach(() => {
  vi.useFakeTimers();
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(quality: StreamQuality = 'original') {
  const audio = new FakeAudio();
  const engine = new PlayerEngine();
  const services = {
    streamUrl: (song: Song, q: StreamQuality) => `${q}/${song.id}`,
    coverUrl: () => null,
    quality: () => quality,
    prepare: vi.fn<PlayerServices['prepare']>(),
    scrobble: vi.fn<PlayerServices['scrobble']>(),
  };
  const detach = engine.attach(audio.element);
  engine.connect(services);
  const current = () => engine.currentSong?.id;
  return { audio, engine, services, current, detach };
}

describe('sleep timer', () => {
  it('stops the music on time, even if the page timers are frozen', () => {
    const { audio, engine } = setup();
    engine.playQueue(songs('ab'));
    engine.setSleep(15);
    // Only the clock moves, as in a page in background
    vi.setSystemTime(Date.now() + 15 * 60_000);
    expect(audio.paused).toBe(false);
    audio.playTo(50);
    expect(audio.paused).toBe(true);
    expect(engine.state.get().sleep).toBeNull();
  });

  it('also stops when the song does not advance', () => {
    const { audio, engine } = setup();
    engine.playQueue(songs('ab'));
    engine.setSleep(15);
    vi.advanceTimersByTime(15 * 60_000);
    expect(audio.paused).toBe(true);
  });

  it('stops at the end of the song and leaves the next one ready', () => {
    const { audio, engine, current } = setup();
    engine.playQueue(songs('ab'));
    engine.setSleep('song');
    audio.finish();
    expect(audio.paused).toBe(true);
    expect(engine.state.get()).toMatchObject({ isPlaying: false, sleep: null });
    expect(current()).toBe('b');
    engine.togglePlay();
    expect(audio.src).toBe('original/b');
    expect(audio.paused).toBe(false);
  });

  it('does not start another song if the time was up during the last one', () => {
    const { audio, engine, current } = setup();
    engine.playQueue(songs('ab'));
    engine.setSleep(15);
    vi.setSystemTime(Date.now() + 16 * 60_000);
    audio.finish();
    expect(audio.paused).toBe(true);
    expect(current()).toBe('b');
  });

  it('does not stop what is played after it went off, or after turning it off', () => {
    const { audio, engine } = setup();
    engine.playQueue(songs('ab'));
    engine.setSleep(15);
    engine.pause();
    vi.setSystemTime(Date.now() + 60 * 60_000);
    engine.resume();
    audio.playTo(10);
    expect(audio.paused).toBe(false);

    engine.setSleep(15);
    engine.setSleep(null);
    vi.advanceTimersByTime(60 * 60_000);
    expect(audio.paused).toBe(false);
  });
});

describe('data saver', () => {
  it('prepares the following song, once', () => {
    const { engine, services } = setup('saver');
    engine.playQueue(songs('abc'));
    engine.moveInQueue(2, 2);
    expect(services.prepare.mock.calls.map(([song]) => song.id)).toEqual(['b']);
    engine.next();
    expect(services.prepare).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'c' }));
  });

  it('prepares nothing when playing the original files', () => {
    const { engine, services } = setup();
    engine.playQueue(songs('abc'));
    expect(services.prepare).not.toHaveBeenCalled();
  });

  const BROWSERS = ['safari', 'chrome'] as const;

  it.each(BROWSERS)('reloads to seek while the server is still transcoding (%s)', (browser) => {
    const { audio, engine } = setup('saver');
    engine.playQueue(songs('a'));
    audio.receiveUnfinished(browser);
    expect(engine.progress.get().duration).toBe(100);
    engine.seek(60);
    expect(audio.loaded).toEqual(['saver/a', 'saver/a']);
    audio.receive();
    expect(audio.currentTime).toBe(60);
  });

  it.each(BROWSERS)('uses the original file if it still cannot seek (%s)', (browser) => {
    const { audio, engine } = setup('saver');
    engine.playQueue(songs('a'));
    audio.receiveUnfinished(browser);
    engine.seek(60);
    audio.receiveUnfinished(browser);
    expect(audio.loaded).toEqual(['saver/a', 'saver/a', 'original/a']);
    audio.receive();
    expect(audio.currentTime).toBe(60);
    expect(engine.state.get().quality).toBe('original');
  });

  it.each(BROWSERS)('keeps the position chosen while paused (%s)', (browser) => {
    const { audio, engine } = setup('saver');
    engine.playQueue(songs('a'));
    audio.receiveUnfinished(browser);
    engine.pause();
    audio.currentTime = 10;
    engine.seek(60);
    expect(audio.currentTime).toBe(10);
    engine.resume();
    audio.receive();
    expect(audio.currentTime).toBe(60);
    expect(audio.loaded).toEqual(['saver/a', 'saver/a']);
  });

  it('does not start by itself if it was paused while loading', () => {
    const { audio, engine } = setup('saver');
    engine.playQueue(songs('a'), 0, 60);
    engine.pause();
    audio.duration = Infinity;
    audio.fire('loadedmetadata');
    expect(audio.paused).toBe(true);
    expect(audio.loaded).toEqual(['saver/a']);
    engine.resume();
    audio.receive();
    expect(audio.currentTime).toBe(60);
  });

  it.each(BROWSERS)('loads the finished file to repeat a song (%s)', (browser) => {
    const { audio, engine } = setup('saver');
    engine.playQueue(songs('a'));
    audio.receiveUnfinished(browser);
    audio.finish();
    engine.resume();
    expect(audio.loaded).toEqual(['saver/a', 'saver/a']);
  });

  it('uses the original file if the server cannot transcode', () => {
    const { audio, engine } = setup('saver');
    engine.playQueue(songs('ab'));
    audio.fail();
    vi.advanceTimersByTime(1200);
    audio.fail();
    vi.advanceTimersByTime(4000);
    expect(audio.src).toBe('original/a');
    // Only for that song
    audio.receive();
    engine.next();
    expect(audio.src).toBe('saver/b');
  });

  it('falls back to MP3 immediately when the browser cannot decode the original file', () => {
    const { audio, engine } = setup('original');
    engine.playQueue(songs('ab'));
    audio.fail(3);
    expect(audio.src).toBe('saver/a');
    expect(engine.state.get().quality).toBe('saver');
    audio.receive();
    engine.next();
    expect(audio.src).toBe('original/b');
  });

  it('falls back to MP3 when an original file stalls without firing an error', () => {
    const { audio, engine } = setup('original');
    audio.readyState = 0;
    engine.playQueue(songs('ab'));
    vi.advanceTimersByTime(5000);
    expect(audio.src).toBe('saver/a');
    expect(engine.state.get().quality).toBe('saver');
    audio.readyState = 4;
    audio.receive();
    engine.next();
    expect(audio.src).toBe('original/b');
  });

  it('does not fall back to MP3 if playback becomes ready or is paused in time', () => {
    const { audio, engine } = setup('original');
    audio.readyState = 0;
    engine.playQueue(songs('ab'));
    audio.fire('canplay');
    vi.advanceTimersByTime(10_000);
    expect(audio.src).toBe('original/a');

    engine.next();
    engine.pause();
    vi.advanceTimersByTime(10_000);
    expect(audio.src).toBe('original/b');
  });
});

describe('events that arrive late', () => {
  it('does not skip the song just chosen', () => {
    const { audio, engine, current } = setup();
    engine.playQueue(songs('abc'));
    engine.jumpTo(1);
    audio.readyState = 0;
    audio.fire('ended');
    audio.fire('error');
    vi.advanceTimersByTime(20_000);
    expect(current()).toBe('b');
    expect(audio.loaded).toHaveLength(2);
  });

  it('does not show as playing what is paused', () => {
    const { audio, engine } = setup();
    engine.playQueue(songs('a'));
    engine.pause();
    audio.fire('play');
    expect(engine.state.get().isPlaying).toBe(false);
  });

  it('does not wait for an event that Safari never sends when restarting', () => {
    const { audio, engine } = setup();
    engine.playQueue(songs('a'));
    audio.receive();
    engine.playQueue(songs('a'));
    expect(audio.loaded).toHaveLength(1);
    expect(engine.state.get()).toMatchObject({ isBuffering: false, isPlaying: true });
  });
});

describe('queue', () => {
  it('ends without repeating, and plays the last song again from the start', () => {
    const { audio, engine, services } = setup();
    engine.playQueue(songs('a'));
    audio.playTo(60);
    audio.finish();
    expect(engine.state.get().isPlaying).toBe(false);
    audio.currentTime = 100;
    engine.togglePlay();
    expect(audio.currentTime).toBe(0);
    audio.playTo(60);
    expect(services.scrobble.mock.calls.filter(([, submission]) => submission)).toHaveLength(2);
  });

  it('starts playing when songs are added to an empty queue', () => {
    const { audio, engine, current } = setup();
    engine.addToQueue(songs('ab'));
    expect(current()).toBe('a');
    expect(audio.paused).toBe(false);
    engine.playNext(songs('xy'));
    engine.next();
    expect(current()).toBe('x');
    expect(engine.state.get().queue.order).toHaveLength(4);
  });

  it('does not interrupt the music when reordering', () => {
    const { audio, engine, current } = setup();
    engine.playQueue(songs('abc'));
    audio.playTo(30);
    engine.moveInQueue(2, 0);
    expect(current()).toBe('a');
    expect(audio.loaded).toHaveLength(1);
    expect(audio.currentTime).toBe(30);
  });

  it('goes back to the start of the song, or to the previous one', () => {
    const { audio, engine, current } = setup();
    engine.playQueue(songs('ab'), 1);
    audio.playTo(30);
    engine.prev();
    expect([current(), audio.currentTime]).toEqual(['b', 0]);
    engine.prev();
    expect(current()).toBe('a');
    engine.prev();
    expect(current()).toBe('a');
    engine.cycleRepeat();
    engine.prev();
    expect(current()).toBe('b');
    engine.next();
    expect(current()).toBe('a');
  });

  it('remembers the queue without playing it', () => {
    const { engine } = setup();
    engine.playQueue(songs('abc'), 1);
    const reopened = setup();
    expect(reopened.current()).toBe('b');
    expect(reopened.audio.loaded).toEqual([]);
  });

  it('continues from where another device left it, only if nothing plays here', () => {
    setup().engine.playQueue(songs('ab'));
    const { audio, engine, services } = setup();
    engine.restorePosition(42);
    expect(engine.progress.get()).toEqual({ currentTime: 42, duration: 100 });
    engine.togglePlay();
    audio.receive();
    expect(audio.currentTime).toBe(42);
    expect(services.scrobble).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), false);
    engine.restorePosition(80);
    expect(engine.progress.get().currentTime).toBe(42);
  });

  it('can move or restart a song before playing it', () => {
    setup().engine.playQueue(songs('ab'), 1);
    const { audio, engine, current } = setup();
    engine.restorePosition(42);
    engine.seek(70);
    expect(engine.progress.get().currentTime).toBe(70);
    engine.prev();
    expect(current()).toBe('b');
    expect(engine.progress.get().currentTime).toBe(0);
    engine.seek(500);
    engine.seek(80);
    engine.resume();
    audio.receive();
    expect(audio.currentTime).toBe(80);
  });

  it('does nothing without a session', () => {
    const audio = new FakeAudio();
    const engine = new PlayerEngine();
    engine.attach(audio.element);
    engine.playQueue(songs('a'));
    expect(audio.loaded).toEqual([]);
    expect(engine.state.get().isPlaying).toBe(false);
  });

  it('stops listening when it is detached', () => {
    const { audio, engine, detach, current } = setup();
    engine.playQueue(songs('ab'));
    detach();
    audio.finish();
    expect(current()).toBe('a');
  });
});
