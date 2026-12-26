import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { coverArtUrl, prepareStream, scrobble, streamUrl } from '../api/media';
import { resolveQuality, type QualitySetting } from '../domain/quality';
import { currentOf, queueSongs } from '../domain/queue';
import type { Session } from '../domain/types';
import { isCellular } from '../platform/connection';
import type { Progress } from '../player/AudioTrack';
import { PlayerEngine, type PlayerServices } from '../player/PlayerEngine';
import { useAuth } from './AuthContext';
import { useSettings } from './SettingsContext';

const EngineContext = createContext<PlayerEngine | null>(null);

function createServices(session: Session, quality: QualitySetting): PlayerServices {
  return {
    streamUrl: (song, q) => streamUrl(session, song.id, q),
    coverUrl: (song, size) => (song.coverArt ? coverArtUrl(session, song.coverArt, size) : null),
    quality: () => resolveQuality(quality, isCellular()),
    prepare: (song) => void prepareStream(session, song.id),
    scrobble: (song, submission) => void scrobble(session, song.id, submission),
  };
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { quality, volume, muted } = useSettings();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [engine] = useState(() => new PlayerEngine());

  useEffect(() => (audioRef.current ? engine.attach(audioRef.current) : undefined), [engine]);

  useEffect(() => {
    engine.connect(session && createServices(session, quality));
  }, [engine, session, quality]);

  useEffect(() => {
    engine.setVolume(muted ? 0 : volume);
  }, [engine, volume, muted]);

  return (
    <EngineContext.Provider value={engine}>
      {/* The only <audio> of the app: never unmounted, so playback survives in background */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- music has no captions */}
      <audio ref={audioRef} preload="auto" className="hidden" />
      {children}
    </EngineContext.Provider>
  );
}

/** Player actions, without re-rendering when the state changes. */
export function usePlayerEngine(): PlayerEngine {
  const engine = useContext(EngineContext);
  if (!engine) throw new Error('usePlayerEngine debe usarse dentro de PlayerProvider');
  return engine;
}

/** Player state and actions. Playback progress is separate, as it changes all the time. */
export function usePlayer() {
  const engine = usePlayerEngine();
  const state = useSyncExternalStore(engine.state.subscribe, engine.state.get);
  const queue = useMemo(() => queueSongs(state.queue), [state.queue]);

  return {
    queue,
    currentIndex: state.queue.pos,
    currentSong: currentOf(state.queue),
    shuffle: state.queue.shuffle,
    repeat: state.repeat,
    isPlaying: state.isPlaying,
    isBuffering: state.isBuffering,
    error: state.error,
    quality: state.quality,
    sleep: state.sleep,
    playQueue: engine.playQueue,
    shuffleQueue: engine.shuffleQueue,
    togglePlay: engine.togglePlay,
    next: engine.next,
    prev: engine.prev,
    seek: engine.seek,
    toggleShuffle: engine.toggleShuffle,
    cycleRepeat: engine.cycleRepeat,
    addToQueue: engine.addToQueue,
    playNext: engine.playNext,
    moveInQueue: engine.moveInQueue,
    removeFromQueue: engine.removeFromQueue,
    jumpToQueueIndex: engine.jumpTo,
    clearQueue: engine.clearQueue,
    setSleep: engine.setSleep,
  };
}

export function usePlaybackProgress(): Progress {
  const engine = usePlayerEngine();
  const progress = useSyncExternalStore(engine.progress.subscribe, engine.progress.get);
  const { currentSong } = usePlayer();
  return { ...progress, duration: progress.duration || (currentSong?.duration ?? 0) };
}
