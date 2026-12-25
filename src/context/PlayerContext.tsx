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
import { shuffleArray } from '../utils/format';
import { useAuth } from './AuthContext';

const LAST_STATE_KEY = 'tapebox.player-state';

interface StoredPlayerState {
  queue: Song[];
  originalQueue: Song[];
  currentIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
}

interface PlayerContextValue {
  queue: Song[];
  currentIndex: number;
  currentSong: Song | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  error: string | null;
  nowPlayingOpen: boolean;
  queueOpen: boolean;
  setNowPlayingOpen: (open: boolean) => void;
  setQueueOpen: (open: boolean) => void;
  playQueue: (songs: Song[], startIndex?: number, startShuffled?: boolean) => void;
  playSong: (song: Song) => void;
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
  starredIds: Set<string>;
  isSongStarred: (song: Song) => boolean;
  toggleStarSong: (song: Song) => Promise<void>;
  refreshStarred: () => Promise<void>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function loadStoredState(): StoredPlayerState | null {
  try {
    const raw = localStorage.getItem(LAST_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPlayerState;
    if (!Array.isArray(parsed.queue) || parsed.queue.length === 0) return null;
    const idx = Math.max(0, Math.min(parsed.currentIndex ?? 0, parsed.queue.length - 1));
    return {
      queue: parsed.queue,
      originalQueue:
        Array.isArray(parsed.originalQueue) && parsed.originalQueue.length > 0
          ? parsed.originalQueue
          : parsed.queue,
      currentIndex: idx,
      shuffle: Boolean(parsed.shuffle),
      repeat: parsed.repeat === 'all' || parsed.repeat === 'one' ? parsed.repeat : 'off',
    };
  } catch {
    return null;
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();

  // Single persistent <audio> element — never unmounted or recreated.
  // Critical for continuous background playback on iOS Safari & Android Chrome.
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const initial = useMemo(() => loadStoredState(), []);
  const [queue, setQueue] = useState<Song[]>(initial?.queue ?? []);
  const [originalQueue, setOriginalQueue] = useState<Song[]>(initial?.originalQueue ?? []);
  const [currentIndex, setCurrentIndex] = useState<number>(initial?.currentIndex ?? -1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(initial?.shuffle ?? false);
  const [repeat, setRepeat] = useState<RepeatMode>(initial?.repeat ?? 'off');
  const [error, setError] = useState<string | null>(null);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());

  const currentSong = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Refs so native audio & MediaSession callbacks always read latest state
  const sessionRef = useRef(session);
  const queueRef = useRef(queue);
  const indexRef = useRef(currentIndex);
  const repeatRef = useRef(repeat);
  const scrobbledIdRef = useRef<string | null>(null);
  const retriedIdRef = useRef<string | null>(null);

  sessionRef.current = session;
  queueRef.current = queue;
  indexRef.current = currentIndex;
  repeatRef.current = repeat;

  // Persist queue & preferences (never autoplays on reload)
  useEffect(() => {
    try {
      const payload: StoredPlayerState = {
        queue,
        originalQueue,
        currentIndex,
        shuffle,
        repeat,
      };
      localStorage.setItem(LAST_STATE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [queue, originalQueue, currentIndex, shuffle, repeat]);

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

  const updateMediaSessionPosition = useCallback((el: HTMLAudioElement) => {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) {
      return;
    }
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
    if (dur <= 0) return;
    const pos = Math.max(0, Math.min(el.currentTime || 0, dur));
    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: el.playbackRate || 1,
        position: pos,
      });
    } catch {
      // Safari can throw if duration/position momentarily disagree
    }
  }, []);

  const updateMediaSessionMetadata = useCallback((song: Song | null) => {
    if (!('mediaSession' in navigator)) return;
    if (!song || !sessionRef.current) {
      navigator.mediaSession.metadata = null;
      return;
    }
    const s = sessionRef.current;
    const sizes = [96, 192, 256, 512];
    const artwork = song.coverArt
      ? sizes.map((sz) => ({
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

  const loadAndPlaySong = useCallback(
    (song: Song, autoPlay = true) => {
      const el = audioRef.current;
      const s = sessionRef.current;
      if (!el || !s) return;

      const url = streamUrl(s, song.id);
      setError(null);
      setCurrentTime(0);
      setDuration(song.duration || 0);
      scrobbledIdRef.current = null;
      retriedIdRef.current = null;

      // Reuse the exact same <audio> element so mobile OS keeps the media session alive
      if (el.getAttribute('data-song-id') !== song.id) {
        el.setAttribute('data-song-id', song.id);
        el.src = url;
        el.load();
      }
      updateMediaSessionMetadata(song);

      if (autoPlay) {
        setIsBuffering(true);
        const promise = el.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch((err: unknown) => {
            // AbortError is normal when user skips quickly
            if (err instanceof DOMException && err.name === 'AbortError') return;
            setIsPlaying(false);
            setIsBuffering(false);
            setError('Toca reproducir para iniciar el audio.');
          });
        }
        void scrobble(s, song.id, false);
      }
    },
    [updateMediaSessionMetadata],
  );

  // Sync metadata when song or session updates
  useEffect(() => {
    updateMediaSessionMetadata(currentSong);
  }, [currentSong, session, updateMediaSessionMetadata]);

  const advanceTrack = useCallback(
    (direction: 1 | -1, fromEnded = false) => {
      const q = queueRef.current;
      const idx = indexRef.current;
      const rep = repeatRef.current;
      if (q.length === 0) return;

      if (fromEnded && rep === 'one') {
        const el = audioRef.current;
        if (el) {
          el.currentTime = 0;
          void el.play().catch(() => {});
        }
        return;
      }

      if (direction === -1) {
        const el = audioRef.current;
        if (el && el.currentTime > 3) {
          el.currentTime = 0;
          updateMediaSessionPosition(el);
          return;
        }
        const prevIdx = idx - 1;
        if (prevIdx >= 0) {
          indexRef.current = prevIdx;
          setCurrentIndex(prevIdx);
          loadAndPlaySong(q[prevIdx], true);
        } else if (rep === 'all') {
          const last = q.length - 1;
          indexRef.current = last;
          setCurrentIndex(last);
          loadAndPlaySong(q[last], true);
        } else if (el) {
          el.currentTime = 0;
          updateMediaSessionPosition(el);
        }
        return;
      }

      const nextIdx = idx + 1;
      if (nextIdx < q.length) {
        indexRef.current = nextIdx;
        setCurrentIndex(nextIdx);
        loadAndPlaySong(q[nextIdx], true);
      } else if (rep === 'all') {
        indexRef.current = 0;
        setCurrentIndex(0);
        loadAndPlaySong(q[0], true);
      } else if (fromEnded) {
        setIsPlaying(false);
        setIsBuffering(false);
      }
    },
    [loadAndPlaySong, updateMediaSessionPosition],
  );

  // Attach native <audio> listeners once
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onPlay = () => {
      setIsPlaying(true);
      setError(null);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
    };
    const onPause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    };
    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => setIsBuffering(false);
    const onPlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
      updateMediaSessionPosition(el);
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
      updateMediaSessionPosition(el);
    };
    const onTimeUpdate = () => {
      const t = el.currentTime || 0;
      setCurrentTime(t);
      const song = queueRef.current[indexRef.current];
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : song?.duration ?? 0;
      if (dur > 0 && song && sessionRef.current && scrobbledIdRef.current !== song.id) {
        if (t >= Math.min(dur * 0.5, 240)) {
          scrobbledIdRef.current = song.id;
          void scrobble(sessionRef.current, song.id, true);
        }
      }
    };
    const onEnded = () => {
      advanceTrack(1, true);
    };
    const onError = () => {
      const song = queueRef.current[indexRef.current];
      const s = sessionRef.current;
      // Single retry on transient mobile network drop
      if (song && s && retriedIdRef.current !== song.id) {
        retriedIdRef.current = song.id;
        const resumeAt = el.currentTime || 0;
        window.setTimeout(() => {
          if (queueRef.current[indexRef.current]?.id !== song.id) return;
          el.src = streamUrl(s, song.id);
          el.load();
          if (resumeAt > 1) {
            el.addEventListener(
              'loadedmetadata',
              () => {
                try {
                  el.currentTime = resumeAt;
                } catch {
                  // ignore
                }
              },
              { once: true },
            );
          }
          void el.play().catch(() => {});
        }, 1200);
        return;
      }
      setIsBuffering(false);
      setIsPlaying(false);
      setError('No se pudo reproducir la pista. Comprueba la conexión.');
    };

    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('waiting', onWaiting);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);

    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('waiting', onWaiting);
      el.removeEventListener('canplay', onCanPlay);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [advanceTrack, updateMediaSessionPosition]);

  // Register MediaSession handlers (lock screen, Bluetooth, notification controls)
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const safeSet = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Browser does not support this action
      }
    };

    safeSet('play', () => {
      const el = audioRef.current;
      const song = queueRef.current[indexRef.current];
      if (!el || !song) return;
      if (!el.src) {
        loadAndPlaySong(song, true);
      } else {
        void el.play().catch(() => {});
      }
    });
    safeSet('pause', () => {
      audioRef.current?.pause();
    });
    safeSet('previoustrack', () => advanceTrack(-1, false));
    safeSet('nexttrack', () => advanceTrack(1, false));
    safeSet('seekto', (details) => {
      const el = audioRef.current;
      if (!el || typeof details.seekTime !== 'number') return;
      if (details.fastSeek && 'fastSeek' in el) {
        el.fastSeek(details.seekTime);
      } else {
        el.currentTime = details.seekTime;
      }
      setCurrentTime(el.currentTime);
      updateMediaSessionPosition(el);
    });
    safeSet('seekbackward', (details) => {
      const el = audioRef.current;
      if (!el) return;
      el.currentTime = Math.max(0, el.currentTime - (details.seekOffset || 10));
      setCurrentTime(el.currentTime);
      updateMediaSessionPosition(el);
    });
    safeSet('seekforward', (details) => {
      const el = audioRef.current;
      if (!el) return;
      const dur = Number.isFinite(el.duration) ? el.duration : el.currentTime + 10;
      el.currentTime = Math.min(dur, el.currentTime + (details.seekOffset || 10));
      setCurrentTime(el.currentTime);
      updateMediaSessionPosition(el);
    });
    safeSet('stop', () => {
      const el = audioRef.current;
      if (!el) return;
      el.pause();
      el.currentTime = 0;
    });

    return () => {
      safeSet('play', null);
      safeSet('pause', null);
      safeSet('previoustrack', null);
      safeSet('nexttrack', null);
      safeSet('seekto', null);
      safeSet('seekbackward', null);
      safeSet('seekforward', null);
      safeSet('stop', null);
    };
  }, [advanceTrack, loadAndPlaySong, updateMediaSessionPosition]);

  const playQueue = useCallback(
    (songs: Song[], startIndex = 0, startShuffled = false) => {
      if (songs.length === 0) return;
      setOriginalQueue(songs);
      let nextQueue: Song[];
      let nextIdx: number;
      if (startShuffled) {
        const picked = songs[startIndex] ?? songs[Math.floor(Math.random() * songs.length)];
        const rest = songs.filter((s, i) => !(s.id === picked.id && i === startIndex));
        nextQueue = [picked, ...shuffleArray(rest)];
        nextIdx = 0;
        setShuffle(true);
      } else {
        nextQueue = songs;
        nextIdx = Math.max(0, Math.min(startIndex, songs.length - 1));
        setShuffle(false);
      }
      queueRef.current = nextQueue;
      indexRef.current = nextIdx;
      setQueue(nextQueue);
      setCurrentIndex(nextIdx);
      loadAndPlaySong(nextQueue[nextIdx], true);
    },
    [loadAndPlaySong],
  );

  const playSong = useCallback(
    (song: Song) => {
      playQueue([song], 0, false);
    },
    [playQueue],
  );

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    const song = queueRef.current[indexRef.current];
    if (!el || !song) return;
    if (!el.src || el.getAttribute('data-song-id') !== song.id) {
      loadAndPlaySong(song, true);
      return;
    }
    if (el.paused) {
      setIsBuffering(true);
      void el.play().catch(() => {
        setIsBuffering(false);
        setIsPlaying(false);
      });
    } else {
      el.pause();
    }
  }, [loadAndPlaySong]);

  const next = useCallback(() => advanceTrack(1, false), [advanceTrack]);
  const prev = useCallback(() => advanceTrack(-1, false), [advanceTrack]);

  const seek = useCallback(
    (time: number) => {
      const el = audioRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(time, Number.isFinite(el.duration) ? el.duration : time));
      el.currentTime = clamped;
      setCurrentTime(clamped);
      updateMediaSessionPosition(el);
    },
    [updateMediaSessionPosition],
  );

  const toggleShuffle = useCallback(() => {
    setShuffle((prevShuffle) => {
      const nextShuffle = !prevShuffle;
      const current = queueRef.current[indexRef.current];
      if (!current) return nextShuffle;

      if (nextShuffle) {
        const rest = originalQueue.filter((s) => s.id !== current.id);
        const shuffled = [current, ...shuffleArray(rest)];
        queueRef.current = shuffled;
        indexRef.current = 0;
        setQueue(shuffled);
        setCurrentIndex(0);
      } else {
        const restored = originalQueue.length > 0 ? originalQueue : queueRef.current;
        const foundIdx = restored.findIndex((s) => s.id === current.id);
        const idx = foundIdx >= 0 ? foundIdx : 0;
        queueRef.current = restored;
        indexRef.current = idx;
        setQueue(restored);
        setCurrentIndex(idx);
      }
      return nextShuffle;
    });
  }, [originalQueue]);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback(
    (song: Song) => {
      if (queueRef.current.length === 0) {
        playSong(song);
        return;
      }
      setQueue((q) => [...q, song]);
      setOriginalQueue((q) => [...q, song]);
    },
    [playSong],
  );

  const playNext = useCallback(
    (song: Song) => {
      if (queueRef.current.length === 0) {
        playSong(song);
        return;
      }
      setQueue((q) => {
        const idx = indexRef.current;
        const nextQ = [...q];
        nextQ.splice(idx + 1, 0, song);
        queueRef.current = nextQ;
        return nextQ;
      });
    },
    [playSong],
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueue((q) => {
      if (index < 0 || index >= q.length) return q;
      const nextQ = q.filter((_, i) => i !== index);
      let nextIdx = indexRef.current;
      if (index < nextIdx) {
        nextIdx -= 1;
      } else if (index === nextIdx) {
        if (nextQ.length === 0) {
          nextIdx = -1;
          audioRef.current?.pause();
        } else {
          nextIdx = Math.min(nextIdx, nextQ.length - 1);
        }
      }
      queueRef.current = nextQ;
      indexRef.current = nextIdx;
      setCurrentIndex(nextIdx);
      return nextQ;
    });
  }, []);

  const jumpToQueueIndex = useCallback(
    (index: number) => {
      const q = queueRef.current;
      if (index < 0 || index >= q.length) return;
      indexRef.current = index;
      setCurrentIndex(index);
      loadAndPlaySong(q[index], true);
    },
    [loadAndPlaySong],
  );

  const clearQueue = useCallback(() => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.removeAttribute('data-song-id');
      el.load();
    }
    queueRef.current = [];
    indexRef.current = -1;
    setQueue([]);
    setOriginalQueue([]);
    setCurrentIndex(-1);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setIsBuffering(false);
    setNowPlayingOpen(false);
    setQueueOpen(false);
  }, []);

  const isSongStarred = useCallback(
    (song: Song) => starredIds.has(song.id),
    [starredIds],
  );

  const toggleStarSong = useCallback(
    async (song: Song) => {
      if (!session) return;
      const currentlyStarred = starredIds.has(song.id);
      const nextStarred = !currentlyStarred;
      // Optimistic update
      setStarredIds((prev) => {
        const copy = new Set(prev);
        if (nextStarred) copy.add(song.id);
        else copy.delete(song.id);
        return copy;
      });
      try {
        await setStarred(session, { id: song.id }, nextStarred);
      } catch {
        // Revert on error
        setStarredIds((prev) => {
          const copy = new Set(prev);
          if (currentlyStarred) copy.add(song.id);
          else copy.delete(song.id);
          return copy;
        });
      }
    },
    [session, starredIds],
  );

  const value: PlayerContextValue = {
    queue,
    currentIndex,
    currentSong,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    shuffle,
    repeat,
    error,
    nowPlayingOpen,
    queueOpen,
    setNowPlayingOpen,
    setQueueOpen,
    playQueue,
    playSong,
    togglePlay,
    next,
    prev,
    seek,
    toggleShuffle,
    cycleRepeat,
    addToQueue,
    playNext,
    removeFromQueue,
    jumpToQueueIndex,
    clearQueue,
    starredIds,
    isSongStarred,
    toggleStarSong,
    refreshStarred,
  };

  return (
    <PlayerContext.Provider value={value}>
      {/* Single persistent native audio element for reliable background playback */}
      <audio ref={audioRef} preload="auto" playsInline className="hidden" />
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer debe usarse dentro de PlayerProvider');
  return ctx;
}
