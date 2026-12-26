import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  coverArtUrl,
  getStarred,
  scrobble,
  setStarred,
  streamUrl,
} from '../api/subsonic';
import type { RepeatMode, Song } from '../types';
import {
  append,
  currentOf,
  EMPTY_QUEUE,
  insertNext,
  moveTo,
  queueSongs,
  removeAt,
  restoreQueue,
  setShuffle,
  startQueue,
  startShuffled,
  type QueueState,
} from '../utils/queue';
import { useAuth } from './AuthContext';

const LAST_STATE_KEY = 'tapebox.player-state';
const RETRY_DELAYS_MS = [1200, 4000, 10_000];
/** Seconds that must play after a retry before the retry allowance is restored. */
const RECOVERED_AFTER_S = 5;

interface PlayerContextValue {
  queue: Song[];
  currentIndex: number;
  currentSong: Song | null;
  isPlaying: boolean;
  isBuffering: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  error: string | null;
  playQueue: (songs: Song[], startIndex?: number) => void;
  shuffleQueue: (songs: Song[]) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (time: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (song: Song) => void;
  playNext: (song: Song) => void;
  removeFromQueue: (index: number) => void;
  jumpToQueueIndex: (index: number) => void;
  clearQueue: () => void;
  isSongStarred: (song: Song) => boolean;
  toggleStarSong: (song: Song) => Promise<void>;
  refreshStarred: () => Promise<void>;
}

interface PlaybackProgress {
  currentTime: number;
  duration: number;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
// Separate context: it changes several times per second and only the player UI needs it.
const ProgressContext = createContext<PlaybackProgress>({ currentTime: 0, duration: 0 });

function loadStoredState(): { queue: QueueState; repeat: RepeatMode } {
  try {
    const parsed = JSON.parse(localStorage.getItem(LAST_STATE_KEY) ?? 'null');
    const repeat = parsed?.repeat;
    return {
      queue: restoreQueue(parsed),
      repeat: repeat === 'all' || repeat === 'one' ? repeat : 'off',
    };
  } catch {
    return { queue: EMPTY_QUEUE, repeat: 'off' };
  }
}

function setPlaybackState(state: MediaSessionPlaybackState) {
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = state;
}

function updateMediaSessionPosition(el: HTMLAudioElement) {
  if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
  if (!Number.isFinite(el.duration) || el.duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: el.duration,
      playbackRate: el.playbackRate || 1,
      position: Math.max(0, Math.min(el.currentTime || 0, el.duration)),
    });
  } catch {
    // Safari can throw if duration/position momentarily disagree
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();

  // Single persistent <audio> element — never unmounted or recreated.
  // Critical for continuous background playback on iOS Safari & Android Chrome.
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [initial] = useState(loadStoredState);
  const [queueState, setQueueState] = useState<QueueState>(initial.queue);
  const [repeat, setRepeat] = useState<RepeatMode>(initial.repeat);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());

  const queue = useMemo(() => queueSongs(queueState), [queueState]);
  const currentSong = currentOf(queueState);

  // Refs so native audio & MediaSession callbacks always read latest state
  const sessionRef = useRef(session);
  const queueRef = useRef(queueState);
  const repeatRef = useRef(repeat);
  sessionRef.current = session;
  repeatRef.current = repeat;

  /** Whether the user wants sound, even while loading or waiting for a retry. */
  const wantsPlayRef = useRef(false);
  /** Last known position; survives the element resetting itself on errors. */
  const positionRef = useRef(0);
  /** Position to restore once the (re)loaded source has metadata. */
  const pendingSeekRef = useRef<number | null>(null);
  const scrobbledRef = useRef(false);
  const retryRef = useRef<{ count: number; at: number; timer: number | null }>({
    count: 0,
    at: 0,
    timer: null,
  });

  // The ref is updated first: `ended` can fire in background before React re-renders.
  const commitQueue = useCallback((next: QueueState) => {
    queueRef.current = next;
    setQueueState(next);
  }, []);

  // Persist queue & preferences (never autoplays on reload)
  useEffect(() => {
    try {
      localStorage.setItem(LAST_STATE_KEY, JSON.stringify({ ...queueState, repeat }));
    } catch {
      // ignore quota errors
    }
  }, [queueState, repeat]);

  const refreshStarred = useCallback(async () => {
    if (!session) return;
    try {
      const data = await getStarred(session);
      setStarredIds(new Set(data.songs.map((s) => s.id)));
    } catch {
      // non-fatal
    }
  }, [session]);

  useEffect(() => {
    void refreshStarred();
  }, [refreshStarred]);

  const updateMediaSessionMetadata = useCallback((song: Song | null) => {
    if (!('mediaSession' in navigator)) return;
    const s = sessionRef.current;
    if (!song || !s) {
      navigator.mediaSession.metadata = null;
      return;
    }
    const artwork = song.coverArt
      ? [96, 192, 256, 512].map((sz) => ({
          src: coverArtUrl(s, song.coverArt, sz)!,
          sizes: `${sz}x${sz}`,
          type: 'image/jpeg',
        }))
      : [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ];
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title,
        artist: song.artist || 'Artista desconocido',
        album: song.album || '',
        artwork,
      });
    } catch {
      // ignore unsupported MediaMetadata errors
    }
  }, []);

  useEffect(() => {
    updateMediaSessionMetadata(currentSong);
  }, [currentSong, session, updateMediaSessionMetadata]);

  const cancelRetry = useCallback(() => {
    if (retryRef.current.timer !== null) window.clearTimeout(retryRef.current.timer);
    retryRef.current.timer = null;
  }, []);

  const playElement = useCallback((el: HTMLAudioElement) => {
    wantsPlayRef.current = true;
    setIsBuffering(true);
    el.play()?.catch((err: unknown) => {
      // AbortError is normal when skipping quickly; load failures arrive as `error` events.
      if (!(err instanceof DOMException) || err.name !== 'NotAllowedError') return;
      wantsPlayRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      setError('Toca reproducir para iniciar el audio.');
    });
  }, []);

  /** Points the shared <audio> element at the song's stream and plays it. */
  const loadSource = useCallback(
    (song: Song, resumeAt: number) => {
      const el = audioRef.current;
      const s = sessionRef.current;
      if (!el || !s) return;
      cancelRetry();
      setError(null);
      positionRef.current = resumeAt;
      pendingSeekRef.current = resumeAt > 0 ? resumeAt : null;
      el.setAttribute('data-song-id', song.id);
      el.src = streamUrl(s, song.id);
      el.load();
      playElement(el);
    },
    [cancelRetry, playElement],
  );

  /** Starts a song from the beginning. */
  const startSong = useCallback(
    (song: Song) => {
      const el = audioRef.current;
      const s = sessionRef.current;
      if (!el || !s) return;
      retryRef.current.count = 0;
      scrobbledRef.current = false;
      setCurrentTime(0);
      setDuration(song.duration || 0);
      updateMediaSessionMetadata(song);

      if (el.src && !el.error && el.getAttribute('data-song-id') === song.id) {
        // Same file already loaded (repeat, duplicates): just rewind.
        cancelRetry();
        setError(null);
        positionRef.current = 0;
        pendingSeekRef.current = null;
        el.currentTime = 0;
        playElement(el);
      } else {
        loadSource(song, 0);
      }
      void scrobble(s, song.id, false);
    },
    [cancelRetry, loadSource, playElement, updateMediaSessionMetadata],
  );

  /** Releases the current source. The next play loads whatever song is current by then. */
  const unload = useCallback(() => {
    cancelRetry();
    wantsPlayRef.current = false;
    positionRef.current = 0;
    pendingSeekRef.current = null;
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.removeAttribute('data-song-id');
      el.load();
    }
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setIsBuffering(false);
    setError(null);
  }, [cancelRetry]);

  const goTo = useCallback(
    (pos: number) => {
      const next = moveTo(queueRef.current, pos);
      const song = currentOf(next);
      if (!song) return;
      commitQueue(next);
      startSong(song);
    },
    [commitQueue, startSong],
  );

  const pause = useCallback(() => {
    cancelRetry();
    wantsPlayRef.current = false;
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsBuffering(false);
  }, [cancelRetry]);

  const resume = useCallback(() => {
    const el = audioRef.current;
    const song = currentOf(queueRef.current);
    if (!el || !song) return;
    if (!el.src || el.getAttribute('data-song-id') !== song.id) {
      startSong(song);
    } else if (el.error) {
      // A failed element never recovers through play() alone.
      retryRef.current.count = 0;
      loadSource(song, positionRef.current);
    } else {
      playElement(el);
    }
  }, [loadSource, playElement, startSong]);

  const togglePlay = useCallback(() => {
    if (wantsPlayRef.current) pause();
    else resume();
  }, [pause, resume]);

  const seek = useCallback((time: number) => {
    const el = audioRef.current;
    if (!el) return;
    const target = Math.max(0, Number.isFinite(el.duration) ? Math.min(time, el.duration) : time);
    positionRef.current = target;
    if (el.readyState === 0) pendingSeekRef.current = target;
    else el.currentTime = target;
    setCurrentTime(target);
    updateMediaSessionPosition(el);
  }, []);

  const next = useCallback(() => {
    const { pos, order } = queueRef.current;
    if (pos + 1 < order.length) goTo(pos + 1);
    else if (repeatRef.current === 'all') goTo(0);
  }, [goTo]);

  const prev = useCallback(() => {
    const { pos, order } = queueRef.current;
    if (positionRef.current > 3) seek(0);
    else if (pos > 0) goTo(pos - 1);
    else if (repeatRef.current === 'all') goTo(order.length - 1);
    else seek(0);
  }, [goTo, seek]);

  // Attach native <audio> listeners once
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onPlay = () => {
      // The OS may resume on its own, e.g. after a call
      if (!el.paused) wantsPlayRef.current = true;
      setIsPlaying(true);
      setError(null);
      setPlaybackState('playing');
    };
    const onPause = () => {
      // Also covers pauses from the OS (calls, unplugged headphones).
      // A late event must not cancel a play() that has already been requested, and
      // the pause Chrome emits after a load failure must not cancel the retry.
      if (!el.paused || el.error) return;
      if (!el.ended) wantsPlayRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      setPlaybackState('paused');
    };
    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => setIsBuffering(false);
    const onPlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
      updateMediaSessionPosition(el);
    };
    const onLoadedMetadata = () => {
      if (pendingSeekRef.current !== null) {
        el.currentTime = pendingSeekRef.current;
        pendingSeekRef.current = null;
      }
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
      updateMediaSessionPosition(el);
    };
    const onTimeUpdate = () => {
      // Ignore the element's reset to 0 while a reload is restoring the position.
      if (pendingSeekRef.current !== null || el.error || !el.src) return;
      const t = el.currentTime || 0;
      positionRef.current = t;
      setCurrentTime(t);
      if (retryRef.current.count > 0 && t > retryRef.current.at + RECOVERED_AFTER_S) {
        retryRef.current.count = 0;
      }
      const song = currentOf(queueRef.current);
      const s = sessionRef.current;
      if (!song || !s || scrobbledRef.current) return;
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : song.duration;
      if (dur > 0 && t >= Math.min(dur * 0.5, 240)) {
        scrobbledRef.current = true;
        void scrobble(s, song.id, true);
      }
    };
    const onEnded = () => {
      const { pos, order } = queueRef.current;
      if (repeatRef.current === 'one') goTo(pos);
      else if (pos + 1 < order.length) goTo(pos + 1);
      else if (repeatRef.current === 'all') goTo(0);
      else {
        wantsPlayRef.current = false;
        scrobbledRef.current = false;
        setIsPlaying(false);
        setIsBuffering(false);
      }
    };
    const onError = () => {
      const song = currentOf(queueRef.current);
      const retry = retryRef.current;
      if (!song || !el.src) return;
      if (wantsPlayRef.current && retry.count < RETRY_DELAYS_MS.length) {
        // Transient mobile network drop: reload and continue where it stopped
        cancelRetry();
        const delay = RETRY_DELAYS_MS[retry.count];
        retry.count += 1;
        retry.at = positionRef.current;
        retry.timer = window.setTimeout(() => {
          retry.timer = null;
          loadSource(song, positionRef.current);
        }, delay);
        setIsBuffering(true);
        return;
      }
      const wasWanted = wantsPlayRef.current;
      wantsPlayRef.current = false;
      setIsBuffering(false);
      setIsPlaying(false);
      setPlaybackState('paused');
      if (wasWanted) setError('No se pudo reproducir la pista. Comprueba la conexión.');
    };

    const listeners: Array<[string, () => void]> = [
      ['play', onPlay],
      ['pause', onPause],
      ['waiting', onWaiting],
      ['canplay', onCanPlay],
      ['playing', onPlaying],
      ['loadedmetadata', onLoadedMetadata],
      ['timeupdate', onTimeUpdate],
      ['ended', onEnded],
      ['error', onError],
    ];
    for (const [name, fn] of listeners) el.addEventListener(name, fn);
    return () => {
      for (const [name, fn] of listeners) el.removeEventListener(name, fn);
    };
  }, [cancelRetry, goTo, loadSource]);

  // Register MediaSession handlers (lock screen, Bluetooth, notification controls).
  // No seekbackward/seekforward: iOS may show ±10 s buttons in place of the track buttons.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ['play', resume],
      ['pause', pause],
      ['previoustrack', prev],
      ['nexttrack', next],
      [
        'seekto',
        (details) => {
          if (typeof details.seekTime === 'number') seek(details.seekTime);
        },
      ],
      [
        'stop',
        () => {
          pause();
          seek(0);
        },
      ],
    ];
    const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Browser does not support this action
      }
    };
    for (const [action, handler] of handlers) set(action, handler);
    return () => {
      for (const [action] of handlers) set(action, null);
    };
  }, [next, pause, prev, resume, seek]);

  const playQueue = useCallback(
    (songs: Song[], startIndex = 0) => {
      const nextQueue = startQueue(songs, startIndex);
      const song = currentOf(nextQueue);
      if (!song) return;
      commitQueue(nextQueue);
      startSong(song);
    },
    [commitQueue, startSong],
  );

  const shuffleQueue = useCallback(
    (songs: Song[]) => {
      const nextQueue = startShuffled(songs);
      const song = currentOf(nextQueue);
      if (!song) return;
      commitQueue(nextQueue);
      startSong(song);
    },
    [commitQueue, startSong],
  );

  const toggleShuffle = useCallback(() => {
    commitQueue(setShuffle(queueRef.current, !queueRef.current.shuffle));
  }, [commitQueue]);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback(
    (song: Song) => {
      if (queueRef.current.items.length === 0) playQueue([song]);
      else commitQueue(append(queueRef.current, song));
    },
    [commitQueue, playQueue],
  );

  const playNext = useCallback(
    (song: Song) => {
      if (queueRef.current.items.length === 0) playQueue([song]);
      else commitQueue(insertNext(queueRef.current, song));
    },
    [commitQueue, playQueue],
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      const wasCurrent = index === queueRef.current.pos;
      const nextQueue = removeAt(queueRef.current, index);
      if (nextQueue === queueRef.current) return;
      commitQueue(nextQueue);
      if (!wasCurrent) return;
      const song = currentOf(nextQueue);
      if (song && wantsPlayRef.current) startSong(song);
      else unload();
    },
    [commitQueue, startSong, unload],
  );

  const clearQueue = useCallback(() => {
    commitQueue(EMPTY_QUEUE);
    unload();
    setPlaybackState('none');
  }, [commitQueue, unload]);

  // Logging out must stop the music and not leave the queue to the next user.
  const hadSessionRef = useRef(false);
  useEffect(() => {
    if (!session && hadSessionRef.current) {
      clearQueue();
      setStarredIds(new Set());
    }
    hadSessionRef.current = Boolean(session);
  }, [session, clearQueue]);

  const isSongStarred = useCallback((song: Song) => starredIds.has(song.id), [starredIds]);

  const toggleStarSong = useCallback(
    async (song: Song) => {
      if (!session) return;
      const nextStarred = !starredIds.has(song.id);
      const apply = (starred: boolean) =>
        setStarredIds((prevIds) => {
          const copy = new Set(prevIds);
          if (starred) copy.add(song.id);
          else copy.delete(song.id);
          return copy;
        });
      apply(nextStarred); // Optimistic update
      try {
        await setStarred(session, { id: song.id }, nextStarred);
      } catch {
        apply(!nextStarred);
      }
    },
    [session, starredIds],
  );

  const value = useMemo<PlayerContextValue>(
    () => ({
      queue,
      currentIndex: queueState.pos,
      currentSong,
      isPlaying,
      isBuffering,
      shuffle: queueState.shuffle,
      repeat,
      error,
      playQueue,
      shuffleQueue,
      togglePlay,
      next,
      prev,
      seek,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      playNext,
      removeFromQueue,
      jumpToQueueIndex: goTo,
      clearQueue,
      isSongStarred,
      toggleStarSong,
      refreshStarred,
    }),
    [
      queue,
      queueState,
      currentSong,
      isPlaying,
      isBuffering,
      repeat,
      error,
      playQueue,
      shuffleQueue,
      togglePlay,
      next,
      prev,
      seek,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      playNext,
      removeFromQueue,
      goTo,
      clearQueue,
      isSongStarred,
      toggleStarSong,
      refreshStarred,
    ],
  );
  const shownDuration = duration || currentSong?.duration || 0;
  const progress = useMemo(
    () => ({ currentTime, duration: shownDuration }),
    [currentTime, shownDuration],
  );

  return (
    <PlayerContext.Provider value={value}>
      {/* Single persistent native audio element for reliable background playback */}
      <audio ref={audioRef} preload="auto" playsInline className="hidden" />
      <ProgressContext.Provider value={progress}>{children}</ProgressContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer debe usarse dentro de PlayerProvider');
  return ctx;
}

export function usePlaybackProgress(): PlaybackProgress {
  return useContext(ProgressContext);
}
